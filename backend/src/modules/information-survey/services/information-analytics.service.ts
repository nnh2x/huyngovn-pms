import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { EmployeeOrgMembership } from '../../../database/entities/employee-org-membership.entity';
import { ItemCategory } from '../../../database/entities/item-category.entity';
import { ItemMaster } from '../../../database/entities/item-master.entity';
import { InformationRequest } from '../../../database/entities/information-request.entity';
import { InformationRequestItem } from '../../../database/entities/information-request-item.entity';
import { InformationRequestTarget } from '../../../database/entities/information-request-target.entity';
import { InformationResponse } from '../../../database/entities/information-response.entity';
import { InformationResponseAttachment } from '../../../database/entities/information-response-attachment.entity';
import { InformationResponseVersion } from '../../../database/entities/information-response-version.entity';
import { InformationTemplate } from '../../../database/entities/information-template.entity';
import { User } from '../../../database/entities/user.entity';
import type { RequestUser } from '../../auth/jwt.strategy';
import { assertTenantAccess } from '../../tenants/tenant-access';
import { flattenFields, semanticValue } from '../dynamic-form.engine';
import type { AnalyticsQueryDto } from '../dto/information-survey.dto';
import type { InformationFormSchema } from '../information-survey.types';
import { InformationAccessService } from './information-access.service';
import { InformationAttachmentsService } from './information-attachments.service';
import { InformationRequestsService } from './information-requests.service';

export function snapshotLabel(
  snapshot: Record<string, unknown> | null | undefined,
  fallback: string,
): string {
  return typeof snapshot?.label === 'string' ? snapshot.label : fallback;
}

export function formatAnswerValue(value: unknown): string {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) {
    return value
      .map((v) => formatAnswerValue(v))
      .filter(Boolean)
      .join(', ');
  }
  if (typeof value === 'object') {
    const o = value as Record<string, unknown>;
    if (typeof o.label === 'string') return o.label;
    if (typeof o.id === 'string' && Object.keys(o).length <= 3)
      return typeof o.label === 'string' ? o.label : o.id;
    if ('from' in o || 'to' in o)
      return `${typeof o.from === 'string' ? o.from : ''} ~ ${typeof o.to === 'string' ? o.to : ''}`;
    if (typeof o.originalName === 'string') return o.originalName;
    const parts = Object.values(o)
      .map((v) => formatAnswerValue(v))
      .filter(Boolean);
    return parts.length ? parts.join(' | ') : JSON.stringify(o);
  }
  return typeof value === 'string' ? value : '';
}

function selectorId(value: unknown): string | null {
  if (typeof value === 'string') return value;
  if (
    value &&
    typeof value === 'object' &&
    typeof (value as { id?: unknown }).id === 'string'
  ) {
    return (value as { id: string }).id;
  }
  return null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (
    typeof value === 'string' &&
    value.trim() !== '' &&
    Number.isFinite(Number(value))
  )
    return Number(value);
  return null;
}

@Injectable()
export class InformationAnalyticsService {
  constructor(
    @InjectRepository(InformationRequest)
    private readonly requests: Repository<InformationRequest>,
    @InjectRepository(InformationRequestTarget)
    private readonly targets: Repository<InformationRequestTarget>,
    @InjectRepository(InformationResponse)
    private readonly responses: Repository<InformationResponse>,
    @InjectRepository(InformationResponseVersion)
    private readonly responseVersions: Repository<InformationResponseVersion>,
    @InjectRepository(InformationResponseAttachment)
    private readonly attachments: Repository<InformationResponseAttachment>,
    @InjectRepository(InformationRequestItem)
    private readonly requestItems: Repository<InformationRequestItem>,
    @InjectRepository(InformationTemplate)
    private readonly templates: Repository<InformationTemplate>,
    @InjectRepository(ItemMaster)
    private readonly items: Repository<ItemMaster>,
    @InjectRepository(ItemCategory)
    private readonly categories: Repository<ItemCategory>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(EmployeeOrgMembership)
    private readonly memberships: Repository<EmployeeOrgMembership>,
    private readonly access: InformationAccessService,
    private readonly requestsService: InformationRequestsService,
    private readonly attachmentsService: InformationAttachmentsService,
  ) {}

  /** Requests visible to this user under business-level access rules. */
  async scopedRequests(user: RequestUser): Promise<InformationRequest[]> {
    if (user.role === 'supplier') {
      // Cross-tenant supplier party: scope by assignment, not JWT tenant.
      const supplierId = await this.access.supplierProfileIdForUser(user);
      if (!supplierId) return [];
      const mine = await this.targets.find({ where: { supplierId } });
      const ids = [...new Set(mine.map((t) => t.requestId))];
      return ids.length ? this.requests.find({ where: { id: In(ids) } }) : [];
    }
    const tenantId = this.access.tenantId(user);
    const all = await this.requests.find({ where: { tenantId } });
    if (this.access.isPlatform(user)) return all;
    const orgIds = (
      await this.memberships.find({
        where: { tenantId, userId: user.sub },
        select: { orgUnitId: true },
      })
    ).map((m) => m.orgUnitId);
    const myTargets = await this.targets.find({ where: { tenantId } });
    const respondentRequestIds = new Set(
      myTargets
        .filter(
          (t) =>
            t.respondentUserId === user.sub ||
            (!t.respondentUserId &&
              t.orgUnitId !== null &&
              orgIds.includes(t.orgUnitId)),
        )
        .map((t) => t.requestId),
    );
    return all.filter(
      (r) =>
        r.ownerId === user.sub ||
        (r.reviewerIds ?? []).includes(user.sub) ||
        respondentRequestIds.has(r.id),
    );
  }

  async overview(user: RequestUser, query: AnalyticsQueryDto) {
    const tenantId = this.access.tenantId(user);
    let scoped = await this.scopedRequests(user);
    const from = query.from ? new Date(query.from) : null;
    const to = query.to ? new Date(query.to) : null;
    scoped = scoped.filter((r) => {
      if (query.requestType && r.requestType !== query.requestType)
        return false;
      if (query.status && r.status !== query.status) return false;
      if (from && r.createdAt < from) return false;
      if (to && r.createdAt > to) return false;
      return true;
    });
    const requestIds = scoped.map((r) => r.id);
    let targets = requestIds.length
      ? await this.targets.find({ where: { requestId: In(requestIds) } })
      : [];
    if (query.departmentId)
      targets = targets.filter((t) => t.orgUnitId === query.departmentId);
    if (query.supplierId)
      targets = targets.filter((t) => t.supplierId === query.supplierId);
    if (query.itemId) {
      const withItem = new Set(
        (
          await this.requestItems.find({
            where: { tenantId, itemId: query.itemId },
          })
        ).map((r) => r.requestId),
      );
      targets = targets.filter(
        (t) => t.itemId === query.itemId || withItem.has(t.requestId),
      );
      scoped = scoped.filter(
        (r) => withItem.has(r.id) || targets.some((t) => t.requestId === r.id),
      );
    }
    const targetIds = targets.map((t) => t.id);
    const responses = targetIds.length
      ? await this.responses.find({ where: { assignmentId: In(targetIds) } })
      : [];
    const submittedResponses = responses.filter((r) => r.submittedAt);
    const byMap = <K>(keyFn: (t: InformationRequestTarget) => K | null) => {
      const map = new Map<
        string,
        { key: string; assignments: number; submitted: number }
      >();
      for (const t of targets) {
        const k = keyFn(t);
        if (!k) continue;
        const cur = map.get(String(k)) ?? {
          key: String(k),
          assignments: 0,
          submitted: 0,
        };
        cur.assignments += 1;
        if (['submitted', 'accepted', 'rejected'].includes(t.status))
          cur.submitted += 1;
        map.set(String(k), cur);
      }
      return [...map.values()].sort((a, b) => b.assignments - a.assignments);
    };
    const targetById = new Map(targets.map((t) => [t.id, t]));
    const completionHours = submittedResponses
      .map((r) => {
        const t = r.assignmentId ? targetById.get(r.assignmentId) : undefined;
        return t && r.submittedAt
          ? (r.submittedAt.getTime() - t.createdAt.getTime()) / 3_600_000
          : null;
      })
      .filter((x): x is number => x !== null && x >= 0);
    const pending = targets.filter((t) =>
      ['pending', 'draft', 'revision_required'].includes(t.status),
    ).length;
    const submittedCount = targets.filter((t) =>
      ['submitted', 'accepted', 'rejected'].includes(t.status),
    ).length;
    const byTypeAgg = new Map<
      string,
      {
        type: string;
        requests: number;
        surveys: number;
        assignments: number;
        submitted: number;
      }
    >();
    for (const r of scoped) {
      const cur = byTypeAgg.get(r.requestType) ?? {
        type: r.requestType,
        requests: 0,
        surveys: 0,
        assignments: 0,
        submitted: 0,
      };
      cur.requests += 1;
      if (r.requestType !== 'information_request') cur.surveys += 1;
      byTypeAgg.set(r.requestType, cur);
    }
    for (const t of targets) {
      const req = scoped.find((r) => r.id === t.requestId);
      if (!req) continue;
      const cur = byTypeAgg.get(req.requestType);
      if (!cur) continue;
      cur.assignments += 1;
      if (['submitted', 'accepted', 'rejected'].includes(t.status))
        cur.submitted += 1;
    }
    return {
      totalTemplates: await this.templates.count({ where: { tenantId } }),
      activeRequests: scoped.filter(
        (r) =>
          ['open', 'in_progress', 'under_review'].includes(r.status) &&
          r.requestType === 'information_request',
      ).length,
      activeSurveys: scoped.filter(
        (r) =>
          ['open', 'in_progress', 'under_review'].includes(r.status) &&
          r.requestType !== 'information_request',
      ).length,
      totalAssignments: targets.length,
      pendingResponses: pending,
      submittedResponses: submittedCount,
      overdueResponses: targets.filter((t) => this.requestsService.isOverdue(t))
        .length,
      completedRequests: scoped.filter((r) => r.status === 'completed').length,
      responseRate: targets.length
        ? Math.round((submittedCount / targets.length) * 100)
        : 0,
      averageCompletionTimeHours: completionHours.length
        ? Math.round(
            (completionHours.reduce((a, b) => a + b, 0) /
              completionHours.length) *
              100,
          ) / 100
        : null,
      requestsByType: [...byTypeAgg.values()],
      responsesByDepartment: byMap((t) =>
        typeof t.snapshot?.label === 'string'
          ? `${t.orgUnitId ?? ''}:${t.snapshot.label}`
          : t.orgUnitId,
      ),
      responsesBySupplier: byMap((t) =>
        typeof t.snapshot?.label === 'string' && t.supplierId
          ? `${t.supplierId}:${t.snapshot.label}`
          : t.supplierId,
      ),
    };
  }

  private async loadManageableRequest(requestId: string, user: RequestUser) {
    const request = await this.requests.findOne({ where: { id: requestId } });
    if (!request) throw new NotFoundException('Information request not found');
    assertTenantAccess(request.tenantId, user);
    if (this.access.requestRole(request, user) === 'none') {
      throw new ForbiddenException(
        'Only the owner or a reviewer can access analytics for this request',
      );
    }
    return request;
  }

  private async submittedAnswers(request: InformationRequest) {
    const targets = await this.targets.find({
      where: { requestId: request.id },
      order: { createdAt: 'ASC' },
    });
    const responseIds = targets
      .map((t) => t.responseId)
      .filter(Boolean) as string[];
    const responses = responseIds.length
      ? await this.responses.find({ where: { id: In(responseIds) } })
      : [];
    const versions = responses.length
      ? await this.responseVersions.find({
          where: { responseId: In(responses.map((r) => r.id)) },
        })
      : [];
    const versionByResponse = new Map<string, InformationResponseVersion>();
    for (const v of versions) {
      const cur = versionByResponse.get(v.responseId);
      if (!cur || v.versionNumber > cur.versionNumber)
        versionByResponse.set(v.responseId, v);
    }
    const responseByAssignment = new Map(
      responses.map((r) => [r.assignmentId, r]),
    );
    const userIds = [
      ...new Set(
        targets.map((t) => t.respondentUserId).filter(Boolean) as string[],
      ),
    ];
    const userRows = userIds.length
      ? await this.users.find({ where: { id: In(userIds) } })
      : [];
    const emailById = new Map(userRows.map((u) => [u.id, u.email]));
    return targets.map((t) => {
      const response = responseByAssignment.get(t.id) ?? null;
      const version = response
        ? (versionByResponse.get(response.id) ?? null)
        : null;
      return {
        target: t,
        response,
        version,
        answers: version?.answers ?? response?.answers ?? {},
        label: t.respondentUserId
          ? (emailById.get(t.respondentUserId) ??
            snapshotLabel(t.snapshot, t.scopeKey))
          : snapshotLabel(t.snapshot, t.scopeKey),
      };
    });
  }

  async comparison(
    requestId: string,
    user: RequestUser,
    supplierIds?: string[],
  ) {
    const request = await this.loadManageableRequest(requestId, user);
    const schema = await this.attachmentsService.schemaForRequest(request);
    const entries = await this.submittedAnswers(request);
    const filtered = supplierIds?.length
      ? entries.filter(
          (e) =>
            e.target.supplierId && supplierIds.includes(e.target.supplierId),
        )
      : entries;
    const attachmentRows = filtered.length
      ? await this.attachments.find({
          where: {
            tenantId: request.tenantId,
            responseId: In(
              filtered.map((e) => e.response?.id).filter(Boolean) as string[],
            ),
          },
        })
      : [];
    const fields = flattenFields(schema)
      .filter(
        ({ field }) =>
          !['section_header', 'instruction_text'].includes(field.type),
      )
      .map(({ section, field }) => ({
        sectionKey: section.key,
        sectionTitle: section.title,
        fieldKey: field.key,
        label: field.label,
        type: field.type,
        required: Boolean(field.required),
      }));
    return {
      request: {
        id: request.id,
        requestCode: request.requestCode,
        title: request.title,
        requestType: request.requestType,
      },
      fields,
      columns: filtered.map((e) => {
        const atts = attachmentRows.filter(
          (a) => a.responseId === e.response?.id,
        );
        return {
          assignmentId: e.target.id,
          responseId: e.response?.id ?? null,
          targetKind: e.target.targetKind,
          supplierId: e.target.supplierId,
          respondentUserId: e.target.respondentUserId,
          orgUnitId: e.target.orgUnitId,
          itemId: e.target.itemId,
          label: e.label,
          status: e.target.status,
          versionNumber: e.response?.currentVersionNumber ?? 0,
          attachmentCount: atts.length,
          attachmentsByField: atts.reduce<Record<string, number>>((acc, a) => {
            if (a.fieldKey) acc[a.fieldKey] = (acc[a.fieldKey] ?? 0) + 1;
            return acc;
          }, {}),
          autoScores: e.response?.autoScores ?? null,
          manualScores: e.response?.manualScores ?? null,
          totalScore: e.response?.totalScore ?? null,
        };
      }),
      rows: fields.map(({ sectionKey, fieldKey, type }) => {
        const section = schema.sections.find((s) => s.key === sectionKey);
        return {
          sectionKey,
          fieldKey,
          type,
          cells: filtered.map((e) => {
            let value: unknown;
            if (section?.repeatable) {
              const rows = Array.isArray(e.answers[sectionKey])
                ? (e.answers[sectionKey] as Array<Record<string, unknown>>)
                : [];
              value = rows.map((r) => r[fieldKey]);
            } else {
              value = e.answers[fieldKey];
            }
            return formatAnswerValue(value);
          }),
        };
      }),
    };
  }

  async demandConsolidation(
    requestId: string,
    user: RequestUser,
    groupBy = 'item',
  ) {
    const request = await this.loadManageableRequest(requestId, user);
    const schema: InformationFormSchema =
      await this.attachmentsService.schemaForRequest(request);
    const mapping = request.semanticMapping ?? schema.semanticMapping ?? {};
    const warnings: string[] = [];
    for (const role of [
      'itemId',
      'itemName',
      'quantity',
      'expectedDate',
      'estimatedUnitPrice',
    ] as const) {
      const has =
        Object.values(mapping).includes(role) ||
        flattenFields(schema).some(({ field }) => field.semanticRole === role);
      if (!has)
        warnings.push(
          `No semantic mapping for "${role}" — related consolidation fields will be empty`,
        );
    }
    const entries = (await this.submittedAnswers(request)).filter(
      (e) => e.response && e.version,
    );
    type DemandLine = {
      responseId: string;
      assignmentId: string;
      department: string;
      itemId: string | null;
      itemName: string | null;
      category: string | null;
      quantity: number | null;
      uom: string | null;
      currency: string | null;
      expectedDate: string | null;
      estimatedUnitPrice: number | null;
      priority: string | null;
      costCenterId: string | null;
      needsMapping: boolean;
    };
    const lines: DemandLine[] = [];
    const itemIds = new Set<string>();
    for (const e of entries) {
      const answers = e.answers;
      const flat = flattenFields(schema);
      const repeatableKey = flat.find(
        ({ field }) =>
          Object.entries(mapping).includes([
            field.key,
            mapping[field.key] ?? field.semanticRole,
          ]) || field.semanticRole === 'quantity',
      )?.section;
      const extract = (
        role: string,
        answersCtx: Record<string, unknown>,
      ): unknown => {
        void mapping;
        const v = semanticValue(schema, answersCtx, role);
        return v;
      };
      const buildLine = (
        ctx: Record<string, unknown>,
        idx?: number,
      ): DemandLine => {
        const pick = (role: string): unknown => {
          const v = extract(role, ctx);
          if (Array.isArray(v)) return idx === undefined ? v[0] : v[idx];
          return v;
        };
        const itemIdRaw = pick('itemId');
        const itemRef = pick('itemRef');
        const itemId =
          selectorId(Array.isArray(itemIdRaw) ? itemIdRaw[0] : itemIdRaw) ??
          selectorId(itemRef);
        if (itemId) itemIds.add(itemId);
        const itemNameRaw = pick('itemName');
        const itemName =
          typeof itemNameRaw === 'string'
            ? itemNameRaw
            : formatAnswerValue(itemRef) || null;
        return {
          responseId: e.response!.id,
          assignmentId: e.target.id,
          department: snapshotLabel(
            e.target.snapshot,
            e.target.orgUnitId ?? 'Unspecified',
          ),
          itemId,
          itemName: itemId ? itemName : itemName,
          category:
            typeof pick('itemCategory') === 'string'
              ? String(pick('itemCategory'))
              : null,
          quantity: asNumber(pick('quantity')),
          uom:
            typeof pick('uom') === 'string'
              ? String(pick('uom'))
              : formatAnswerValue(pick('uom')) || null,
          currency:
            typeof pick('currency') === 'string'
              ? String(pick('currency')).toUpperCase()
              : null,
          expectedDate: pick('expectedDate')
            ? String(pick('expectedDate'))
            : null,
          estimatedUnitPrice: asNumber(pick('estimatedUnitPrice')),
          priority: pick('priority') ? String(pick('priority')) : null,
          costCenterId: selectorId(pick('costCenterId')),
          needsMapping: !itemId,
        };
      };
      // Repeatable-section demand fields produce one line per row.
      const repeatedSection = flat.find(
        ({ section, field }) =>
          section.repeatable &&
          (mapping[field.key] === 'quantity' ||
            field.semanticRole === 'quantity'),
      );
      void repeatableKey;
      if (repeatedSection) {
        const rows = Array.isArray(answers[repeatedSection.section.key])
          ? (answers[repeatedSection.section.key] as Array<
              Record<string, unknown>
            >)
          : [];
        rows.forEach((_r, i) => lines.push(buildLine(answers, i)));
      } else {
        lines.push(buildLine(answers));
      }
    }
    const itemMap = new Map<string, ItemMaster>();
    if (itemIds.size) {
      for (const i of await this.items.find({
        where: { id: In([...itemIds]) },
      }))
        itemMap.set(i.id, i);
    }
    const categoryIds = [
      ...new Set(
        [...itemMap.values()]
          .map((i) => i.categoryId)
          .filter(Boolean) as string[],
      ),
    ];
    const categoryMap = new Map<string, string>();
    if (categoryIds.length) {
      for (const c of await this.categories.find({
        where: { id: In(categoryIds) },
      }))
        categoryMap.set(c.id, c.name);
    }
    for (const line of lines) {
      const master = line.itemId ? itemMap.get(line.itemId) : undefined;
      if (master) {
        line.itemName = line.itemName ?? master.name;
        line.category =
          line.category ??
          (master.categoryId
            ? (categoryMap.get(master.categoryId) ?? null)
            : null);
        line.needsMapping = false;
        if (!line.uom) line.uom = master.defaultUomCode;
      }
    }
    const groupKeyOf = (l: DemandLine): string => {
      let base: string;
      switch (groupBy) {
        case 'category':
          base = `category:${l.category ?? (l.needsMapping ? 'Unmapped' : 'Unspecified')}`;
          break;
        case 'department':
          base = `dept:${l.department}`;
          break;
        case 'team':
          base = `dept:${l.department}`;
          break;
        case 'costCenter':
          base = `cc:${l.costCenterId ?? 'unspecified'}`;
          break;
        case 'period':
          base = `period:${l.expectedDate ? l.expectedDate.slice(0, 7) : 'unspecified'}`;
          break;
        case 'priority':
          base = `priority:${l.priority ?? 'normal'}`;
          break;
        default:
          base = l.itemId
            ? `item:${l.itemId}`
            : `name:${(l.itemName ?? 'unspecified').trim().toLowerCase()}`;
      }
      // Never add quantities across currencies or UOMs inside one total.
      return `${base}|${l.currency ?? ''}|${l.uom ?? ''}`;
    };
    const groups = new Map<
      string,
      {
        key: string;
        groupBy: string;
        label: string;
        itemId: string | null;
        itemName: string | null;
        category: string | null;
        department: string | null;
        currency: string | null;
        uom: string | null;
        quantity: number | null;
        quantityMixedUnits: boolean;
        estimatedTotalAmount: number | null;
        expectedFrom: string | null;
        expectedTo: string | null;
        priorities: string[];
        needsMapping: boolean;
        lineCount: number;
        responseIds: string[];
        lines: DemandLine[];
      }
    >();
    for (const line of lines) {
      const key = groupKeyOf(line);
      const cur = groups.get(key) ?? {
        key,
        groupBy,
        label: line.itemName ?? line.category ?? line.department,
        itemId: line.itemId,
        itemName: line.itemName,
        category: line.category,
        department:
          groupBy === 'department' || groupBy === 'team'
            ? line.department
            : null,
        currency: line.currency,
        uom: line.uom,
        quantity: 0,
        quantityMixedUnits: false,
        estimatedTotalAmount: 0,
        expectedFrom: line.expectedDate,
        expectedTo: line.expectedDate,
        priorities: [],
        needsMapping: line.needsMapping,
        lineCount: 0,
        responseIds: [],
        lines: [],
      };
      cur.lineCount += 1;
      cur.lines.push(line);
      if (!cur.responseIds.includes(line.responseId))
        cur.responseIds.push(line.responseId);
      if (line.quantity !== null)
        cur.quantity = (cur.quantity ?? 0) + line.quantity;
      if (line.quantity !== null && line.estimatedUnitPrice !== null) {
        cur.estimatedTotalAmount =
          (cur.estimatedTotalAmount ?? 0) +
          line.quantity * line.estimatedUnitPrice;
      }
      if (line.expectedDate) {
        cur.expectedFrom =
          cur.expectedFrom === null || line.expectedDate < cur.expectedFrom
            ? line.expectedDate
            : cur.expectedFrom;
        cur.expectedTo =
          cur.expectedTo === null || line.expectedDate > cur.expectedTo
            ? line.expectedDate
            : cur.expectedTo;
      }
      if (line.priority && !cur.priorities.includes(line.priority))
        cur.priorities.push(line.priority);
      groups.set(key, cur);
    }
    const rows = [...groups.values()].map((g) => ({
      ...g,
      quantity:
        g.lineCount && g.lines.every((l) => l.quantity === null)
          ? null
          : g.quantity,
      estimatedTotalAmount: g.lines.some(
        (l) => l.quantity !== null && l.estimatedUnitPrice !== null,
      )
        ? Math.round((g.estimatedTotalAmount ?? 0) * 100) / 100
        : null,
    }));
    return {
      request: {
        id: request.id,
        requestCode: request.requestCode,
        title: request.title,
      },
      groupBy,
      semanticMappingUsed: mapping,
      warnings,
      totalLines: lines.length,
      unmappedLines: lines.filter((l) => l.needsMapping).length,
      rows,
      lines,
    };
  }
}
