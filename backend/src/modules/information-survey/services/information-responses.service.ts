import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { EmployeeOrgMembership } from '../../../database/entities/employee-org-membership.entity';
import { InformationRequest } from '../../../database/entities/information-request.entity';
import { InformationRequestTarget } from '../../../database/entities/information-request-target.entity';
import { InformationResponse } from '../../../database/entities/information-response.entity';
import { InformationResponseAnswer } from '../../../database/entities/information-response-answer.entity';
import { InformationResponseAttachment } from '../../../database/entities/information-response-attachment.entity';
import { InformationResponseComment } from '../../../database/entities/information-response-comment.entity';
import { InformationResponseReview } from '../../../database/entities/information-response-review.entity';
import { InformationResponseVersion } from '../../../database/entities/information-response-version.entity';
import { InformationTemplateVersion } from '../../../database/entities/information-template-version.entity';
import { ItemMaster } from '../../../database/entities/item-master.entity';
import {
  paginationSkipTake,
  toPaginatedResult,
} from '../../../common/dto/pagination-query.dto';
import type { RequestUser } from '../../auth/jwt.strategy';
import { assertTenantAccess } from '../../tenants/tenant-access';
import {
  cleanAnswers,
  computeAutoScores,
  computeProgress,
  defaultAnswers,
  flattenFields,
  validateAnswers,
} from '../dynamic-form.engine';
import type {
  ListAssignmentsQueryDto,
  SaveDraftDto,
  SubmitResponseDto,
} from '../dto/information-survey.dto';
import type { InformationFormSchema } from '../information-survey.types';
import { InformationAccessService } from './information-access.service';
import { InformationAttachmentsService } from './information-attachments.service';
import { InformationRequestsService } from './information-requests.service';

const EDITABLE = ['pending', 'draft', 'revision_required'];

@Injectable()
export class InformationResponsesService {
  constructor(
    @InjectRepository(InformationRequestTarget)
    private readonly targets: Repository<InformationRequestTarget>,
    @InjectRepository(InformationRequest)
    private readonly requests: Repository<InformationRequest>,
    @InjectRepository(InformationResponse)
    private readonly responses: Repository<InformationResponse>,
    @InjectRepository(InformationResponseVersion)
    private readonly versions: Repository<InformationResponseVersion>,
    @InjectRepository(InformationResponseAnswer)
    private readonly answersRepo: Repository<InformationResponseAnswer>,
    @InjectRepository(InformationResponseAttachment)
    private readonly attachments: Repository<InformationResponseAttachment>,
    @InjectRepository(InformationResponseComment)
    private readonly comments: Repository<InformationResponseComment>,
    @InjectRepository(InformationResponseReview)
    private readonly reviews: Repository<InformationResponseReview>,
    @InjectRepository(InformationTemplateVersion)
    private readonly templateVersions: Repository<InformationTemplateVersion>,
    @InjectRepository(EmployeeOrgMembership)
    private readonly memberships: Repository<EmployeeOrgMembership>,
    @InjectRepository(ItemMaster)
    private readonly items: Repository<ItemMaster>,
    private readonly access: InformationAccessService,
    private readonly requestsService: InformationRequestsService,
    private readonly attachmentsService: InformationAttachmentsService,
  ) {}

  async schemaForRequest(
    request: InformationRequest,
  ): Promise<InformationFormSchema> {
    return this.attachmentsService.schemaForRequest(request);
  }

  private async getOrCreateResponse(
    target: InformationRequestTarget,
    request: InformationRequest,
  ) {
    let response = await this.responses.findOne({
      where: { assignmentId: target.id },
    });
    if (!response) {
      const schema = await this.schemaForRequest(request);
      response = await this.responses.save(
        this.responses.create({
          tenantId: request.tenantId,
          assignmentId: target.id,
          requestId: request.id,
          templateVersionId: request.templateVersionId,
          status: 'draft',
          answers: defaultAnswers(schema),
          currentVersionNumber: 0,
          rowVersion: 1,
        }),
      );
      target.responseId = response.id;
      await this.targets.save(target);
    }
    return response;
  }

  private async attachmentCounts(
    responseId: string,
    versionId?: string | null,
  ): Promise<Map<string, number>> {
    const rows = await this.attachments.find({ where: { responseId } });
    const counts = new Map<string, number>();
    for (const a of rows) {
      if (!a.fieldKey) continue;
      const isWorking = a.responseVersionId === null;
      if (versionId ? a.responseVersionId !== versionId : isWorking) {
        counts.set(a.fieldKey, (counts.get(a.fieldKey) ?? 0) + 1);
      }
    }
    return counts;
  }

  private effectiveStatus(target: InformationRequestTarget): string {
    if (this.requestsService.isOverdue(target)) return 'overdue';
    return target.status;
  }

  private async enrichAssignment(
    target: InformationRequestTarget,
    request?: InformationRequest,
  ) {
    const req =
      request ??
      (await this.requests.findOne({ where: { id: target.requestId } }));
    const response = target.responseId
      ? await this.responses.findOne({ where: { id: target.responseId } })
      : await this.responses.findOne({ where: { assignmentId: target.id } });
    let itemLabel: string | null = null;
    if (target.itemId) {
      const item = await this.items.findOne({ where: { id: target.itemId } });
      itemLabel = item ? `${item.itemCode} — ${item.name}` : null;
    }
    return {
      ...target,
      effectiveStatus: this.effectiveStatus(target),
      isOverdue: this.requestsService.isOverdue(target),
      requestCode: req?.requestCode ?? null,
      requestTitle: req?.title ?? null,
      requestType: req?.requestType ?? null,
      requestedBy: req?.ownerId ?? null,
      startDate: req?.startDate ?? null,
      requiredProgress: target.progress,
      responseStatus: response?.status ?? null,
      responseId: response?.id ?? null,
      itemLabel,
      supplierLabel: (target.snapshot?.label as string | undefined) ?? null,
    };
  }

  async myAssignments(user: RequestUser, query: ListAssignmentsQueryDto) {
    const supplierProfileId = await this.access.supplierProfileIdForUser(user);
    const tenantId = this.access.tenantId(user);
    const orgIds = supplierProfileId
      ? []
      : (
          await this.memberships.find({
            where: { tenantId, userId: user.sub },
            select: { orgUnitId: true },
          })
        ).map((m) => m.orgUnitId);
    const qb = this.targets.createQueryBuilder('t');
    // Cross-tenant supplier parties are scoped by assignment below
    // (supplier_id / respondent_user_id are globally unique), not by JWT tenant.
    if (supplierProfileId) {
      qb.where('t.status != :cancelled', { cancelled: 'cancelled' });
    } else {
      qb.where('t.tenant_id = :tenantId', { tenantId }).andWhere(
        't.status != :cancelled',
        { cancelled: 'cancelled' },
      );
    }
    const conditions: string[] = ['t.respondent_user_id = :uid'];
    const params: Record<string, unknown> = { uid: user.sub };
    if (supplierProfileId) {
      conditions.push('t.supplier_id = :sid');
      params.sid = supplierProfileId;
    }
    if (orgIds.length) {
      conditions.push(
        `(t.respondent_user_id IS NULL AND t.org_unit_id IN (:...orgIds))`,
      );
      params.orgIds = orgIds;
    }
    qb.andWhere(`(${conditions.join(' OR ')})`, params);
    if (query.requestType) {
      qb.andWhere(
        `t.request_id IN (SELECT id FROM information_requests WHERE request_type = :rt)`,
        { rt: query.requestType },
      );
    }
    const rows = await qb.orderBy('t.dueDate', 'ASC').getMany();
    type Enriched = Awaited<ReturnType<typeof this.enrichAssignment>>;
    const rawEnriched = await Promise.all(
      rows.map(async (t) => {
        const req = await this.requests.findOne({ where: { id: t.requestId } });
        if (query.requestType && req?.requestType !== query.requestType)
          return null;
        return this.enrichAssignment(t, req ?? undefined);
      }),
    );
    let enriched: Enriched[] = rawEnriched.filter(
      (x): x is Enriched => x !== null,
    );
    const group = query.group ?? query.status;
    if (group && group !== 'all') {
      enriched = enriched.filter((t) => {
        switch (group) {
          case 'pending':
            return t.status === 'pending' || t.effectiveStatus === 'overdue';
          case 'in_progress':
            return t.status === 'draft';
          case 'submitted':
            return t.status === 'submitted';
          case 'revision_required':
            return t.status === 'revision_required';
          case 'completed':
            return t.status === 'accepted' || t.status === 'rejected';
          case 'overdue':
            return t.isOverdue;
          default:
            return t.effectiveStatus === group || t.status === group;
        }
      });
    }
    const search = query.search?.trim().toLowerCase();
    if (search) {
      enriched = enriched.filter((t) =>
        [t.requestCode, t.requestTitle, t.itemLabel, t.supplierLabel]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(search)),
      );
    }
    const { skip, take, page, limit } = paginationSkipTake(query);
    return toPaginatedResult(
      enriched.slice(skip, skip + take),
      enriched.length,
      page,
      limit,
    );
  }

  async myAssignmentCounts(user: RequestUser) {
    const all = await this.myAssignments(user, {});
    const rows = all.data as Array<{
      status: string;
      effectiveStatus: string;
      isOverdue: boolean;
    }>;
    return {
      pending: rows.filter((t) => t.status === 'pending').length,
      inProgress: rows.filter((t) => t.status === 'draft').length,
      submitted: rows.filter((t) => t.status === 'submitted').length,
      revisionRequired: rows.filter((t) => t.status === 'revision_required')
        .length,
      completed: rows.filter(
        (t) => t.status === 'accepted' || t.status === 'rejected',
      ).length,
      overdue: rows.filter((t) => t.isOverdue).length,
      totalPending: rows.filter((t) =>
        ['pending', 'draft', 'revision_required'].includes(t.status),
      ).length,
    };
  }

  private async loadRespondentAssignment(
    assignmentId: string,
    user: RequestUser,
  ) {
    const target = await this.targets.findOne({ where: { id: assignmentId } });
    if (!target) throw new NotFoundException('Assignment not found');
    const supplierProfileId = await this.access.supplierProfileIdForUser(user);
    await this.access.assertTenantOrSupplierParty(
      target.tenantId,
      user,
      target.supplierId,
    );
    const request = await this.requests.findOne({
      where: { id: target.requestId },
    });
    if (!request) throw new NotFoundException('Information request not found');
    if (!(await this.access.isRespondent(target, user, supplierProfileId))) {
      throw new ForbiddenException(
        'You are not a respondent for this assignment',
      );
    }
    return {
      target,
      request,
      supplierProfileId,
      isSupplier: user.role === 'supplier',
    };
  }

  async getMyAssignment(assignmentId: string, user: RequestUser) {
    const { target, request, isSupplier } = await this.loadRespondentAssignment(
      assignmentId,
      user,
    );
    const schema = await this.schemaForRequest(request);
    const response = await this.getOrCreateResponse(target, request);
    const counts = await this.attachmentCounts(response.id);
    const progress =
      response.status === 'submitted' ||
      response.status === 'accepted' ||
      response.status === 'rejected'
        ? 100
        : computeProgress(schema, response.answers ?? {}, counts);
    const [attachmentsList, reviewRows, commentRows] = await Promise.all([
      this.attachmentsService.listForResponse(response.id),
      this.reviews.find({
        where: { responseId: response.id },
        order: { createdAt: 'DESC' },
      }),
      this.comments.find({
        where: { responseId: response.id },
        order: { createdAt: 'ASC' },
      }),
    ]);
    const latestRevision = reviewRows.find(
      (r) => r.action === 'request_revision',
    );
    const visibleComments = commentRows.filter(
      (c) => !isSupplier || c.visibility === 'respondent',
    );
    const history = await this.versions.find({
      where: { responseId: response.id },
      order: { versionNumber: 'DESC' },
    });
    return {
      assignment: await this.enrichAssignment(target, request),
      request: {
        id: request.id,
        requestCode: request.requestCode,
        title: request.title,
        requestType: request.requestType,
        description: request.description,
        purpose: request.purpose,
        startDate: request.startDate,
        dueDate: request.dueDate,
        priority: request.priority,
        status: request.status,
        supportingAttachments: (request.supportingAttachments ?? []).map(
          (f) => ({
            originalName:
              typeof f.originalName === 'string'
                ? f.originalName
                : 'attachment',
            mimeType: typeof f.mimeType === 'string' ? f.mimeType : undefined,
            sizeBytes:
              typeof f.sizeBytes === 'number' ? f.sizeBytes : undefined,
          }),
        ),
        ...(isSupplier ? {} : { ownerId: request.ownerId }),
      },
      schema,
      answers: response.answers ?? {},
      rowVersion: response.rowVersion,
      responseStatus: response.status,
      progress,
      attachments: attachmentsList,
      feedback: {
        overallComment: isSupplier
          ? (latestRevision?.overallComment ?? null)
          : (reviewRows[0]?.overallComment ?? null),
        revisionFieldKeys: latestRevision?.revisionFieldKeys ?? [],
        latestReview: reviewRows[0] ?? null,
        comments: visibleComments,
      },
      autoScores: isSupplier ? null : (response.autoScores ?? null),
      manualScores: isSupplier ? null : (response.manualScores ?? null),
      totalScore: response.totalScore,
      history: history.map((h) => ({
        id: h.id,
        versionNumber: h.versionNumber,
        submittedAt: h.submittedAt,
        submittedBy: h.submittedBy,
        changeReason: h.changeReason,
        scores: h.scores,
      })),
    };
  }

  private assertEditable(
    target: InformationRequestTarget,
    request: InformationRequest,
  ): void {
    if (!EDITABLE.includes(target.status)) {
      throw new ConflictException(
        `Assignment is "${target.status}" and can no longer be edited. ` +
          'Submitted responses change only through a reviewer-requested revision.',
      );
    }
    if (['draft', 'closed', 'cancelled'].includes(request.status)) {
      throw new BadRequestException(
        `Request is ${request.status} and no longer accepts responses`,
      );
    }
  }

  private assertRowVersion(
    response: InformationResponse,
    expected?: number,
  ): void {
    if (expected !== undefined && expected !== response.rowVersion) {
      throw new ConflictException(
        `This response was updated by another session (version ${response.rowVersion}). Reload before saving.`,
      );
    }
  }

  async saveDraft(assignmentId: string, dto: SaveDraftDto, user: RequestUser) {
    const { target, request } = await this.loadRespondentAssignment(
      assignmentId,
      user,
    );
    this.assertEditable(target, request);
    const response = await this.getOrCreateResponse(target, request);
    this.assertRowVersion(response, dto.expectedRowVersion);
    const schema = await this.schemaForRequest(request);
    const cleaned = cleanAnswers(schema, dto.answers ?? {});
    const errors = validateAnswers(schema, cleaned, { partial: true });
    if (errors.length) {
      throw new BadRequestException(errors.map((e) => e.message).join('; '));
    }
    response.answers = cleaned;
    response.status = 'draft';
    response.rowVersion += 1;
    await this.responses.save(response);
    const counts = await this.attachmentCounts(response.id);
    const progress = computeProgress(schema, cleaned, counts);
    target.status = 'draft';
    target.progress = progress;
    await this.targets.save(target);
    await this.requestsService.recomputeStatus(request);
    return {
      assignmentId,
      rowVersion: response.rowVersion,
      progress,
      savedAt: new Date(),
    };
  }

  async submit(
    assignmentId: string,
    dto: SubmitResponseDto,
    user: RequestUser,
  ) {
    const { target, request } = await this.loadRespondentAssignment(
      assignmentId,
      user,
    );
    this.assertEditable(target, request);
    const response = await this.getOrCreateResponse(target, request);
    this.assertRowVersion(response, dto.expectedRowVersion);
    const schema = await this.schemaForRequest(request);
    const cleaned = cleanAnswers(schema, dto.answers ?? {});
    const counts = await this.attachmentCounts(response.id);
    const errors = validateAnswers(schema, cleaned, {
      partial: false,
      attachmentCounts: counts,
    });
    if (errors.length) {
      throw new BadRequestException(
        `Response validation failed: ${errors.map((e) => e.message).join('; ')}`,
      );
    }
    const auto = computeAutoScores(schema, cleaned);
    const versionNumber = response.currentVersionNumber + 1;
    const now = new Date();
    const version = await this.versions.save(
      this.versions.create({
        tenantId: request.tenantId,
        responseId: response.id,
        versionNumber,
        answers: cleaned,
        scores: { auto },
        changeReason: dto.changeReason ?? null,
        submittedBy: user.sub,
        submittedAt: now,
      }),
    );
    // Flattened answer rows for filtering/analytics (JSON snapshot stays canonical).
    for (const { section, field } of flattenFields(schema)) {
      if (['section_header', 'instruction_text'].includes(field.type)) continue;
      let value: unknown;
      if (section.repeatable) {
        const rows = Array.isArray(cleaned[section.key])
          ? (cleaned[section.key] as Array<Record<string, unknown>>)
          : [];
        value = rows.map((r) => r[field.key] ?? null);
      } else {
        value = cleaned[field.key] ?? null;
      }
      const scalarText = typeof value === 'string' ? value : null;
      const scalarNumber = typeof value === 'number' ? String(value) : null;
      await this.answersRepo.save(
        this.answersRepo.create({
          tenantId: request.tenantId,
          responseVersionId: version.id,
          sectionKey: section.key,
          fieldKey: field.key,
          fieldType: field.type,
          valueJson: value,
          valueText: scalarText,
          valueNumber: scalarNumber,
        }),
      );
    }
    // Freeze working attachments onto this version.
    const working = (
      await this.attachments.find({ where: { responseId: response.id } })
    ).filter((a) => a.responseVersionId === null);
    for (const a of working) {
      a.responseVersionId = version.id;
      await this.attachments.save(a);
    }
    response.answers = cleaned;
    response.status = 'submitted';
    response.currentVersionId = version.id;
    response.currentVersionNumber = versionNumber;
    response.autoScores = auto.fieldScores;
    response.manualScores = null;
    response.totalScore = auto.maxScore > 0 ? String(auto.totalScore) : null;
    response.rowVersion += 1;
    response.submittedBy = user.sub;
    response.submittedAt = now;
    response.reviewedBy = null;
    response.reviewedAt = null;
    await this.responses.save(response);
    target.status = 'submitted';
    target.progress = 100;
    target.responseId = response.id;
    await this.targets.save(target);
    await this.requestsService.recomputeStatus(request);
    await this.access.logActivity({
      tenantId: request.tenantId,
      entityType: 'information_response',
      entityId: response.id,
      action: 'submitted',
      actorId: user.sub,
      metadata: { requestId: request.id, versionNumber },
    });
    await this.access.notifyUsers({
      tenantId: request.tenantId,
      userIds: [request.ownerId, ...(request.reviewerIds ?? [])],
      eventType: 'information_survey.response_submitted',
      title: 'Response submitted',
      body: `${request.requestCode}: a response was submitted (v${versionNumber})`,
      payload: { requestId: request.id, responseId: response.id },
    });
    return {
      responseId: response.id,
      versionId: version.id,
      versionNumber,
      status: response.status,
      autoScores: auto,
      submittedAt: now,
    };
  }

  async getHistory(assignmentId: string, user: RequestUser) {
    const { target, request } = await this.loadRespondentAssignment(
      assignmentId,
      user,
    ).catch(async (err) => {
      // Owner/reviewer may also inspect history.
      const t = await this.targets.findOne({ where: { id: assignmentId } });
      if (!t) throw err;
      const req = await this.requests.findOne({ where: { id: t.requestId } });
      if (!req) throw err;
      assertTenantAccess(t.tenantId, user);
      if (this.access.requestRole(req, user) === 'none') throw err;
      return {
        target: t,
        request: req,
        supplierProfileId: null,
        isSupplier: false,
      };
    });
    const response = await this.responses.findOne({
      where: { assignmentId: target.id },
    });
    if (!response) return { versions: [] };
    const versions = await this.versions.find({
      where: { responseId: response.id },
      order: { versionNumber: 'ASC' },
    });
    return {
      responseId: response.id,
      requestId: request.id,
      versions: await Promise.all(
        versions.map(async (v) => ({
          ...v,
          attachments: (
            await this.attachments.find({
              where: { responseId: response.id, responseVersionId: v.id },
            })
          ).map((a) => {
            const dto = { ...a };
            delete (dto as Partial<typeof a>).storageKey;
            return dto;
          }),
        })),
      ),
    };
  }

  async listResponsesForRequest(
    requestId: string,
    user: RequestUser,
    query: { status?: string; page?: number; limit?: number },
  ) {
    const request = await this.requests.findOne({ where: { id: requestId } });
    if (!request) throw new NotFoundException('Information request not found');
    assertTenantAccess(request.tenantId, user);
    if (this.access.requestRole(request, user) === 'none') {
      throw new ForbiddenException(
        'Only the owner or a reviewer can view responses',
      );
    }
    const targets = await this.targets.find({ where: { requestId } });
    const responseIds = targets
      .map((t) => t.responseId)
      .filter(Boolean) as string[];
    const responses = responseIds.length
      ? await this.responses.find({ where: { id: In(responseIds) } })
      : [];
    const byAssignment = new Map(responses.map((r) => [r.assignmentId, r]));
    let rows = targets.map((t) => ({
      ...t,
      response: byAssignment.get(t.id) ?? null,
      isOverdue: this.requestsService.isOverdue(t),
    }));
    if (query.status) rows = rows.filter((r) => r.status === query.status);
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(200, Math.max(1, query.limit ?? 20));
    const total = rows.length;
    rows = rows.slice((page - 1) * limit, page * limit);
    return toPaginatedResult(rows, total, page, limit);
  }

  async getResponseForReview(responseId: string, user: RequestUser) {
    const response = await this.responses.findOne({
      where: { id: responseId },
    });
    if (!response) throw new NotFoundException('Response not found');
    const request = response.requestId
      ? await this.requests.findOne({ where: { id: response.requestId } })
      : null;
    const target = response.assignmentId
      ? await this.targets.findOne({ where: { id: response.assignmentId } })
      : null;
    if (!request || !target)
      throw new NotFoundException('Request or assignment not found');
    await this.access.assertTenantOrSupplierParty(
      response.tenantId,
      user,
      target.supplierId,
    );
    const role = this.access.requestRole(request, user);
    const supplierProfileId = await this.access.supplierProfileIdForUser(user);
    const isRespondent = await this.access.isRespondent(
      target,
      user,
      supplierProfileId,
    );
    if (role === 'none' && !isRespondent) {
      throw new ForbiddenException('You do not have access to this response');
    }
    const schema = await this.schemaForRequest(request);
    const [attachmentsList, reviewRows, commentRows] = await Promise.all([
      this.attachmentsService.listForResponse(response.id),
      this.reviews.find({
        where: { responseId: response.id },
        order: { createdAt: 'DESC' },
      }),
      this.comments.find({
        where: { responseId: response.id },
        order: { createdAt: 'ASC' },
      }),
    ]);
    const version = response.currentVersionId
      ? await this.versions.findOne({
          where: { id: response.currentVersionId },
        })
      : null;
    const isSupplier = user.role === 'supplier';
    return {
      response,
      assignment: target,
      request: {
        id: request.id,
        requestCode: request.requestCode,
        title: request.title,
        requestType: request.requestType,
        status: request.status,
        dueDate: request.dueDate,
        responseScope: request.responseScope,
        ...(role !== 'none'
          ? { ownerId: request.ownerId, reviewerIds: request.reviewerIds }
          : {}),
      },
      schema,
      answers: version?.answers ?? response.answers ?? {},
      version: version
        ? {
            id: version.id,
            versionNumber: version.versionNumber,
            submittedAt: version.submittedAt,
          }
        : null,
      attachments: attachmentsList,
      reviews: reviewRows,
      comments: commentRows.filter(
        (c) => role !== 'none' || c.visibility === 'respondent',
      ),
      autoScores: isSupplier ? null : (response.autoScores ?? null),
      manualScores: isSupplier ? null : (response.manualScores ?? null),
      totalScore: response.totalScore,
      accessRole: role === 'none' ? 'respondent' : role,
    };
  }

  /** Template-version lookup used by analytics/exports services. */
  async templateVersion(versionId: string) {
    return this.templateVersions.findOne({ where: { id: versionId } });
  }
}
