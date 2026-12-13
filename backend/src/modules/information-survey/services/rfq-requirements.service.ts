import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { EntityManager, In, IsNull, Not, Repository } from 'typeorm';
import { InformationResponse } from '../../../database/entities/information-response.entity';
import { InformationResponseAnswer } from '../../../database/entities/information-response-answer.entity';
import { InformationResponseAttachment } from '../../../database/entities/information-response-attachment.entity';
import { InformationResponseVersion } from '../../../database/entities/information-response-version.entity';
import { InformationTemplate } from '../../../database/entities/information-template.entity';
import { InformationTemplateVersion } from '../../../database/entities/information-template-version.entity';
import { ItemMaster } from '../../../database/entities/item-master.entity';
import { PurchaseRequisition } from '../../../database/entities/purchase-requisition.entity';
import { PurchaseRequisitionLine } from '../../../database/entities/purchase-requisition-line.entity';
import { PurchaseRequisitionLineRequirement } from '../../../database/entities/purchase-requisition-line-requirement.entity';
import { QuotationLineRequirementResponse } from '../../../database/entities/quotation-line-requirement-response.entity';
import { RfqLineRequirement } from '../../../database/entities/rfq-line-requirement.entity';
import { RfqLineRequirementSource } from '../../../database/entities/rfq-line-requirement-source.entity';
import { SourcingEvent } from '../../../database/entities/sourcing-event.entity';
import { SourcingEventLine } from '../../../database/entities/sourcing-event-line.entity';
import { SupplierProfile } from '../../../database/entities/supplier-profile.entity';
import { SupplierQuotation } from '../../../database/entities/supplier-quotation.entity';
import { SupplierQuotationLine } from '../../../database/entities/supplier-quotation-line.entity';
import type { RequestUser } from '../../auth/jwt.strategy';
import { assertTenantAccess } from '../../tenants/tenant-access';
import {
  cleanAnswers,
  computeAutoScores,
  computeProgress,
  flattenFields,
  validateAnswers,
} from '../dynamic-form.engine';
import type {
  ApplyPrLineRequirementsDto,
  CopyPrLineRequirementsDto,
  DocumentReviewDto,
  SaveQuotationRequirementDraftDto,
  UpsertPrLineRequirementDto,
} from '../dto/information-survey.dto';
import type { InformationFormSchema } from '../information-survey.types';
import { InformationAccessService } from './information-access.service';
import { InformationAttachmentsService } from './information-attachments.service';

type FieldOverrides = Record<string, { required?: boolean }>;

const FILE_EXTENSIONS = [
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'csv',
  'txt',
  'png',
  'jpg',
  'jpeg',
  'zip',
];
const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'gif', 'webp'];
const HARD_MAX_BYTES = 25 * 1024 * 1024;

/**
 * PR Item-Level RFQ Requirements: buyer config per PR line, immutable
 * snapshot inheritance onto RFQ lines at RFQ creation, supplier responses
 * reusing the shared dynamic-form response tables + S3 attachments, and
 * submission gating. No pricing/budget behaviour is touched.
 */
@Injectable()
export class RfqRequirementsService {
  constructor(
    @InjectRepository(PurchaseRequisitionLineRequirement)
    private readonly prReqs: Repository<PurchaseRequisitionLineRequirement>,
    @InjectRepository(RfqLineRequirement)
    private readonly rfqReqs: Repository<RfqLineRequirement>,
    @InjectRepository(RfqLineRequirementSource)
    private readonly sources: Repository<RfqLineRequirementSource>,
    @InjectRepository(QuotationLineRequirementResponse)
    private readonly links: Repository<QuotationLineRequirementResponse>,
    @InjectRepository(InformationTemplate)
    private readonly templates: Repository<InformationTemplate>,
    @InjectRepository(InformationTemplateVersion)
    private readonly versions: Repository<InformationTemplateVersion>,
    @InjectRepository(InformationResponse)
    private readonly responses: Repository<InformationResponse>,
    @InjectRepository(InformationResponseVersion)
    private readonly responseVersions: Repository<InformationResponseVersion>,
    @InjectRepository(InformationResponseAnswer)
    private readonly answersRepo: Repository<InformationResponseAnswer>,
    @InjectRepository(InformationResponseAttachment)
    private readonly attachments: Repository<InformationResponseAttachment>,
    @InjectRepository(PurchaseRequisition)
    private readonly prs: Repository<PurchaseRequisition>,
    @InjectRepository(PurchaseRequisitionLine)
    private readonly prLines: Repository<PurchaseRequisitionLine>,
    @InjectRepository(SourcingEvent)
    private readonly events: Repository<SourcingEvent>,
    @InjectRepository(SourcingEventLine)
    private readonly eventLines: Repository<SourcingEventLine>,
    @InjectRepository(SupplierQuotation)
    private readonly quotations: Repository<SupplierQuotation>,
    @InjectRepository(SupplierQuotationLine)
    private readonly quotationLines: Repository<SupplierQuotationLine>,
    @InjectRepository(ItemMaster)
    private readonly items: Repository<ItemMaster>,
    @InjectRepository(SupplierProfile)
    private readonly suppliers: Repository<SupplierProfile>,
    private readonly access: InformationAccessService,
    private readonly attachmentsService: InformationAttachmentsService,
  ) {}

  // ---------- shared helpers ----------

  private effectiveSchema(req: RfqLineRequirement): InformationFormSchema {
    const schema = structuredClone(
      req.schemaSnapshot,
    ) as unknown as InformationFormSchema;
    const overrides = req.fieldOverrides ?? {};
    for (const { field } of flattenFields(schema)) {
      const override = overrides[field.key];
      if (override && typeof override.required === 'boolean') {
        field.required = override.required;
      }
    }
    return schema;
  }

  private validateOverrides(
    schema: InformationFormSchema,
    overrides?: FieldOverrides | null,
  ): FieldOverrides | null {
    if (!overrides) return null;
    const known = new Set(flattenFields(schema).map(({ field }) => field.key));
    const unknown = Object.keys(overrides).filter((k) => !known.has(k));
    if (unknown.length) {
      throw new BadRequestException(
        `Field override(s) not in template: ${unknown.join(', ')}`,
      );
    }
    const normalized: FieldOverrides = {};
    for (const [key, value] of Object.entries(overrides)) {
      if (typeof value?.required !== 'boolean') {
        throw new BadRequestException(
          `Field override for "${key}" must set required to true or false`,
        );
      }
      normalized[key] = { required: value.required };
    }
    return normalized;
  }

  private async loadPublishableVersion(
    templateVersionId: string,
    user: RequestUser,
  ): Promise<{
    template: InformationTemplate;
    version: InformationTemplateVersion;
  }> {
    const version = await this.versions.findOne({
      where: { id: templateVersionId },
    });
    if (!version) throw new NotFoundException('Template version not found');
    assertTenantAccess(version.tenantId, user);
    const template = await this.templates.findOne({
      where: { id: version.templateId },
    });
    if (!template) throw new NotFoundException('Template not found');
    if (template.templateType !== 'rfq_pr_item_requirement') {
      throw new BadRequestException(
        'Only published RFQ_PR_ITEM_REQUIREMENT templates can be configured on a PR line',
      );
    }
    if (template.status === 'archived') {
      throw new ConflictException(
        'Archived templates cannot be used for new configuration',
      );
    }
    if (version.status !== 'published') {
      throw new ConflictException(
        'Only published template versions can be configured',
      );
    }
    return { template, version };
  }

  private async requirePrLine(prLineId: string, user: RequestUser) {
    const line = await this.prLines.findOne({ where: { id: prLineId } });
    if (!line)
      throw new NotFoundException('Purchase requisition line not found');
    assertTenantAccess(line.tenantId, user);
    const pr = await this.prs.findOne({
      where: { id: line.purchaseRequisitionId },
    });
    if (!pr) throw new NotFoundException('Purchase requisition not found');
    return { line, pr };
  }

  private assertPrEditable(pr: PurchaseRequisition): void {
    if (pr.status !== 'draft') {
      throw new ConflictException(
        `RFQ requirements can only be configured while the PR is a draft (current status: ${pr.status})`,
      );
    }
  }

  // ---------- PR line configuration ----------

  async listForPrLine(prLineId: string, user: RequestUser) {
    await this.requirePrLine(prLineId, user);
    return this.prReqs.find({
      where: { purchaseRequisitionLineId: prLineId },
      order: { displayOrder: 'ASC', createdAt: 'ASC' },
    });
  }

  async listForPr(prId: string, user: RequestUser) {
    const pr = await this.prs.findOne({ where: { id: prId } });
    if (!pr) throw new NotFoundException('Purchase requisition not found');
    assertTenantAccess(pr.tenantId, user);
    const lines = await this.prLines.find({
      where: { purchaseRequisitionId: prId },
      order: { lineNumber: 'ASC' },
    });
    const reqs = lines.length
      ? await this.prReqs.find({
          where: { purchaseRequisitionLineId: In(lines.map((l) => l.id)) },
          order: { displayOrder: 'ASC', createdAt: 'ASC' },
        })
      : [];
    return lines.map((line) => ({
      purchaseRequisitionLineId: line.id,
      lineNumber: line.lineNumber,
      itemMasterId: line.itemMasterId,
      requirements: reqs.filter((r) => r.purchaseRequisitionLineId === line.id),
    }));
  }

  private async upsertOne(
    prLineId: string,
    dto: UpsertPrLineRequirementDto,
    user: RequestUser,
  ): Promise<PurchaseRequisitionLineRequirement> {
    const { line, pr } = await this.requirePrLine(prLineId, user);
    this.assertPrEditable(pr);
    const { template, version } = await this.loadPublishableVersion(
      dto.templateVersionId,
      user,
    );
    if (dto.templateId && dto.templateId !== template.id) {
      throw new BadRequestException(
        'templateId does not match the selected templateVersionId',
      );
    }
    const schema = version.schema as unknown as InformationFormSchema;
    const overrides = this.validateOverrides(schema, dto.fieldOverrides);
    const existing = await this.prReqs.findOne({
      where: {
        purchaseRequisitionLineId: prLineId,
        templateVersionId: version.id,
      },
    });
    const tenantId = line.tenantId;
    if (existing) {
      existing.requirementLevel = dto.requirementLevel as never;
      existing.fieldOverrides = overrides;
      existing.buyerInstructions = dto.buyerInstructions?.trim() || null;
      if (dto.displayOrder !== undefined)
        existing.displayOrder = dto.displayOrder;
      existing.updatedBy = user.sub;
      const saved = await this.prReqs.save(existing);
      await this.access.logActivity({
        tenantId,
        entityType: 'purchase_requisition',
        entityId: pr.id,
        action: 'rfq_requirement_updated',
        actorId: user.sub,
        metadata: {
          prLineId,
          requirementId: saved.id,
          templateVersionId: version.id,
        },
      });
      return saved;
    }
    const saved = await this.prReqs.save(
      this.prReqs.create({
        tenantId,
        purchaseRequisitionLineId: prLineId,
        templateId: template.id,
        templateVersionId: version.id,
        requirementLevel: dto.requirementLevel as never,
        fieldOverrides: overrides,
        buyerInstructions: dto.buyerInstructions?.trim() || null,
        displayOrder: dto.displayOrder ?? 0,
        createdBy: user.sub,
        updatedBy: user.sub,
      }),
    );
    await this.access.logActivity({
      tenantId,
      entityType: 'purchase_requisition',
      entityId: pr.id,
      action: 'rfq_requirement_added',
      actorId: user.sub,
      metadata: {
        prLineId,
        requirementId: saved.id,
        templateVersionId: version.id,
      },
    });
    return saved;
  }

  async upsert(
    prLineId: string,
    dto: UpsertPrLineRequirementDto,
    user: RequestUser,
  ) {
    return this.upsertOne(prLineId, dto, user);
  }

  async remove(prLineId: string, requirementId: string, user: RequestUser) {
    const { pr } = await this.requirePrLine(prLineId, user);
    this.assertPrEditable(pr);
    const row = await this.prReqs.findOne({
      where: { id: requirementId, purchaseRequisitionLineId: prLineId },
    });
    if (!row) throw new NotFoundException('PR line requirement not found');
    await this.prReqs.delete({ id: row.id });
    await this.access.logActivity({
      tenantId: row.tenantId,
      entityType: 'purchase_requisition',
      entityId: pr.id,
      action: 'rfq_requirement_removed',
      actorId: user.sub,
      metadata: { prLineId, requirementId },
    });
    return { id: requirementId, deleted: true };
  }

  async applyToMultiple(dto: ApplyPrLineRequirementsDto, user: RequestUser) {
    const applied: string[] = [];
    const failed: Array<{
      purchaseRequisitionLineId: string;
      message: string;
    }> = [];
    for (const lineId of dto.purchaseRequisitionLineIds) {
      try {
        const saved = await this.upsertOne(
          lineId,
          {
            templateVersionId: dto.templateVersionId,
            requirementLevel: dto.requirementLevel,
            buyerInstructions: dto.buyerInstructions,
            fieldOverrides: dto.fieldOverrides,
          },
          user,
        );
        applied.push(saved.id);
      } catch (err) {
        failed.push({
          purchaseRequisitionLineId: lineId,
          message:
            err instanceof Error ? err.message : 'Failed to apply requirement',
        });
      }
    }
    return { appliedCount: applied.length, applied, failed };
  }

  async copyRequirements(dto: CopyPrLineRequirementsDto, user: RequestUser) {
    const source = await this.listForPrLine(
      dto.fromPurchaseRequisitionLineId,
      user,
    );
    let copied = 0;
    let skipped = 0;
    for (const targetLineId of dto.toPurchaseRequisitionLineIds) {
      for (const req of source) {
        const existing = await this.prReqs.findOne({
          where: {
            purchaseRequisitionLineId: targetLineId,
            templateVersionId: req.templateVersionId,
          },
        });
        if (existing) {
          skipped += 1;
          continue;
        }
        await this.upsertOne(
          targetLineId,
          {
            templateVersionId: req.templateVersionId,
            requirementLevel: req.requirementLevel,
            buyerInstructions: req.buyerInstructions ?? undefined,
            fieldOverrides: req.fieldOverrides ?? undefined,
            displayOrder: req.displayOrder,
          },
          user,
        );
        copied += 1;
      }
    }
    return { copied, skipped };
  }

  // ---------- RFQ inheritance (called inside SourcingEventsService.create tx) ----------

  async inheritForRfqLine(
    manager: EntityManager,
    tenantId: string,
    rfqLine: SourcingEventLine,
    sourcePrLineIds: string[],
    userId: string,
  ): Promise<void> {
    const prReqRepo = manager.getRepository(PurchaseRequisitionLineRequirement);
    const rfqReqRepo = manager.getRepository(RfqLineRequirement);
    const sourceRepo = manager.getRepository(RfqLineRequirementSource);
    const versionRepo = manager.getRepository(InformationTemplateVersion);
    const all = await prReqRepo.find({
      where: {
        tenantId,
        purchaseRequisitionLineId: In(sourcePrLineIds),
      },
    });
    const byVersion = new Map<string, PurchaseRequisitionLineRequirement[]>();
    for (const req of all) {
      const group = byVersion.get(req.templateVersionId) ?? [];
      group.push(req);
      byVersion.set(req.templateVersionId, group);
    }
    for (const [versionId, group] of byVersion) {
      const version = await versionRepo.findOne({ where: { id: versionId } });
      if (!version) continue;
      // Merge rule: Required wins over Optional (level and per-field).
      const level = group.some((r) => r.requirementLevel === 'required')
        ? 'required'
        : 'optional';
      const instructions = [
        ...new Set(
          group
            .map((r) => r.buyerInstructions?.trim())
            .filter((x): x is string => Boolean(x)),
        ),
      ].join('\n---\n');
      const overrides: FieldOverrides = {};
      for (const r of group) {
        for (const [key, value] of Object.entries(r.fieldOverrides ?? {})) {
          overrides[key] = {
            required: Boolean(overrides[key]?.required || value.required),
          };
        }
      }
      const saved = await rfqReqRepo.save(
        rfqReqRepo.create({
          tenantId,
          rfqLineId: rfqLine.id,
          templateId: group[0].templateId,
          templateVersionId: versionId,
          requirementLevel: level as never,
          schemaSnapshot: structuredClone(version.schema),
          fieldOverrides: Object.keys(overrides).length ? overrides : null,
          buyerInstructions: instructions || null,
        }),
      );
      for (const src of group) {
        await sourceRepo.save(
          sourceRepo.create({
            tenantId,
            rfqLineRequirementId: saved.id,
            prLineRequirementId: src.id,
            sourcePrLineId: src.purchaseRequisitionLineId,
          }),
        );
      }
      void userId;
    }
  }

  /** Buyer-selected templates at RFQ creation for one RFQ line, snapshotted
   * in addition to PR inheritance (duplicates of already-inherited
   * template versions are skipped). */
  async createSnapshotsForRfqLine(
    manager: EntityManager,
    tenantId: string,
    rfqLine: SourcingEventLine,
    items: Array<{
      templateVersionId: string;
      requirementLevel: string;
      buyerInstructions?: string;
      fieldOverrides?: FieldOverrides;
    }>,
    user: RequestUser,
  ): Promise<void> {
    const rfqReqRepo = manager.getRepository(RfqLineRequirement);
    for (const item of items) {
      const { template, version } = await this.loadPublishableVersion(
        item.templateVersionId,
        user,
      );
      const existing = await rfqReqRepo.findOne({
        where: {
          tenantId,
          rfqLineId: rfqLine.id,
          templateVersionId: version.id,
        },
      });
      if (existing) continue;
      const schema = version.schema as unknown as InformationFormSchema;
      const overrides = this.validateOverrides(schema, item.fieldOverrides);
      await rfqReqRepo.save(
        rfqReqRepo.create({
          tenantId,
          rfqLineId: rfqLine.id,
          templateId: template.id,
          templateVersionId: version.id,
          requirementLevel: item.requirementLevel as never,
          schemaSnapshot: structuredClone(version.schema),
          fieldOverrides: overrides,
          buyerInstructions: item.buyerInstructions?.trim() || null,
        }),
      );
    }
  }

  async listForEvent(eventId: string, user: RequestUser) {
    const event = await this.events.findOne({ where: { id: eventId } });
    if (!event) throw new NotFoundException('Sourcing event not found');
    assertTenantAccess(event.tenantId, user);
    const lines = await this.eventLines.find({
      where: { sourcingEventId: eventId },
      order: { createdAt: 'ASC' },
    });
    const reqs = lines.length
      ? await this.rfqReqs.find({
          where: { rfqLineId: In(lines.map((l) => l.id)) },
          order: { createdAt: 'ASC' },
        })
      : [];
    const sources = reqs.length
      ? await this.sources.find({
          where: { rfqLineRequirementId: In(reqs.map((r) => r.id)) },
        })
      : [];
    const sourceReqs = sources.length
      ? await this.prReqs.find({
          where: {
            id: In(
              sources
                .map((s) => s.prLineRequirementId)
                .filter((x): x is string => Boolean(x)),
            ),
          },
        })
      : [];
    const sourceById = new Map(sourceReqs.map((r) => [r.id, r]));
    return lines.map((line) => {
      const lineReqs = reqs
        .filter((r) => r.rfqLineId === line.id)
        .map((req) => {
          const reqSources = sources
            .filter((s) => s.rfqLineRequirementId === req.id)
            .map((s) => ({
              sourcePrLineId: s.sourcePrLineId,
              prLineRequirementId: s.prLineRequirementId,
              requirementLevel: s.prLineRequirementId
                ? (sourceById.get(s.prLineRequirementId)?.requirementLevel ??
                  null)
                : null,
              buyerInstructions: s.prLineRequirementId
                ? (sourceById.get(s.prLineRequirementId)?.buyerInstructions ??
                  null)
                : null,
              fieldOverrides: s.prLineRequirementId
                ? (sourceById.get(s.prLineRequirementId)?.fieldOverrides ??
                  null)
                : null,
            }));
          const distinct = new Set(
            reqSources.map((s) =>
              JSON.stringify([
                s.requirementLevel,
                s.buyerInstructions,
                s.fieldOverrides,
              ]),
            ),
          );
          const conflict = reqSources.length > 1 && distinct.size > 1;
          return {
            ...req,
            sources: reqSources,
            conflict,
            conflictReason: conflict
              ? 'Source PR lines configure this template differently (level, instructions or field requirements) — merged with Required winning; please review before publishing.'
              : null,
          };
        });
      return {
        rfqLineId: line.id,
        purchaseRequisitionId: line.purchaseRequisitionId,
        purchaseRequisitionLineId: line.purchaseRequisitionLineId,
        requirements: lineReqs,
      };
    });
  }

  // ---------- Supplier quotation responses ----------

  private async loadQuotationForParty(quotationId: string, user: RequestUser) {
    if (user.role === 'supplier') {
      if (!user.tenantId)
        throw new ForbiddenException('Tenant context required');
      const quote = await this.quotations.findOne({
        where: { id: quotationId, supplierTenantId: user.tenantId },
      });
      if (!quote) throw new NotFoundException('Quotation not found');
      return quote;
    }
    const quote = await this.quotations.findOne({ where: { id: quotationId } });
    if (!quote) throw new NotFoundException('Quotation not found');
    if (!this.access.isPlatform(user)) {
      assertTenantAccess(quote.buyerTenantId, user);
    }
    return quote;
  }

  private async loadSupplierDraftQuotation(
    quotationId: string,
    user: RequestUser,
  ) {
    const quote = await this.loadQuotationForParty(quotationId, user);
    // Suppliers edit their own responses; buyers may also edit them when
    // entering a quotation on behalf of the supplier (tenant already
    // enforced by loadQuotationForParty).
    if (
      user.role !== 'supplier' &&
      user.role !== 'buyer' &&
      user.role !== 'platform_admin'
    ) {
      throw new ForbiddenException(
        'Only the supplier (or the buyer on their behalf) can edit requirement responses',
      );
    }
    if (quote.status !== 'draft') {
      throw new ConflictException(
        'Requirement responses can only be edited while the quotation is a draft',
      );
    }
    return quote;
  }

  private async resolveLinkAndLine(
    quotation: SupplierQuotation,
    rfqLineRequirementId: string,
  ) {
    const req = await this.rfqReqs.findOne({
      where: { id: rfqLineRequirementId },
    });
    if (!req) throw new NotFoundException('RFQ line requirement not found');
    const qLine = await this.quotationLines.findOne({
      where: {
        supplierQuotationId: quotation.id,
        sourcingEventLineId: req.rfqLineId,
      },
    });
    if (!qLine) {
      throw new BadRequestException(
        'Requirement does not belong to a line of this quotation',
      );
    }
    return { req, qLine };
  }

  private async getOrCreateLink(
    quotation: SupplierQuotation,
    qLine: SupplierQuotationLine,
    req: RfqLineRequirement,
  ): Promise<QuotationLineRequirementResponse> {
    const existing = await this.links.findOne({
      where: { quotationLineId: qLine.id, rfqLineRequirementId: req.id },
    });
    if (existing) return existing;
    return this.links.save(
      this.links.create({
        tenantId: quotation.buyerTenantId,
        quotationLineId: qLine.id,
        rfqLineRequirementId: req.id,
        responseId: null,
        responseVersionId: null,
        completionStatus: 'not_started',
        documentReviewStatus: 'not_reviewed',
      }),
    );
  }

  private async getOrCreateResponse(
    link: QuotationLineRequirementResponse,
    req: RfqLineRequirement,
  ): Promise<InformationResponse> {
    if (link.responseId) {
      const existing = await this.responses.findOne({
        where: { id: link.responseId },
      });
      if (existing) return existing;
    }
    const created = await this.responses.save(
      this.responses.create({
        tenantId: req.tenantId,
        assignmentId: null,
        requestId: null,
        templateVersionId: req.templateVersionId,
        status: 'draft',
        answers: {},
        currentVersionNumber: 0,
        rowVersion: 1,
      }),
    );
    link.responseId = created.id;
    return created;
  }

  private async attachmentCountsFor(
    responseId: string,
    versionId?: string | null,
  ): Promise<Map<string, number>> {
    const rows = await this.attachments.find({
      where: { responseId },
    });
    const counts = new Map<string, number>();
    for (const a of rows) {
      if (!a.fieldKey) continue;
      const match = versionId
        ? a.responseVersionId === versionId
        : a.responseVersionId === null;
      if (match) counts.set(a.fieldKey, (counts.get(a.fieldKey) ?? 0) + 1);
    }
    return counts;
  }

  /**
   * Files that currently satisfy a response: working (unlocked) uploads win
   * per field; when a field has no working upload, files locked into the
   * latest submitted version carry over (quotation revision flow).
   */
  private async effectiveAttachments(
    response: InformationResponse,
  ): Promise<InformationResponseAttachment[]> {
    const rows = await this.attachments.find({
      where: { responseId: response.id },
      order: { createdAt: 'ASC' },
    });
    const buckets = new Map<
      string,
      {
        working: InformationResponseAttachment[];
        locked: InformationResponseAttachment[];
      }
    >();
    for (const a of rows) {
      if (!a.fieldKey) continue;
      const bucket = buckets.get(a.fieldKey) ?? { working: [], locked: [] };
      if (a.responseVersionId === null) bucket.working.push(a);
      else if (
        response.currentVersionId &&
        a.responseVersionId === response.currentVersionId
      )
        bucket.locked.push(a);
      buckets.set(a.fieldKey, bucket);
    }
    const chosen: InformationResponseAttachment[] = [];
    for (const bucket of buckets.values()) {
      chosen.push(...(bucket.working.length ? bucket.working : bucket.locked));
    }
    return chosen;
  }

  private async effectiveAttachmentCounts(
    response: InformationResponse,
  ): Promise<Map<string, number>> {
    const counts = new Map<string, number>();
    for (const a of await this.effectiveAttachments(response)) {
      if (a.fieldKey) counts.set(a.fieldKey, (counts.get(a.fieldKey) ?? 0) + 1);
    }
    return counts;
  }

  private completionOf(
    schema: InformationFormSchema,
    answers: Record<string, unknown>,
    counts: Map<string, number>,
  ): 'not_started' | 'in_progress' | 'completed' | 'invalid' {
    const hasData =
      Object.keys(answers).length > 0 ||
      [...counts.values()].some((n) => n > 0);
    if (!hasData) return 'not_started';
    const partialErrors = validateAnswers(schema, answers, {
      partial: true,
      attachmentCounts: counts,
    });
    if (partialErrors.length) return 'invalid';
    const fullErrors = validateAnswers(schema, answers, {
      partial: false,
      attachmentCounts: counts,
    });
    return fullErrors.length ? 'in_progress' : 'completed';
  }

  /**
   * Carry-over of already-submitted requirement results: when a
   * supplier starts a fresh quotation (e.g. after the previous one
   * was closed/rejected) for the same RFQ, requirement responses
   * they already submitted in an earlier quotation must not be
   * declared again — only the price is re-quoted. Copies the locked
   * answers + effective attachments into fresh draft responses on
   * this quotation (same invitation preferred, then most recent).
   * Idempotent: entries that already have a response are skipped.
   */
  async carryOverSubmittedRequirementResponses(
    quote: SupplierQuotation,
  ): Promise<void> {
    if (quote.status !== 'draft') return;
    const myLines = await this.quotationLines.find({
      where: { supplierQuotationId: quote.id },
    });
    if (!myLines.length) return;
    const myLineByEventLine = new Map(
      myLines.map((l) => [l.sourcingEventLineId, l]),
    );
    const existingLinks = await this.links.find({
      where: { quotationLineId: In(myLines.map((l) => l.id)) },
    });
    const existingByKey = new Map(
      existingLinks.map((l) => [
        `${l.quotationLineId}:${l.rfqLineRequirementId}`,
        l,
      ]),
    );
    const covered = new Set(
      existingLinks
        .filter((l) => l.responseId)
        .map((l) => `${l.quotationLineId}:${l.rfqLineRequirementId}`),
    );
    const candidates = (
      await this.quotations.find({
        where: {
          supplierTenantId: quote.supplierTenantId,
          sourcingEventId: quote.sourcingEventId,
          status: In(['submitted', 'closed', 'withdrawn']),
        },
        order: { updatedAt: 'DESC' },
      })
    ).filter((c) => c.id !== quote.id);
    candidates.sort((a, b) => {
      const rank = (c: SupplierQuotation) =>
        quote.sourcingEventSupplierInvitationId &&
        c.sourcingEventSupplierInvitationId ===
          quote.sourcingEventSupplierInvitationId
          ? 0
          : 1;
      return rank(a) - rank(b);
    });
    for (const candidate of candidates) {
      const candLines = await this.quotationLines.find({
        where: { supplierQuotationId: candidate.id },
      });
      const candLineById = new Map(candLines.map((l) => [l.id, l]));
      const candLinks = candLines.length
        ? await this.links.find({
            where: {
              quotationLineId: In(candLines.map((l) => l.id)),
              responseVersionId: Not(IsNull()),
            },
          })
        : [];
      for (const link of candLinks) {
        if (!link.responseId) continue;
        const candLine = candLineById.get(link.quotationLineId);
        const newLine = candLine
          ? myLineByEventLine.get(candLine.sourcingEventLineId)
          : undefined;
        if (!newLine) continue;
        const key = `${newLine.id}:${link.rfqLineRequirementId}`;
        if (covered.has(key)) continue;
        const oldResp = await this.responses.findOne({
          where: { id: link.responseId },
        });
        if (!oldResp?.currentVersionId) continue;
        const req = await this.rfqReqs.findOne({
          where: { id: link.rfqLineRequirementId },
        });
        if (!req) continue;
        const lockedVersion = link.responseVersionId
          ? await this.responseVersions.findOne({
              where: { id: link.responseVersionId },
            })
          : null;
        const answers = structuredClone(
          lockedVersion?.answers ?? oldResp.answers ?? {},
        ) as Record<string, unknown>;
        const newResp = await this.responses.save(
          this.responses.create({
            tenantId: oldResp.tenantId,
            assignmentId: null,
            requestId: null,
            templateVersionId: oldResp.templateVersionId,
            status: 'draft',
            answers,
            currentVersionId: null,
            currentVersionNumber: 0,
            rowVersion: 1,
          }),
        );
        // Effective attachments of the old response: working uploads
        // win per field, otherwise the locked version's files carry
        // over as working copies on the new response.
        const oldAtts = await this.attachments.find({
          where: { responseId: oldResp.id },
        });
        const byField = new Map<string, InformationResponseAttachment[]>();
        for (const att of oldAtts) {
          if (!att.fieldKey) continue;
          const list = byField.get(att.fieldKey) ?? [];
          list.push(att);
          byField.set(att.fieldKey, list);
        }
        const copiedAtts: InformationResponseAttachment[] = [];
        for (const list of byField.values()) {
          const working = list.filter((a) => a.responseVersionId === null);
          const chosen = working.length
            ? working
            : list.filter(
                (a) => a.responseVersionId === oldResp.currentVersionId,
              );
          for (const att of chosen) {
            copiedAtts.push(
              await this.attachments.save(
                this.attachments.create({
                  tenantId: att.tenantId,
                  responseId: newResp.id,
                  responseVersionId: null,
                  fieldKey: att.fieldKey,
                  storedDocumentId: att.storedDocumentId,
                  originalName: att.originalName,
                  mimeType: att.mimeType,
                  sizeBytes: att.sizeBytes,
                  storageKey: att.storageKey,
                  version: att.version,
                  uploadedBy: att.uploadedBy,
                }),
              ),
            );
          }
        }
        const counts = new Map<string, number>();
        for (const att of copiedAtts) {
          if (att.fieldKey)
            counts.set(att.fieldKey, (counts.get(att.fieldKey) ?? 0) + 1);
        }
        const completion = this.completionOf(
          this.effectiveSchema(req),
          answers,
          counts,
        );
        const existing = existingByKey.get(key);
        if (existing) {
          existing.responseId = newResp.id;
          existing.responseVersionId = null;
          existing.completionStatus = completion;
          await this.links.save(existing);
        } else {
          await this.links.save(
            this.links.create({
              tenantId: quote.buyerTenantId,
              quotationLineId: newLine.id,
              rfqLineRequirementId: req.id,
              responseId: newResp.id,
              responseVersionId: null,
              completionStatus: completion,
              documentReviewStatus: 'not_reviewed',
              submittedAt: null,
            }),
          );
        }
        covered.add(key);
      }
    }
  }

  async getForQuotation(quotationId: string, user: RequestUser) {
    const quote = await this.loadQuotationForParty(quotationId, user);
    // A fresh draft for an RFQ whose requirements this supplier
    // already submitted on an earlier quotation inherits those
    // results instead of re-declaring them.
    await this.carryOverSubmittedRequirementResponses(quote);
    const qLines = await this.quotationLines.find({
      where: { supplierQuotationId: quote.id },
      order: { createdAt: 'ASC' },
    });
    const eventLineIds = qLines.map((l) => l.sourcingEventLineId);
    const reqs = eventLineIds.length
      ? await this.rfqReqs.find({ where: { rfqLineId: In(eventLineIds) } })
      : [];
    const templateIds = [...new Set(reqs.map((r) => r.templateId))];
    const templateRows = templateIds.length
      ? await this.templates.find({ where: { id: In(templateIds) } })
      : [];
    const templateNameById = new Map(templateRows.map((t) => [t.id, t.name]));
    const links = qLines.length
      ? await this.links.find({
          where: { quotationLineId: In(qLines.map((l) => l.id)) },
        })
      : [];
    const lines = [];
    for (const qLine of qLines) {
      const lineReqs = reqs.filter(
        (r) => r.rfqLineId === qLine.sourcingEventLineId,
      );
      const requirements = [];
      for (const req of lineReqs) {
        const link =
          links.find(
            (l) =>
              l.quotationLineId === qLine.id &&
              l.rfqLineRequirementId === req.id,
          ) ?? null;
        const schema = this.effectiveSchema(req);
        let answers: Record<string, unknown> = {};
        let rowVersion: number | undefined;
        let completion: string = link?.completionStatus ?? 'not_started';
        let effectiveAtts: InformationResponseAttachment[] = [];
        let effectiveCounts = new Map<string, number>();
        if (link?.responseId) {
          const response = await this.responses.findOne({
            where: { id: link.responseId },
          });
          if (response) {
            rowVersion = response.rowVersion;
            // response.answers is the working copy; at submit time it equals
            // the locked version, and after a revision it holds the edits.
            answers = response.answers ?? {};
            effectiveAtts = await this.effectiveAttachments(response);
            effectiveCounts = new Map<string, number>();
            for (const a of effectiveAtts) {
              if (a.fieldKey)
                effectiveCounts.set(
                  a.fieldKey,
                  (effectiveCounts.get(a.fieldKey) ?? 0) + 1,
                );
            }
            completion = this.completionOf(schema, answers, effectiveCounts);
          }
        } else {
          completion = 'not_started';
        }
        const responseAttachments = effectiveAtts.map(
          ({ storageKey: _k, ...a }) => {
            void _k;
            return a;
          },
        );
        requirements.push({
          attachments: responseAttachments,
          rfqLineRequirementId: req.id,
          templateId: req.templateId,
          templateVersionId: req.templateVersionId,
          templateName: templateNameById.get(req.templateId) ?? null,
          requirementLevel: req.requirementLevel,
          buyerInstructions: req.buyerInstructions,
          schema,
          completionStatus: completion,
          progress: computeProgress(schema, answers, effectiveCounts),
          responseId: link?.responseId ?? null,
          responseVersionId: link?.responseVersionId ?? null,
          rowVersion,
          answers,
          documentReviewStatus: link?.documentReviewStatus ?? 'not_reviewed',
        });
      }
      lines.push({
        quotationLineId: qLine.id,
        sourcingEventLineId: qLine.sourcingEventLineId,
        requirements,
      });
    }
    return {
      quotationId: quote.id,
      quotationStatus: quote.status,
      lines,
    };
  }

  async saveDraft(
    quotationId: string,
    rfqLineRequirementId: string,
    dto: SaveQuotationRequirementDraftDto,
    user: RequestUser,
  ) {
    const quote = await this.loadSupplierDraftQuotation(quotationId, user);
    const { req, qLine } = await this.resolveLinkAndLine(
      quote,
      rfqLineRequirementId,
    );
    const link = await this.getOrCreateLink(quote, qLine, req);
    const response = await this.getOrCreateResponse(link, req);
    if (
      dto.expectedRowVersion !== undefined &&
      dto.expectedRowVersion !== response.rowVersion
    ) {
      throw new ConflictException(
        `This requirement response was updated by another session (version ${response.rowVersion}). Reload before saving.`,
      );
    }
    const schema = this.effectiveSchema(req);
    const cleaned = cleanAnswers(schema, dto.answers ?? {});
    const counts = await this.effectiveAttachmentCounts(response);
    const partialErrors = validateAnswers(schema, cleaned, {
      partial: true,
      attachmentCounts: counts,
    });
    if (partialErrors.length) {
      throw new BadRequestException(
        partialErrors.map((e) => e.message).join('; '),
      );
    }
    response.answers = cleaned;
    response.status = 'draft';
    response.rowVersion += 1;
    await this.responses.save(response);
    const completion = this.completionOf(schema, cleaned, counts);
    link.completionStatus = completion;
    await this.links.save(link);
    return {
      responseId: response.id,
      rowVersion: response.rowVersion,
      completionStatus: completion,
      progress: computeProgress(schema, cleaned, counts),
    };
  }

  async uploadAttachment(
    quotationId: string,
    rfqLineRequirementId: string,
    fieldKey: string,
    file: Express.Multer.File,
    user: RequestUser,
  ) {
    const quote = await this.loadSupplierDraftQuotation(quotationId, user);
    const { req, qLine } = await this.resolveLinkAndLine(
      quote,
      rfqLineRequirementId,
    );
    const schema = this.effectiveSchema(req);
    const field = flattenFields(schema).find(
      ({ field: f }) => f.key === fieldKey,
    )?.field;
    if (!field || !['file_upload', 'image_upload'].includes(field.type)) {
      throw new BadRequestException(
        `Field "${fieldKey}" does not accept file uploads`,
      );
    }
    if (!file?.buffer?.length) throw new BadRequestException('Empty file');
    const ext = (file.originalname.split('.').pop() ?? '').toLowerCase();
    const allowed = (
      field.validation?.allowedExtensions?.length
        ? field.validation.allowedExtensions
        : field.type === 'image_upload'
          ? IMAGE_EXTENSIONS
          : FILE_EXTENSIONS
    ).map((e) => e.replace('.', '').toLowerCase());
    if (!ext || !allowed.includes(ext)) {
      throw new BadRequestException(
        `File type ".${ext}" is not allowed for "${field.label}". Allowed: ${allowed.join(', ')}`,
      );
    }
    if (field.type === 'image_upload' && !file.mimetype.startsWith('image/')) {
      throw new BadRequestException('Image upload must be an image file');
    }
    const maxBytes = Math.min(
      HARD_MAX_BYTES,
      (field.validation?.maxFileSizeMb ?? 25) * 1024 * 1024,
    );
    if (file.size > maxBytes) {
      throw new BadRequestException(
        `File exceeds the ${Math.round(maxBytes / 1024 / 1024)} MB limit`,
      );
    }
    const link = await this.getOrCreateLink(quote, qLine, req);
    const response = await this.getOrCreateResponse(link, req);
    const counts = await this.attachmentCountsFor(response.id);
    const maxFiles = field.validation?.maxFiles ?? 10;
    if ((counts.get(fieldKey) ?? 0) >= maxFiles) {
      throw new BadRequestException(
        `"${field.label}" allows at most ${maxFiles} file(s)`,
      );
    }
    const safeName = file.originalname
      .replace(/[\\/\r\n\0]/g, '_')
      .slice(0, 200);
    const storageKey = join(
      'information',
      req.tenantId,
      response.id,
      `${randomUUID()}-${safeName}`,
    );
    await this.attachmentsService.storeStoredFile(
      storageKey,
      file.buffer,
      file.mimetype,
    );
    const saved = await this.attachments.save(
      this.attachments.create({
        tenantId: req.tenantId,
        responseId: response.id,
        responseVersionId: null,
        fieldKey,
        originalName: safeName,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        storageKey,
        version: (counts.get(fieldKey) ?? 0) + 1,
        uploadedBy: user.sub,
      }),
    );
    const { storageKey: _hidden, ...dto } = saved;
    void _hidden;
    return dto;
  }

  async removeAttachment(
    quotationId: string,
    rfqLineRequirementId: string,
    attachmentId: string,
    user: RequestUser,
  ) {
    const quote = await this.loadSupplierDraftQuotation(quotationId, user);
    const { req, qLine } = await this.resolveLinkAndLine(
      quote,
      rfqLineRequirementId,
    );
    void qLine;
    const link = await this.links.findOne({
      where: { quotationLineId: qLine.id, rfqLineRequirementId: req.id },
    });
    if (!link?.responseId)
      throw new NotFoundException('Requirement response not found');
    const att = await this.attachments.findOne({
      where: { id: attachmentId, responseId: link.responseId },
    });
    if (!att) throw new NotFoundException('Attachment not found');
    if (att.responseVersionId !== null) {
      throw new BadRequestException('Submitted attachments are immutable');
    }
    await this.attachments.delete({ id: att.id });
    await this.attachmentsService.deleteStoredFile(att.storageKey);
    return { id: att.id, deleted: true };
  }

  async setDocumentReview(
    quotationId: string,
    rfqLineRequirementId: string,
    dto: DocumentReviewDto,
    user: RequestUser,
  ) {
    const quote = await this.loadQuotationForParty(quotationId, user);
    if (user.role === 'supplier') {
      throw new ForbiddenException(
        'Only the buyer can review requirement documents',
      );
    }
    const { qLine } = await this.resolveLinkAndLine(
      quote,
      rfqLineRequirementId,
    );
    const link = await this.links.findOne({
      where: {
        quotationLineId: qLine.id,
        rfqLineRequirementId: rfqLineRequirementId,
      },
    });
    if (!link) {
      throw new BadRequestException(
        'Supplier has not started this requirement yet',
      );
    }
    link.documentReviewStatus = dto.status as never;
    const saved = await this.links.save(link);
    await this.access.logActivity({
      tenantId: quote.buyerTenantId,
      entityType: 'supplier_quotation',
      entityId: quote.id,
      action: 'requirement_document_reviewed',
      actorId: user.sub,
      metadata: { rfqLineRequirementId, status: dto.status },
    });
    return saved;
  }

  /** Pre-submit gate: required templates must be complete; optional ones only validated when used. */
  async assertQuotationCanSubmit(
    quote: SupplierQuotation,
    lines: SupplierQuotationLine[],
    user: RequestUser,
  ): Promise<void> {
    void user;
    await this.carryOverSubmittedRequirementResponses(quote);
    const failures: Array<{
      quotationLineId: string;
      rfqLineId: string;
      itemCode: string;
      itemName: string;
      templateName: string;
      fieldKey: string | null;
      fieldLabel: string | null;
      errorType: string;
      message: string;
    }> = [];
    const itemLabelByLine = await this.itemLabelsForEventLines(
      lines.map((l) => l.sourcingEventLineId),
    );
    for (const qLine of lines) {
      const reqs = await this.rfqReqs.find({
        where: { rfqLineId: qLine.sourcingEventLineId },
      });
      const labels = itemLabelByLine.get(qLine.sourcingEventLineId) ?? {
        itemCode: '',
        itemName: '',
      };
      for (const req of reqs) {
        const template = await this.templates.findOne({
          where: { id: req.templateId },
        });
        const templateName = template?.name ?? req.templateId;
        const schema = this.effectiveSchema(req);
        const link = await this.links.findOne({
          where: { quotationLineId: qLine.id, rfqLineRequirementId: req.id },
        });
        const response = link?.responseId
          ? await this.responses.findOne({ where: { id: link.responseId } })
          : null;
        const answers = response?.answers ?? {};
        const counts = response
          ? await this.effectiveAttachmentCounts(response)
          : new Map<string, number>();
        const hasContent =
          Object.keys(answers).length > 0 ||
          [...counts.values()].some((n) => n > 0);
        if (req.requirementLevel === 'optional' && !hasContent) continue;
        const errors = validateAnswers(schema, cleanAnswers(schema, answers), {
          partial: req.requirementLevel !== 'required',
          attachmentCounts: counts,
        });
        for (const err of errors) {
          const field = flattenFields(schema).find(
            ({ field: f }) => f.key === err.fieldKey,
          )?.field;
          failures.push({
            quotationLineId: qLine.id,
            rfqLineId: req.rfqLineId,
            itemCode: labels.itemCode,
            itemName: labels.itemName,
            templateName,
            fieldKey: err.fieldKey,
            fieldLabel: field?.label ?? null,
            errorType:
              req.requirementLevel === 'required'
                ? 'missing_required'
                : 'invalid_optional',
            message: err.message,
          });
        }
        if (
          req.requirementLevel === 'required' &&
          !hasContent &&
          !errors.length
        ) {
          failures.push({
            quotationLineId: qLine.id,
            rfqLineId: req.rfqLineId,
            itemCode: labels.itemCode,
            itemName: labels.itemName,
            templateName,
            fieldKey: null,
            fieldLabel: null,
            errorType: 'missing_required',
            message: `"${templateName}" has not been completed`,
          });
        }
      }
    }
    if (failures.length) {
      const detail = failures
        .map(
          (f) =>
            `[${f.itemCode || f.itemName || f.rfqLineId}] ${f.templateName}` +
            `${f.fieldLabel ? ` > ${f.fieldLabel}` : ''}: ${f.message}`,
        )
        .join('; ');
      throw new BadRequestException(
        `RFQ_ITEM_REQUIREMENT_INCOMPLETE: ${detail}`,
      );
    }
  }

  private async itemLabelsForEventLines(
    rfqLineIds: string[],
  ): Promise<Map<string, { itemCode: string; itemName: string }>> {
    const map = new Map<string, { itemCode: string; itemName: string }>();
    if (!rfqLineIds.length) return map;
    const lines = await this.eventLines.find({
      where: { id: In(rfqLineIds) },
    });
    const prLineIds = lines.map((l) => l.purchaseRequisitionLineId);
    const prLines = prLineIds.length
      ? await this.prLines.find({ where: { id: In(prLineIds) } })
      : [];
    const itemIds = [
      ...new Set(
        prLines.map((l) => l.itemMasterId).filter(Boolean) as string[],
      ),
    ];
    const items = itemIds.length
      ? await this.items.find({ where: { id: In(itemIds) } })
      : [];
    const itemById = new Map(items.map((i) => [i.id, i]));
    for (const line of lines) {
      const prLine = prLines.find(
        (l) => l.id === line.purchaseRequisitionLineId,
      );
      const item = prLine?.itemMasterId
        ? itemById.get(prLine.itemMasterId)
        : undefined;
      map.set(line.id, {
        itemCode: item?.itemCode ?? '',
        itemName: item?.name ?? prLine?.description ?? '',
      });
    }
    return map;
  }

  /** Locks requirement responses into immutable versions inside the quotation submit transaction. */
  async lockResponses(
    manager: EntityManager,
    quote: SupplierQuotation,
    lines: SupplierQuotationLine[],
    userId: string,
    submittedAt: Date,
  ): Promise<void> {
    const linkRepo = manager.getRepository(QuotationLineRequirementResponse);
    const responseRepo = manager.getRepository(InformationResponse);
    const versionRepo = manager.getRepository(InformationResponseVersion);
    const answerRepo = manager.getRepository(InformationResponseAnswer);
    const attachmentRepo = manager.getRepository(InformationResponseAttachment);
    const links = lines.length
      ? await linkRepo.find({
          where: { quotationLineId: In(lines.map((l) => l.id)) },
        })
      : [];
    for (const link of links) {
      if (!link.responseId) continue;
      const response = await responseRepo.findOne({
        where: { id: link.responseId },
      });
      const req = await manager
        .getRepository(RfqLineRequirement)
        .findOne({ where: { id: link.rfqLineRequirementId } });
      if (!response || !req) continue;
      const schema = this.effectiveSchema(req);
      const cleaned = cleanAnswers(schema, response.answers ?? {});
      const counts = await this.effectiveAttachmentCounts(response);
      const hasContent =
        Object.keys(cleaned).length > 0 ||
        [...counts.values()].some((n) => n > 0);
      if (!hasContent) continue;
      const auto = computeAutoScores(schema, cleaned);
      const versionNumber = response.currentVersionNumber + 1;
      const version = await versionRepo.save(
        versionRepo.create({
          tenantId: req.tenantId,
          responseId: response.id,
          versionNumber,
          answers: cleaned,
          scores: { auto },
          changeReason: null,
          submittedBy: userId,
          submittedAt,
        }),
      );
      for (const { section, field } of flattenFields(schema)) {
        if (['section_header', 'instruction_text'].includes(field.type))
          continue;
        let value: unknown;
        if (section.repeatable) {
          const rows = Array.isArray(cleaned[section.key])
            ? (cleaned[section.key] as Array<Record<string, unknown>>)
            : [];
          value = rows.map((r) => r[field.key] ?? null);
        } else {
          value = cleaned[field.key] ?? null;
        }
        await answerRepo.save(
          answerRepo.create({
            tenantId: req.tenantId,
            responseVersionId: version.id,
            sectionKey: section.key,
            fieldKey: field.key,
            fieldType: field.type,
            valueJson: value,
            valueText: typeof value === 'string' ? value : null,
            valueNumber: typeof value === 'number' ? String(value) : null,
          }),
        );
      }
      const allAtts = await attachmentRepo.find({
        where: { responseId: response.id },
      });
      const working = allAtts.filter((a) => a.responseVersionId === null);
      for (const att of working) {
        att.responseVersionId = version.id;
        await attachmentRepo.save(att);
      }
      // Revision carry-over: fields without a new working upload keep the
      // files locked into the previous version (copied rows; the previous
      // version snapshot itself stays immutable).
      const workingFields = new Set(
        working.map((a) => a.fieldKey).filter((x): x is string => Boolean(x)),
      );
      if (response.currentVersionId) {
        for (const att of allAtts.filter(
          (a) => a.responseVersionId === response.currentVersionId,
        )) {
          if (att.fieldKey && workingFields.has(att.fieldKey)) continue;
          await attachmentRepo.save(
            attachmentRepo.create({
              tenantId: att.tenantId,
              responseId: att.responseId,
              responseVersionId: version.id,
              fieldKey: att.fieldKey,
              storedDocumentId: att.storedDocumentId,
              originalName: att.originalName,
              mimeType: att.mimeType,
              sizeBytes: att.sizeBytes,
              storageKey: att.storageKey,
              version: att.version,
              uploadedBy: att.uploadedBy,
            }),
          );
        }
      }
      response.answers = cleaned;
      response.status = 'submitted';
      response.currentVersionId = version.id;
      response.currentVersionNumber = versionNumber;
      response.autoScores = auto.fieldScores;
      response.manualScores = null;
      response.totalScore = auto.maxScore > 0 ? String(auto.totalScore) : null;
      response.rowVersion += 1;
      response.submittedBy = userId;
      response.submittedAt = submittedAt;
      response.reviewedBy = null;
      response.reviewedAt = null;
      await responseRepo.save(response);
      link.responseVersionId = version.id;
      link.completionStatus = 'completed';
      link.submittedAt = submittedAt;
      await linkRepo.save(link);
    }
    void quote;
  }

  /** Supplier comparison across one event: items → requirements → fields → supplier cells. */
  async comparison(
    eventId: string,
    user: RequestUser,
    filters: {
      rfqLineId?: string;
      quotationIds?: string[];
      templateId?: string;
      status?: string;
    },
  ) {
    const event = await this.events.findOne({ where: { id: eventId } });
    if (!event) throw new NotFoundException('Sourcing event not found');
    assertTenantAccess(event.tenantId, user);
    const allLines = await this.eventLines.find({
      where: { sourcingEventId: eventId },
      order: { createdAt: 'ASC' },
    });
    const lines = filters.rfqLineId
      ? allLines.filter((l) => l.id === filters.rfqLineId)
      : allLines;
    const quotations = await this.quotations.find({
      where: { sourcingEventId: eventId, status: 'submitted' },
    });
    const quotationsFiltered = filters.quotationIds?.length
      ? quotations.filter((q) => filters.quotationIds!.includes(q.id))
      : quotations;
    const supplierLabels = new Map<string, string>();
    for (const q of quotationsFiltered) {
      const profile =
        (await this.suppliers.findOne({
          where: [
            { tenantId: q.supplierTenantId },
            { buyerTenantId: q.buyerTenantId, tenantId: q.supplierTenantId },
          ],
        })) ??
        (await this.suppliers.findOne({
          where: { buyerTenantId: q.buyerTenantId },
        }));
      supplierLabels.set(
        q.id,
        profile?.legalName ?? q.supplierTenantId.slice(0, 8),
      );
    }
    const itemLabels = await this.itemLabelsForEventLines(
      lines.map((l) => l.id),
    );
    const rows: Array<Record<string, unknown>> = [];
    for (const line of lines) {
      let reqs = await this.rfqReqs.find({ where: { rfqLineId: line.id } });
      if (filters.templateId) {
        reqs = reqs.filter((r) => r.templateId === filters.templateId);
      }
      for (const req of reqs) {
        const schema = this.effectiveSchema(req);
        const template = await this.templates.findOne({
          where: { id: req.templateId },
        });
        for (const { section, field } of flattenFields(schema)) {
          if (['section_header', 'instruction_text'].includes(field.type))
            continue;
          const cells: Record<string, unknown> = {};
          for (const quote of quotationsFiltered) {
            const qLine = await this.quotationLines.findOne({
              where: {
                supplierQuotationId: quote.id,
                sourcingEventLineId: line.id,
              },
            });
            if (!qLine) continue;
            const link = await this.links.findOne({
              where: {
                quotationLineId: qLine.id,
                rfqLineRequirementId: req.id,
              },
            });
            let value: unknown = null;
            const completion = link?.completionStatus ?? 'not_started';
            if (link?.responseId) {
              const response = await this.responses.findOne({
                where: { id: link.responseId },
              });
              if (response) {
                if (link.responseVersionId) {
                  const version = await this.responseVersions.findOne({
                    where: { id: link.responseVersionId },
                  });
                  value = version?.answers?.[field.key] ?? null;
                } else {
                  value = response.answers?.[field.key] ?? null;
                }
                if (
                  field.type === 'file_upload' ||
                  field.type === 'image_upload'
                ) {
                  const atts = await this.attachments.find({
                    where: { responseId: response.id, fieldKey: field.key },
                  });
                  cells[quote.id] = {
                    value,
                    attachments: atts.map(({ storageKey: _k, ...a }) => {
                      void _k;
                      return a;
                    }),
                    completionStatus: completion,
                    documentReviewStatus: link.documentReviewStatus,
                  };
                  continue;
                }
              }
            }
            cells[quote.id] = {
              value,
              attachments: [],
              completionStatus: completion,
              documentReviewStatus:
                link?.documentReviewStatus ?? 'not_reviewed',
            };
          }
          const statusFiltered =
            !filters.status ||
            Object.values(cells).some(
              (c) =>
                (c as { completionStatus?: string }).completionStatus ===
                filters.status,
            );
          if (!statusFiltered) continue;
          rows.push({
            rfqLineId: line.id,
            itemCode: itemLabels.get(line.id)?.itemCode ?? '',
            itemName: itemLabels.get(line.id)?.itemName ?? '',
            rfqLineRequirementId: req.id,
            templateId: req.templateId,
            templateName: template?.name ?? null,
            requirementLevel: req.requirementLevel,
            sectionKey: section.key,
            sectionTitle: section.title,
            fieldKey: field.key,
            fieldLabel: field.label,
            fieldType: field.type,
            required: Boolean(field.required),
            cells,
          });
        }
      }
    }
    return {
      eventId,
      suppliers: quotationsFiltered.map((q) => ({
        quotationId: q.id,
        supplierTenantId: q.supplierTenantId,
        supplierLabel: supplierLabels.get(q.id) ?? q.supplierTenantId,
        status: q.status,
      })),
      rows,
    };
  }
}
