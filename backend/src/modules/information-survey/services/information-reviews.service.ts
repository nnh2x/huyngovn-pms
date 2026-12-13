import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { existsSync, mkdirSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { InformationRequest } from '../../../database/entities/information-request.entity';
import { InformationRequestTarget } from '../../../database/entities/information-request-target.entity';
import { InformationResponse } from '../../../database/entities/information-response.entity';
import { InformationResponseAttachment } from '../../../database/entities/information-response-attachment.entity';
import { InformationResponseComment } from '../../../database/entities/information-response-comment.entity';
import { InformationResponseReview } from '../../../database/entities/information-response-review.entity';
import type { AppConfiguration } from '../../../config/configuration';
import type { RequestUser } from '../../auth/jwt.strategy';
import { assertTenantAccess } from '../../tenants/tenant-access';
import { flattenFields } from '../dynamic-form.engine';
import type {
  CreateCommentDto,
  ReviewDto,
} from '../dto/information-survey.dto';
import { InformationAccessService } from './information-access.service';
import { InformationAttachmentsService } from './information-attachments.service';
import { InformationRequestsService } from './information-requests.service';

@Injectable()
export class InformationReviewsService {
  private readonly uploadRoot: string;

  constructor(
    @InjectRepository(InformationResponse)
    private readonly responses: Repository<InformationResponse>,
    @InjectRepository(InformationRequestTarget)
    private readonly targets: Repository<InformationRequestTarget>,
    @InjectRepository(InformationRequest)
    private readonly requests: Repository<InformationRequest>,
    @InjectRepository(InformationResponseReview)
    private readonly reviews: Repository<InformationResponseReview>,
    @InjectRepository(InformationResponseComment)
    private readonly comments: Repository<InformationResponseComment>,
    @InjectRepository(InformationResponseAttachment)
    private readonly attachments: Repository<InformationResponseAttachment>,
    private readonly access: InformationAccessService,
    private readonly requestsService: InformationRequestsService,
    private readonly attachmentsService: InformationAttachmentsService,
    config: ConfigService<AppConfiguration, true>,
  ) {
    this.uploadRoot =
      config.get<string>('storage.uploadDir', { infer: true }) ??
      join(process.cwd(), 'uploads');
  }

  private async load(responseId: string, user: RequestUser) {
    const response = await this.responses.findOne({
      where: { id: responseId },
    });
    if (!response) throw new NotFoundException('Response not found');
    assertTenantAccess(response.tenantId, user);
    const request = await this.requests.findOne({
      where: { id: response.requestId },
    });
    const target = await this.targets.findOne({
      where: { id: response.assignmentId },
    });
    if (!request || !target)
      throw new NotFoundException('Request or assignment not found');
    return { response, request, target };
  }

  private assertReviewer(
    request: InformationRequest,
    user: RequestUser,
  ): 'owner' | 'reviewer' {
    const role = this.access.requestRole(request, user);
    if (role === 'none') {
      throw new ForbiddenException(
        'Only the request owner or an assigned reviewer can review responses',
      );
    }
    return role;
  }

  private recomputeTotal(
    response: InformationResponse,
    manual: Record<string, unknown>,
  ): string | null {
    const auto = (response.autoScores ?? {}) as Record<
      string,
      { score?: number }
    >;
    let total = Object.values(auto).reduce(
      (s, v) => s + (Number(v?.score) || 0),
      0,
    );
    let has = Object.keys(auto).length > 0;
    for (const v of Object.values(manual)) {
      const score =
        typeof v === 'number'
          ? v
          : Number((v as { score?: number })?.score ?? 0);
      total += score;
      has = true;
    }
    return has ? String(Math.round(total * 10000) / 10000) : null;
  }

  /** Copies submitted attachments into new working rows (files copied, not shared). */
  private async cloneWorkingAttachments(
    response: InformationResponse,
  ): Promise<Map<string, string>> {
    const map = new Map<string, string>();
    if (!response.currentVersionId) return map;
    const submitted = await this.attachments.find({
      where: {
        responseId: response.id,
        responseVersionId: response.currentVersionId,
      },
    });
    for (const a of submitted) {
      const sourcePath = join(this.uploadRoot, a.storageKey);
      let storageKey = a.storageKey;
      if (existsSync(sourcePath)) {
        const dir = join(
          this.uploadRoot,
          'information',
          a.tenantId,
          response.id,
        );
        mkdirSync(dir, { recursive: true });
        const name = `${randomUUID()}-${a.originalName}`;
        storageKey = join('information', a.tenantId, response.id, name);
        copyFileSync(sourcePath, join(this.uploadRoot, storageKey));
      }
      const copy = await this.attachments.save(
        this.attachments.create({
          ...a,
          id: undefined as never,
          responseVersionId: null,
          storageKey,
          version: a.version + 1,
        }),
      );
      map.set(a.id, copy.id);
    }
    return map;
  }

  private remapAttachmentIds(
    answers: Record<string, unknown>,
    idMap: Map<string, string>,
  ): Record<string, unknown> {
    if (!idMap.size) return answers;
    const walk = (v: unknown): unknown => {
      if (Array.isArray(v)) return v.map(walk);
      if (v && typeof v === 'object') {
        const o = v as Record<string, unknown>;
        if (typeof o.id === 'string' && idMap.has(o.id))
          return { ...o, id: idMap.get(o.id) };
        const out: Record<string, unknown> = {};
        for (const [k, val] of Object.entries(o)) out[k] = walk(val);
        return out;
      }
      if (typeof v === 'string' && idMap.has(v)) return idMap.get(v);
      return v;
    };
    return walk(structuredClone(answers)) as Record<string, unknown>;
  }

  async review(responseId: string, dto: ReviewDto, user: RequestUser) {
    const { response, request, target } = await this.load(responseId, user);
    this.assertReviewer(request, user);
    const schema = await this.attachmentsService.schemaForRequest(request);
    const knownKeys = new Set(
      flattenFields(schema).map(({ field }) => field.key),
    );
    if (dto.revisionFieldKeys?.some((k) => !knownKeys.has(k))) {
      throw new BadRequestException(
        'Revision field keys must reference fields of the template version',
      );
    }
    const now = new Date();
    if (dto.action !== 'score' && response.status !== 'submitted') {
      throw new BadRequestException(
        `Only submitted responses can be reviewed (current: ${response.status})`,
      );
    }
    if (
      dto.action === 'request_revision' &&
      !dto.overallComment?.trim() &&
      !dto.reason?.trim()
    ) {
      throw new BadRequestException(
        'Requesting a revision requires an explanation for the respondent',
      );
    }
    if (
      dto.action === 'reject' &&
      !dto.overallComment?.trim() &&
      !dto.reason?.trim()
    ) {
      throw new BadRequestException('Rejecting a response requires a reason');
    }

    let manualScores = response.manualScores ?? {};
    if (dto.scores) {
      const normalized: Record<string, unknown> = { ...manualScores };
      for (const [fieldKey, raw] of Object.entries(dto.scores)) {
        if (!knownKeys.has(fieldKey))
          throw new BadRequestException(`Unknown scoring field "${fieldKey}"`);
        const n =
          typeof raw === 'number'
            ? raw
            : Number((raw as { score?: unknown })?.score);
        if (!Number.isFinite(n) || n < 0)
          throw new BadRequestException(
            `Invalid manual score for "${fieldKey}"`,
          );
        normalized[fieldKey] = n;
      }
      manualScores = normalized;
      response.manualScores = manualScores;
    }

    const review = await this.reviews.save(
      this.reviews.create({
        tenantId: response.tenantId,
        responseId: response.id,
        responseVersionId: response.currentVersionId,
        action: dto.action as never,
        overallComment:
          dto.overallComment?.trim() || dto.reason?.trim() || null,
        fieldComments: dto.fieldComments ?? null,
        scores: dto.scores ?? null,
        revisionFieldKeys: dto.revisionFieldKeys ?? null,
        reviewerId: user.sub,
      }),
    );
    for (const fc of dto.fieldComments ?? []) {
      const body = typeof fc.body === 'string' ? fc.body.trim() : '';
      if (!body) continue;
      await this.comments.save(
        this.comments.create({
          tenantId: response.tenantId,
          responseId: response.id,
          responseVersionId: response.currentVersionId,
          fieldKey: typeof fc.fieldKey === 'string' ? fc.fieldKey : null,
          body,
          visibility:
            fc.visibility === 'respondent' ? 'respondent' : 'internal',
          authorId: user.sub,
        }),
      );
    }

    if (dto.action === 'accept' || dto.action === 'reject') {
      response.status = dto.action === 'accept' ? 'accepted' : 'rejected';
      target.status = response.status;
      response.reviewedBy = user.sub;
      response.reviewedAt = now;
      response.totalScore = this.recomputeTotal(response, manualScores);
      await this.responses.save(response);
      await this.targets.save(target);
    } else if (dto.action === 'request_revision') {
      const idMap = await this.cloneWorkingAttachments(response);
      const submitted = response.answers ?? {};
      response.answers = this.remapAttachmentIds(submitted, idMap);
      response.status = 'revision_required';
      response.reviewedBy = user.sub;
      response.reviewedAt = now;
      response.totalScore = this.recomputeTotal(response, manualScores);
      await this.responses.save(response);
      target.status = 'revision_required';
      await this.targets.save(target);
    } else {
      response.totalScore = this.recomputeTotal(response, manualScores);
      await this.responses.save(response);
    }
    await this.requestsService.recomputeStatus(request);
    await this.access.logActivity({
      tenantId: request.tenantId,
      entityType: 'information_response',
      entityId: response.id,
      action: dto.action,
      actorId: user.sub,
      metadata: {
        requestId: request.id,
        responseId: response.id,
        revisionFieldKeys: dto.revisionFieldKeys ?? [],
      },
    });
    // Notify respondent (feedback visibility rules applied at read time).
    const notifyIds: string[] = [];
    if (target.respondentUserId) notifyIds.push(target.respondentUserId);
    else if (target.supplierId)
      notifyIds.push(...(await this.access.supplierUserIds(target.supplierId)));
    else if (target.orgUnitId)
      notifyIds.push(
        ...(await this.access.orgMemberUserIds(
          request.tenantId,
          target.orgUnitId,
        )),
      );
    if (notifyIds.length && dto.action !== 'score') {
      await this.access.notifyUsers({
        tenantId: request.tenantId,
        userIds: notifyIds,
        eventType: `information_survey.response_${dto.action}`,
        title:
          dto.action === 'request_revision'
            ? 'Revision requested'
            : `Response ${dto.action === 'accept' ? 'accepted' : 'rejected'}`,
        body: `${request.requestCode}: ${dto.overallComment?.trim() || dto.reason?.trim() || 'Your response was reviewed.'}`,
        payload: { requestId: request.id, responseId: response.id },
      });
    }
    return {
      review,
      responseStatus: response.status,
      totalScore: response.totalScore,
    };
  }

  async addComment(
    responseId: string,
    dto: CreateCommentDto,
    user: RequestUser,
  ) {
    const { response, request, target } = await this.load(responseId, user);
    const role = this.access.requestRole(request, user);
    let visibility =
      dto.visibility === 'respondent' ? 'respondent' : 'internal';
    if (role === 'none') {
      const supplierProfileId =
        await this.access.supplierProfileIdForUser(user);
      if (!(await this.access.isRespondent(target, user, supplierProfileId))) {
        throw new ForbiddenException('You do not have access to this response');
      }
      visibility = 'respondent';
    }
    const saved = await this.comments.save(
      this.comments.create({
        tenantId: response.tenantId,
        responseId: response.id,
        responseVersionId: response.currentVersionId,
        fieldKey: dto.fieldKey ?? null,
        body: dto.body.trim(),
        visibility: visibility as never,
        authorId: user.sub,
      }),
    );
    await this.access.logActivity({
      tenantId: request.tenantId,
      entityType: 'information_response',
      entityId: response.id,
      action: 'comment_added',
      actorId: user.sub,
      metadata: {
        requestId: request.id,
        fieldKey: dto.fieldKey ?? null,
        visibility,
      },
    });
    return saved;
  }
}
