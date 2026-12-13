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
import { InformationActivityLog } from '../../../database/entities/information-activity-log.entity';
import { ItemMaster } from '../../../database/entities/item-master.entity';
import {
  InformationRequest,
  type InformationResponseScope,
} from '../../../database/entities/information-request.entity';
import { InformationRequestItem } from '../../../database/entities/information-request-item.entity';
import { InformationResponseAttachment } from '../../../database/entities/information-response-attachment.entity';
import {
  InformationRequestTarget,
  type InformationTargetKind,
} from '../../../database/entities/information-request-target.entity';
import { OrgUnit } from '../../../database/entities/org-unit.entity';
import { SupplierProfile } from '../../../database/entities/supplier-profile.entity';
import { User } from '../../../database/entities/user.entity';
import {
  paginationSkipTake,
  toPaginatedResult,
  type PaginatedResult,
} from '../../../common/dto/pagination-query.dto';
import type { RequestUser } from '../../auth/jwt.strategy';
import { assertTenantAccess } from '../../tenants/tenant-access';
import type {
  AddRecipientsDto,
  CreateRequestDto,
  ExtendDeadlineDto,
  ListAssignmentsQueryDto,
  ListRequestsQueryDto,
  RemindDto,
  UpdateRequestDto,
} from '../dto/information-survey.dto';
import { InformationAccessService } from './information-access.service';
import { InformationAttachmentsService } from './information-attachments.service';
import { InformationTemplatesService } from './information-templates.service';

export type AudienceEntry = {
  kind: InformationTargetKind;
  id: string;
  respondentUserId?: string | null;
  itemId?: string | null;
};

export type TargetDescriptor = {
  targetKind: InformationTargetKind;
  respondentUserId: string | null;
  supplierId: string | null;
  orgUnitId: string | null;
  itemId: string | null;
  scopeKey: string;
  snapshot: Record<string, unknown>;
};

function entryId(raw: unknown): string {
  if (typeof raw === 'string') return raw;
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    if (typeof o.id === 'string') return o.id;
    if (typeof o.userId === 'string') return o.userId;
    if (typeof o.supplierId === 'string') return o.supplierId;
    if (typeof o.orgUnitId === 'string') return o.orgUnitId;
  }
  throw new BadRequestException('Audience entry is missing an id');
}

export function normalizeAudience(input: {
  audience?: Array<Record<string, unknown>>;
  users?: unknown[];
  suppliers?: unknown[];
  departments?: unknown[];
  teams?: unknown[];
  orgUnits?: unknown[];
}): AudienceEntry[] {
  const out: AudienceEntry[] = [];
  const push = (kind: InformationTargetKind, raw: unknown) => {
    const o =
      raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    out.push({
      kind,
      id: entryId(raw),
      respondentUserId:
        typeof o.respondentUserId === 'string' ? o.respondentUserId : null,
      itemId: typeof o.itemId === 'string' ? o.itemId : null,
    });
  };
  for (const e of input.audience ?? []) {
    const kind = (
      typeof e.kind === 'string' ? e.kind : ''
    ) as InformationTargetKind;
    if (
      !['user', 'supplier', 'department', 'team', 'org_unit'].includes(kind)
    ) {
      throw new BadRequestException(
        `Unknown audience kind "${typeof e.kind === 'string' ? e.kind : 'invalid'}"`,
      );
    }
    push(
      kind,
      e.id && typeof e.id === 'object'
        ? e
        : {
            id: e.id ?? e.supplierId ?? e.orgUnitId ?? e.userId,
            respondentUserId: e.respondentUserId,
            itemId: e.itemId,
          },
    );
  }
  for (const u of input.users ?? []) push('user', u);
  for (const s of input.suppliers ?? []) push('supplier', s);
  for (const d of input.departments ?? []) push('department', d);
  for (const t of input.teams ?? []) push('team', t);
  for (const o of input.orgUnits ?? []) push('org_unit', o);
  return out;
}

@Injectable()
export class InformationRequestsService {
  constructor(
    @InjectRepository(InformationRequest)
    private readonly requests: Repository<InformationRequest>,
    @InjectRepository(InformationRequestTarget)
    private readonly targets: Repository<InformationRequestTarget>,
    @InjectRepository(InformationRequestItem)
    private readonly requestItems: Repository<InformationRequestItem>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(SupplierProfile)
    private readonly suppliers: Repository<SupplierProfile>,
    @InjectRepository(ItemMaster)
    private readonly items: Repository<ItemMaster>,
    @InjectRepository(OrgUnit) private readonly orgUnits: Repository<OrgUnit>,
    @InjectRepository(EmployeeOrgMembership)
    private readonly memberships: Repository<EmployeeOrgMembership>,
    @InjectRepository(InformationResponseAttachment)
    private readonly attachmentsRepo: Repository<InformationResponseAttachment>,
    @InjectRepository(InformationActivityLog)
    private readonly activityLog: Repository<InformationActivityLog>,
    private readonly access: InformationAccessService,
    private readonly attachmentsService: InformationAttachmentsService,
    private readonly templatesService: InformationTemplatesService,
  ) {}

  private async supplierInTenant(
    tenantId: string,
    id: string,
  ): Promise<SupplierProfile> {
    const supplier = await this.suppliers.findOne({
      where: [
        { id, tenantId },
        { id, buyerTenantId: tenantId },
      ],
    });
    if (!supplier)
      throw new BadRequestException(
        `Supplier ${id} does not belong to this tenant`,
      );
    return supplier;
  }

  private async userInTenant(tenantId: string, id: string): Promise<User> {
    const user = await this.users.findOne({ where: { id, tenantId } });
    if (!user)
      throw new BadRequestException(
        `User ${id} does not belong to this tenant`,
      );
    return user;
  }

  private async orgInTenant(tenantId: string, id: string): Promise<OrgUnit> {
    const org = await this.orgUnits.findOne({ where: { id, tenantId } });
    if (!org)
      throw new BadRequestException(
        `Organization unit ${id} does not belong to this tenant`,
      );
    return org;
  }

  /**
   * Resolves audience entries to assignment descriptors honouring the
   * response scope. Pure with respect to persistence: used both for the
   * pre-publish recipient preview and foractual publish.
   */
  async resolveTargets(input: {
    tenantId: string;
    entries: AudienceEntry[];
    scope: InformationResponseScope;
    relatedItemIds: string[];
  }): Promise<TargetDescriptor[]> {
    const { tenantId, scope } = input;
    const descriptors: TargetDescriptor[] = [];
    const seen = new Set<string>();
    const add = (d: TargetDescriptor) => {
      if (seen.has(d.scopeKey)) return;
      seen.add(d.scopeKey);
      descriptors.push(d);
    };
    const itemSuffix = (itemId: string | null | undefined) =>
      itemId ? `:item:${itemId}` : '';
    const normItem = (v: string | null | undefined): string | null => v ?? null;
    for (const entry of input.entries) {
      if (entry.kind === 'user') {
        const user = await this.userInTenant(tenantId, entry.id);
        const itemId = entry.itemId;
        add({
          targetKind: 'user',
          respondentUserId: user.id,
          supplierId: null,
          orgUnitId: null,
          itemId: normItem(itemId),
          scopeKey:
            scope === 'multiple'
              ? `user:${user.id}${itemSuffix(itemId)}`
              : `user:${user.id}${itemSuffix(itemId)}`,
          snapshot: { kind: 'user', userId: user.id, label: user.email },
        });
      } else if (entry.kind === 'supplier') {
        const supplier = await this.supplierInTenant(tenantId, entry.id);
        const itemIds =
          scope === 'per_supplier_item'
            ? entry.itemId
              ? [entry.itemId]
              : input.relatedItemIds
            : [entry.itemId];
        for (const itemId of itemIds) {
          add({
            targetKind: 'supplier',
            respondentUserId: null,
            supplierId: supplier.id,
            orgUnitId: null,
            itemId: normItem(itemId),
            scopeKey: `supplier:${supplier.id}${itemSuffix(itemId)}`,
            snapshot: {
              kind: 'supplier',
              supplierId: supplier.id,
              label: supplier.legalName,
              taxId: supplier.taxId,
            },
          });
        }
      } else {
        const org = await this.orgInTenant(tenantId, entry.id);
        const baseSnapshot = {
          kind: entry.kind,
          orgUnitId: org.id,
          label: org.name,
          code: org.code,
          orgType: org.type,
        };
        if (entry.respondentUserId) {
          const user = await this.userInTenant(
            tenantId,
            entry.respondentUserId,
          );
          add({
            targetKind: entry.kind,
            respondentUserId: user.id,
            supplierId: null,
            orgUnitId: org.id,
            itemId: normItem(entry.itemId),
            scopeKey:
              scope === 'multiple' ||
              scope === 'per_department' ||
              scope === 'per_team'
                ? `${entry.kind}:${org.id}:user:${user.id}${itemSuffix(entry.itemId)}`
                : `user:${user.id}${itemSuffix(entry.itemId)}`,
            snapshot: {
              ...baseSnapshot,
              userId: user.id,
              label: org.name,
              respondentLabel: user.email,
            },
          });
        } else if (scope === 'per_department' || scope === 'per_team') {
          add({
            targetKind: entry.kind,
            respondentUserId: null,
            supplierId: null,
            orgUnitId: org.id,
            itemId: normItem(entry.itemId),
            scopeKey: `${entry.kind}:${org.id}${itemSuffix(entry.itemId)}`,
            snapshot: baseSnapshot,
          });
        } else {
          // Expand through existing membership data (read-only).
          const members = await this.memberships.find({
            where: { tenantId, orgUnitId: org.id },
          });
          if (!members.length) {
            throw new BadRequestException(
              `Organization unit "${org.name}" has no members. Specify a respondentUserId for this audience entry.`,
            );
          }
          for (const m of members) {
            add({
              targetKind: entry.kind,
              respondentUserId: m.userId,
              supplierId: null,
              orgUnitId: org.id,
              itemId: normItem(entry.itemId),
              scopeKey:
                scope === 'multiple'
                  ? `${entry.kind}:${org.id}:user:${m.userId}${itemSuffix(entry.itemId)}`
                  : `user:${m.userId}${itemSuffix(entry.itemId)}`,
              snapshot: { ...baseSnapshot, userId: m.userId },
            });
          }
        }
      }
    }
    return descriptors;
  }

  private async saveRelatedItems(
    tenantId: string,
    requestId: string,
    related: Array<Record<string, unknown>>,
  ): Promise<void> {
    await this.requestItems.delete({ requestId });
    for (const raw of related) {
      const itemId =
        typeof raw.itemId === 'string'
          ? raw.itemId
          : typeof raw.id === 'string'
            ? raw.id
            : null;
      const supplierId =
        typeof raw.supplierId === 'string' ? raw.supplierId : null;
      let snapshot: Record<string, unknown> = { ...raw };
      if (itemId) {
        const item = await this.items.findOne({
          where: { id: itemId, tenantId },
        });
        if (!item)
          throw new BadRequestException(
            `Item ${itemId} does not belong to this tenant`,
          );
        snapshot = {
          itemId: item.id,
          itemCode: item.itemCode,
          label: item.name,
          categoryId: item.categoryId,
          uomCode: item.defaultUomCode,
        };
      }
      if (supplierId) await this.supplierInTenant(tenantId, supplierId);
      await this.requestItems.save(
        this.requestItems.create({
          tenantId,
          requestId,
          itemId,
          supplierId,
          snapshot,
        }),
      );
    }
  }

  private async generateCode(
    tenantId: string,
    requested?: string,
  ): Promise<string> {
    if (requested) {
      const code = requested.trim().toUpperCase();
      const dup = await this.requests.findOne({
        where: { tenantId, requestCode: code },
      });
      if (dup)
        throw new ConflictException('Request code already exists in tenant');
      return code;
    }
    const count = await this.requests.count({ where: { tenantId } });
    let n = count + 1;
    for (;;) {
      const code = `IS-${String(n).padStart(4, '0')}`;
      const dup = await this.requests.findOne({
        where: { tenantId, requestCode: code },
      });
      if (!dup) return code;
      n += 1;
    }
  }

  async create(dto: CreateRequestDto, user: RequestUser) {
    const tenantId = this.access.tenantId(user);
    const { template, version } =
      await this.templatesService.findVersionForRequest(
        dto.templateVersionId,
        user,
      );
    if (template.status === 'archived') {
      throw new ConflictException(
        'Archived templates cannot be used for new requests',
      );
    }
    if (version.status !== 'published') {
      throw new ConflictException(
        'Only published template versions can be used to create a request',
      );
    }
    if (template.templateType === 'rfq_pr_item_requirement') {
      throw new BadRequestException(
        'RFQ_PR_ITEM_REQUIREMENT templates are only for per-PR-item RFQ configuration, not standalone requests',
      );
    }
    if (template.templateType !== dto.requestType) {
      throw new BadRequestException(
        `Template type ${template.templateType} does not match request type ${dto.requestType}`,
      );
    }
    let ownerId = user.sub;
    if (dto.ownerId) {
      await this.userInTenant(tenantId, dto.ownerId);
      ownerId = dto.ownerId;
    }
    for (const reviewerId of dto.reviewers ?? [])
      await this.userInTenant(tenantId, reviewerId);
    const audience = normalizeAudience(dto);
    const supportingAttachments = dto.supportingAttachments?.length
      ? await this.attachmentsService.validateSupportingAttachments(
          tenantId,
          dto.supportingAttachments,
        )
      : null;
    const request = await this.requests.save(
      this.requests.create({
        tenantId,
        requestCode: await this.generateCode(tenantId, dto.code),
        title: dto.title.trim(),
        requestType: dto.requestType,
        templateId: template.id,
        templateVersionId: version.id,
        description: dto.description?.trim() ?? null,
        purpose: dto.purpose?.trim() ?? null,
        priority: dto.priority ?? 'normal',
        ownerId,
        status: 'draft',
        responseScope: (dto.responseScope ??
          'per_user') as InformationResponseScope,
        startDate: dto.startDate ? new Date(dto.startDate) : null,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        audience: audience as unknown as Array<Record<string, unknown>>,
        reviewerIds: dto.reviewers ?? [],
        reminderConfig: dto.reminderConfig ?? null,
        semanticMapping: dto.semanticMapping ?? null,
        supportingAttachments,
        createdBy: user.sub,
        updatedBy: user.sub,
      }),
    );
    if (dto.relatedItems?.length) {
      await this.saveRelatedItems(tenantId, request.id, dto.relatedItems);
    }
    await this.access.logActivity({
      tenantId,
      entityType: 'information_request',
      entityId: request.id,
      action: 'created',
      actorId: user.sub,
      metadata: { requestCode: request.requestCode },
    });
    return this.getDetail(request.id, user);
  }

  async previewRecipients(dto: CreateRequestDto, user: RequestUser) {
    const tenantId = this.access.tenantId(user);
    const relatedItemIds = (dto.relatedItems ?? [])
      .map((r) =>
        typeof r.itemId === 'string'
          ? r.itemId
          : typeof r.id === 'string'
            ? r.id
            : null,
      )
      .filter((x): x is string => Boolean(x));
    const descriptors = await this.resolveTargets({
      tenantId,
      entries: normalizeAudience(dto),
      scope: (dto.responseScope ?? 'per_user') as InformationResponseScope,
      relatedItemIds,
    });
    return {
      count: descriptors.length,
      recipients: descriptors.map((d) => ({
        targetKind: d.targetKind,
        respondentUserId: d.respondentUserId,
        supplierId: d.supplierId,
        orgUnitId: d.orgUnitId,
        itemId: d.itemId,
        label:
          typeof d.snapshot.label === 'string' ? d.snapshot.label : d.scopeKey,
        snapshot: d.snapshot,
      })),
    };
  }

  async requireRequest(
    id: string,
    user: RequestUser,
  ): Promise<InformationRequest> {
    const request = await this.requests.findOne({ where: { id } });
    if (!request) throw new NotFoundException('Information request not found');
    if (user.tenantId !== request.tenantId && !this.access.isPlatform(user)) {
      // Cross-tenant supplier party: allowed only with an assignment here.
      const mine = await this.access.respondentTargets(id, user);
      if (!mine.length) {
        throw new ForbiddenException('Cross-tenant access denied');
      }
      return request;
    }
    assertTenantAccess(request.tenantId, user);
    return request;
  }

  private assertOwner(request: InformationRequest, user: RequestUser): void {
    if (this.access.isPlatform(user)) return;
    if (request.ownerId !== user.sub) {
      throw new ForbiddenException(
        'Only the request owner can perform this action',
      );
    }
  }

  async list(
    user: RequestUser,
    query: ListRequestsQueryDto,
  ): Promise<PaginatedResult<unknown>> {
    const tenantId = this.access.tenantId(user);
    const { skip, take, page, limit } = paginationSkipTake(query);
    const qb = this.requests
      .createQueryBuilder('r')
      .where('r.tenant_id = :tenantId', { tenantId })
      .orderBy('r.updatedAt', 'DESC');
    if (query.status)
      qb.andWhere('r.status = :status', { status: query.status });
    if (query.requestType)
      if (query.requestType.includes(',')) {
        qb.andWhere('r.request_type IN (:...types)', {
          types: query.requestType.split(',').filter(Boolean),
        });
      } else {
        qb.andWhere('r.request_type = :type', {
          type: query.requestType,
        });
      }
    if (query.priority)
      qb.andWhere('r.priority = :priority', { priority: query.priority });
    if (query.ownerId)
      qb.andWhere('r.owner_id = :ownerId', { ownerId: query.ownerId });
    const search = query.search?.trim();
    if (search)
      qb.andWhere('(r.request_code ILIKE :s OR r.title ILIKE :s)', {
        s: `%${search}%`,
      });
    if (query.mine === '1' || query.mine === 'true') {
      const all = await this.requests.find({
        where: { tenantId },
        select: { id: true, ownerId: true, reviewerIds: true },
      });
      const ids = all
        .filter(
          (r) =>
            r.ownerId === user.sub || (r.reviewerIds ?? []).includes(user.sub),
        )
        .map((r) => r.id);
      qb.andWhere('r.id IN (:...ids)', {
        ids: ids.length ? ids : ['00000000-0000-0000-0000-000000000000'],
      });
    }
    const [rows, total] = await qb.skip(skip).take(take).getManyAndCount();
    const enriched = await this.enrich(rows);
    return toPaginatedResult(enriched, total, page, limit);
  }

  private async enrich(rows: InformationRequest[]) {
    if (!rows.length) return rows;
    const ids = rows.map((r) => r.id);
    const counts = await this.targets
      .createQueryBuilder('t')
      .select('t.request_id', 'requestId')
      .addSelect('COUNT(*)', 'total')
      .addSelect(
        "COUNT(*) FILTER (WHERE t.status IN ('submitted','accepted','rejected'))",
        'submitted',
      )
      .addSelect(
        "COUNT(*) FILTER (WHERE t.status IN ('pending','draft','revision_required'))",
        'pending',
      )
      .where('t.request_id IN (:...ids)', { ids })
      .groupBy('t.request_id')
      .getRawMany<{
        requestId: string;
        total: string;
        submitted: string;
        pending: string;
      }>();
    const byId = new Map(counts.map((c) => [c.requestId, c]));
    return rows.map((r) => {
      const c = byId.get(r.id);
      const total = Number(c?.total ?? 0);
      const submitted = Number(c?.submitted ?? 0);
      return {
        ...r,
        assignmentCount: total,
        submittedCount: submitted,
        pendingCount: Number(c?.pending ?? 0),
        responseRate: total ? Math.round((submitted / total) * 100) : 0,
        isOverdue: Boolean(
          r.dueDate &&
          r.dueDate.getTime() < Date.now() &&
          !['completed', 'closed', 'cancelled'].includes(r.status),
        ),
      };
    });
  }

  async getDetail(id: string, user: RequestUser) {
    const request = await this.requireRequest(id, user);
    const role = this.access.requestRole(request, user);
    const [relatedItems, respondentTargetsOfMine] = await Promise.all([
      this.requestItems.find({ where: { requestId: id } }),
      role === 'none'
        ? this.access.respondentTargets(id, user)
        : Promise.resolve([]),
    ]);
    if (role === 'none' && !respondentTargetsOfMine?.length) {
      throw new ForbiddenException('You do not have access to this request');
    }
    const [enriched] = await this.enrich([request]);
    if (role === 'none') {
      // Respondent-scoped view: no reviewers, no other respondents' data.
      const rest = { ...enriched };
      delete (rest as Partial<InformationRequest>).reviewerIds;
      return {
        ...rest,
        relatedItems,
        myAssignmentIds: respondentTargetsOfMine.map((t) => t.id),
        accessRole: 'respondent',
      };
    }
    const targets = await this.targets.find({
      where: { requestId: id },
      order: { createdAt: 'ASC' },
    });
    return { ...enriched, relatedItems, targets, accessRole: role };
  }

  async update(id: string, dto: UpdateRequestDto, user: RequestUser) {
    const request = await this.requireRequest(id, user);
    this.assertOwner(request, user);
    if (request.status !== 'draft') {
      throw new ConflictException(
        'Only draft requests can be edited directly; published requests change via dedicated actions',
      );
    }
    if (dto.title !== undefined) request.title = dto.title.trim();
    if (dto.description !== undefined)
      request.description = dto.description.trim() || null;
    if (dto.purpose !== undefined) request.purpose = dto.purpose.trim() || null;
    if (dto.priority !== undefined) request.priority = dto.priority;
    if (dto.startDate !== undefined)
      request.startDate = dto.startDate ? new Date(dto.startDate) : null;
    if (dto.dueDate !== undefined)
      request.dueDate = dto.dueDate ? new Date(dto.dueDate) : null;
    if (dto.reviewers !== undefined) {
      for (const reviewerId of dto.reviewers)
        await this.userInTenant(request.tenantId, reviewerId);
      request.reviewerIds = dto.reviewers;
    }
    if (dto.reminderConfig !== undefined)
      request.reminderConfig = dto.reminderConfig;
    if (dto.semanticMapping !== undefined)
      request.semanticMapping = dto.semanticMapping;
    const audienceInput = {
      audience: dto.audience,
      users: dto.users,
      suppliers: dto.suppliers,
      departments: dto.departments,
      teams: dto.teams,
      orgUnits: dto.orgUnits,
    };
    if (
      dto.audience !== undefined ||
      dto.users !== undefined ||
      dto.suppliers !== undefined ||
      dto.departments !== undefined ||
      dto.teams !== undefined ||
      dto.orgUnits !== undefined
    ) {
      request.audience = normalizeAudience(audienceInput);
    }
    request.updatedBy = user.sub;
    const saved = await this.requests.save(request);
    if (dto.relatedItems !== undefined) {
      await this.saveRelatedItems(
        request.tenantId,
        request.id,
        dto.relatedItems,
      );
    }
    await this.access.logActivity({
      tenantId: request.tenantId,
      entityType: 'information_request',
      entityId: request.id,
      action: 'updated',
      actorId: user.sub,
    });
    return this.getDetail(saved.id, user);
  }

  async publish(id: string, user: RequestUser) {
    const request = await this.requireRequest(id, user);
    this.assertOwner(request, user);
    if (request.status !== 'draft') {
      // Idempotent retry: publishing an already-published request is a no-op.
      return this.getDetail(id, user);
    }
    const { template, version } =
      await this.templatesService.findVersionForRequest(
        request.templateVersionId,
        user,
      );
    if (template.status === 'archived')
      throw new ConflictException(
        'Archived templates cannot be used for new requests',
      );
    if (version.status !== 'published')
      throw new ConflictException('Template version is not published');
    if (request.dueDate && request.dueDate.getTime() < Date.now()) {
      throw new BadRequestException(
        'Due date must not be in the past at publish time',
      );
    }
    const related = await this.requestItems.find({ where: { requestId: id } });
    const relatedItemIds = related
      .map((r) => r.itemId)
      .filter((x): x is string => Boolean(x));
    const entries = (request.audience ?? []) as unknown as AudienceEntry[];
    if (!entries.length)
      throw new BadRequestException(
        'Add at least one recipient before publishing',
      );
    const descriptors = await this.resolveTargets({
      tenantId: request.tenantId,
      entries,
      scope: request.responseScope,
      relatedItemIds,
    });
    await this.targets.delete({ requestId: id });
    for (const d of descriptors) {
      await this.targets.save(
        this.targets.create({
          tenantId: request.tenantId,
          requestId: id,
          targetKind: d.targetKind,
          respondentUserId: d.respondentUserId,
          supplierId: d.supplierId,
          orgUnitId: d.orgUnitId,
          itemId: d.itemId,
          scopeKey: d.scopeKey,
          snapshot: d.snapshot,
          status: 'pending',
          dueDate: request.dueDate,
        }),
      );
    }
    request.status = 'open';
    request.publishedAt = new Date();
    request.updatedBy = user.sub;
    await this.requests.save(request);
    await this.access.logActivity({
      tenantId: request.tenantId,
      entityType: 'information_request',
      entityId: id,
      action: 'published',
      actorId: user.sub,
      metadata: { assignmentCount: descriptors.length },
    });
    await this.notifyRespondentUsers(
      request,
      descriptors.map((d) => ({
        respondentUserId: d.respondentUserId,
        supplierId: d.supplierId,
        orgUnitId: d.orgUnitId,
      })),
      'information_survey.assigned',
      'New information request assigned',
      `${request.requestCode}: ${request.title}`,
    );
    return this.getDetail(id, user);
  }

  private async notifyRespondentUsers(
    request: InformationRequest,
    parties: Array<{
      respondentUserId: string | null;
      supplierId?: string | null;
      orgUnitId?: string | null;
    }>,
    eventType: string,
    title: string,
    body: string,
  ): Promise<number> {
    const userIds = new Set<string>();
    for (const p of parties) {
      if (p.respondentUserId) userIds.add(p.respondentUserId);
      else if (p.supplierId) {
        for (const id of await this.access.supplierUserIds(p.supplierId))
          userIds.add(id);
      } else if (p.orgUnitId) {
        for (const id of await this.access.orgMemberUserIds(
          request.tenantId,
          p.orgUnitId,
        ))
          userIds.add(id);
      }
    }
    await this.access.notifyUsers({
      tenantId: request.tenantId,
      userIds: [...userIds],
      eventType,
      title,
      body,
      payload: { requestId: request.id, requestCode: request.requestCode },
    });
    return userIds.size;
  }

  async recomputeStatus(
    request: InformationRequest,
  ): Promise<InformationRequest> {
    if (['draft', 'cancelled', 'closed', 'completed'].includes(request.status))
      return request;
    const targets = await this.targets.find({
      where: { requestId: request.id },
    });
    const active = targets.filter((t) => t.status !== 'cancelled');
    if (!active.length) return request;
    let next = request.status;
    if (active.every((t) => t.status === 'accepted' || t.status === 'rejected'))
      next = 'completed';
    else if (
      active.every((t) =>
        ['submitted', 'accepted', 'rejected'].includes(t.status),
      )
    )
      next = 'under_review';
    else if (active.some((t) => t.status !== 'pending')) next = 'in_progress';
    else next = 'open';
    if (next !== request.status) {
      request.status = next;
      await this.requests.save(request);
    }
    return request;
  }

  async cancel(id: string, user: RequestUser) {
    const request = await this.requireRequest(id, user);
    this.assertOwner(request, user);
    if (['completed', 'closed', 'cancelled'].includes(request.status)) {
      throw new ConflictException(
        `Request in status ${request.status} cannot be cancelled`,
      );
    }
    request.status = 'cancelled';
    request.cancelledAt = new Date();
    request.updatedBy = user.sub;
    const saved = await this.requests.save(request);
    const targets = await this.targets.find({ where: { requestId: id } });
    for (const t of targets) {
      if (['pending', 'draft'].includes(t.status)) {
        t.status = 'cancelled';
        await this.targets.save(t);
      }
    }
    await this.access.logActivity({
      tenantId: request.tenantId,
      entityType: 'information_request',
      entityId: id,
      action: 'cancelled',
      actorId: user.sub,
    });
    await this.notifyRespondentUsers(
      request,
      targets,
      'information_survey.cancelled',
      'Information request cancelled',
      `${request.requestCode}: ${request.title}`,
    );
    return saved;
  }

  async close(id: string, user: RequestUser) {
    const request = await this.requireRequest(id, user);
    this.assertOwner(request, user);
    if (['closed', 'cancelled'].includes(request.status)) {
      throw new ConflictException(
        `Request in status ${request.status} cannot be closed`,
      );
    }
    request.status = 'closed';
    request.closedAt = new Date();
    request.updatedBy = user.sub;
    const saved = await this.requests.save(request);
    await this.access.logActivity({
      tenantId: request.tenantId,
      entityType: 'information_request',
      entityId: id,
      action: 'closed',
      actorId: user.sub,
    });
    return saved;
  }

  async extendDeadline(id: string, dto: ExtendDeadlineDto, user: RequestUser) {
    const request = await this.requireRequest(id, user);
    this.assertOwner(request, user);
    if (
      ['draft', 'closed', 'cancelled', 'completed'].includes(request.status)
    ) {
      throw new ConflictException(
        `Deadline cannot be extended while request is ${request.status}`,
      );
    }
    const dueDate = new Date(dto.dueDate);
    if (dueDate.getTime() <= Date.now())
      throw new BadRequestException('New due date must be in the future');
    const previous = request.dueDate;
    request.dueDate = dueDate;
    request.updatedBy = user.sub;
    const saved = await this.requests.save(request);
    const targets = await this.targets.find({ where: { requestId: id } });
    for (const t of targets) {
      if (!['submitted', 'accepted', 'rejected'].includes(t.status)) {
        t.dueDate = dueDate;
        await this.targets.save(t);
      }
    }
    await this.access.logActivity({
      tenantId: request.tenantId,
      entityType: 'information_request',
      entityId: id,
      action: 'deadline_extended',
      actorId: user.sub,
      metadata: {
        previousDueDate: previous?.toISOString() ?? null,
        dueDate: dueDate.toISOString(),
      },
    });
    return saved;
  }

  async remind(id: string, dto: RemindDto, user: RequestUser) {
    const request = await this.requireRequest(id, user);
    this.assertOwner(request, user);
    if (
      ['draft', 'closed', 'cancelled', 'completed'].includes(request.status)
    ) {
      throw new ConflictException(
        `Reminders cannot be sent while request is ${request.status}`,
      );
    }
    let targets = await this.targets.find({ where: { requestId: id } });
    if (dto.assignmentIds?.length) {
      targets = targets.filter((t) => dto.assignmentIds!.includes(t.id));
    } else {
      targets = targets.filter((t) =>
        ['pending', 'draft', 'revision_required'].includes(t.status),
      );
    }
    const now = new Date();
    for (const t of targets) {
      t.lastRemindedAt = now;
      await this.targets.save(t);
    }
    const notified = await this.notifyRespondentUsers(
      request,
      targets,
      'information_survey.reminder',
      'Reminder: information request due soon',
      `${request.requestCode}: ${request.title}${request.dueDate ? ` (due ${request.dueDate.toISOString().slice(0, 10)})` : ''}`,
    );
    await this.access.logActivity({
      tenantId: request.tenantId,
      entityType: 'information_request',
      entityId: id,
      action: 'reminder_sent',
      actorId: user.sub,
      metadata: { assignmentCount: targets.length, notifiedUsers: notified },
    });
    return {
      assignmentCount: targets.length,
      notifiedUsers: notified,
      assignmentIds: targets.map((t) => t.id),
    };
  }

  async addRecipients(id: string, dto: AddRecipientsDto, user: RequestUser) {
    const request = await this.requireRequest(id, user);
    this.assertOwner(request, user);
    if (!['open', 'in_progress', 'under_review'].includes(request.status)) {
      throw new ConflictException(
        `Recipients can only be added while the request is open (current: ${request.status})`,
      );
    }
    const related = await this.requestItems.find({ where: { requestId: id } });
    const relatedItemIds = related
      .map((r) => r.itemId)
      .filter((x): x is string => Boolean(x));
    const descriptors = await this.resolveTargets({
      tenantId: request.tenantId,
      entries: normalizeAudience(dto),
      scope: request.responseScope,
      relatedItemIds,
    });
    const existing = new Set(
      (await this.targets.find({ where: { requestId: id } })).map(
        (t) => t.scopeKey,
      ),
    );
    const created: InformationRequestTarget[] = [];
    for (const d of descriptors) {
      if (existing.has(d.scopeKey)) continue;
      created.push(
        await this.targets.save(
          this.targets.create({
            tenantId: request.tenantId,
            requestId: id,
            targetKind: d.targetKind,
            respondentUserId: d.respondentUserId,
            supplierId: d.supplierId,
            orgUnitId: d.orgUnitId,
            itemId: d.itemId,
            scopeKey: d.scopeKey,
            snapshot: d.snapshot,
            status: 'pending',
            dueDate: request.dueDate,
          }),
        ),
      );
    }
    await this.access.logActivity({
      tenantId: request.tenantId,
      entityType: 'information_request',
      entityId: id,
      action: 'recipients_added',
      actorId: user.sub,
      metadata: { added: created.length },
    });
    if (created.length) {
      await this.notifyRespondentUsers(
        request,
        created,
        'information_survey.assigned',
        'New information request assigned',
        `${request.requestCode}: ${request.title}`,
      );
      await this.recomputeStatus(request);
    }
    return { added: created.length, assignmentIds: created.map((t) => t.id) };
  }

  async duplicate(id: string, user: RequestUser) {
    const source = await this.requireRequest(id, user);
    const role = this.access.requestRole(source, user);
    if (role === 'none')
      throw new ForbiddenException(
        'Only the owner or a reviewer can duplicate this request',
      );
    const related = await this.requestItems.find({ where: { requestId: id } });
    const copy = await this.requests.save(
      this.requests.create({
        tenantId: source.tenantId,
        requestCode: await this.generateCode(source.tenantId),
        title: `${source.title} (copy)`,
        requestType: source.requestType,
        templateId: source.templateId,
        templateVersionId: source.templateVersionId,
        description: source.description,
        purpose: source.purpose,
        priority: source.priority,
        ownerId: user.sub,
        status: 'draft',
        responseScope: source.responseScope,
        startDate: source.startDate,
        dueDate: null,
        audience: source.audience ? structuredClone(source.audience) : null,
        reviewerIds: [...(source.reviewerIds ?? [])],
        reminderConfig: source.reminderConfig
          ? structuredClone(source.reminderConfig)
          : null,
        semanticMapping: source.semanticMapping
          ? { ...source.semanticMapping }
          : null,
        supportingAttachments: source.supportingAttachments
          ? structuredClone(source.supportingAttachments)
          : null,
        createdBy: user.sub,
        updatedBy: user.sub,
      }),
    );
    for (const r of related) {
      await this.requestItems.save(
        this.requestItems.create({
          tenantId: source.tenantId,
          requestId: copy.id,
          itemId: r.itemId,
          supplierId: r.supplierId,
          snapshot: structuredClone(r.snapshot),
        }),
      );
    }
    await this.access.logActivity({
      tenantId: source.tenantId,
      entityType: 'information_request',
      entityId: copy.id,
      action: 'duplicated',
      actorId: user.sub,
      metadata: { sourceRequestId: id },
    });
    return this.getDetail(copy.id, user);
  }

  async listAssignments(
    id: string,
    query: ListAssignmentsQueryDto,
    user: RequestUser,
  ) {
    const request = await this.requireRequest(id, user);
    const role = this.access.requestRole(request, user);
    if (role === 'none')
      throw new ForbiddenException(
        'Only the owner or a reviewer can view assignments',
      );
    const { skip, take, page, limit } = paginationSkipTake(query);
    const qb = this.targets
      .createQueryBuilder('t')
      .where('t.request_id = :requestId', { requestId: id })
      .orderBy('t.createdAt', 'ASC');
    if (query.status)
      qb.andWhere('t.status = :status', { status: query.status });
    const [data, total] = await qb.skip(skip).take(take).getManyAndCount();
    return toPaginatedResult(
      data.map((t) => ({ ...t, isOverdue: this.isOverdue(t) })),
      total,
      page,
      limit,
    );
  }

  isOverdue(t: InformationRequestTarget): boolean {
    return Boolean(
      t.dueDate &&
      t.dueDate.getTime() < Date.now() &&
      ['pending', 'draft', 'revision_required'].includes(t.status),
    );
  }

  async listRequestAttachments(id: string, user: RequestUser) {
    const request = await this.requireRequest(id, user);
    if (this.access.requestRole(request, user) === 'none') {
      throw new ForbiddenException(
        'Only the owner or a reviewer can view request attachments',
      );
    }
    const targets = await this.targets.find({ where: { requestId: id } });
    const responseIds = targets
      .map((t) => t.responseId)
      .filter((x): x is string => Boolean(x));
    if (!responseIds.length) return [];
    const rows = await this.attachmentsRepo.find({
      where: { responseId: In(responseIds) },
      order: { createdAt: 'DESC' },
    });
    const targetByResponse = new Map(
      targets
        .filter((t) => t.responseId)
        .map((t) => [t.responseId as string, t]),
    );
    return rows.map((a) => {
      const dto = { ...a };
      delete (dto as Partial<InformationResponseAttachment>).storageKey;
      const target = targetByResponse.get(a.responseId);
      return {
        ...dto,
        respondentLabel:
          typeof target?.snapshot?.label === 'string'
            ? target.snapshot.label
            : '',
        requestCode: request.requestCode,
      };
    });
  }

  async activityForRequest(id: string, user: RequestUser) {
    const request = await this.requireRequest(id, user);
    const role = this.access.requestRole(request, user);
    if (role === 'none')
      throw new ForbiddenException(
        'Only the owner or a reviewer can view activity history',
      );
    const rows = await this.activityLog
      .createQueryBuilder('a')
      .where('a.tenant_id = :tenantId', { tenantId: request.tenantId })
      .andWhere('(a.entity_id = :id OR a.entity_type = :respType)', {
        id,
        respType: 'information_response',
      })
      .orderBy('a.createdAt', 'DESC')
      .limit(500)
      .getMany();
    return rows.filter(
      (r) => r.entityId === id || r.metadata?.requestId === id,
    );
  }
}
