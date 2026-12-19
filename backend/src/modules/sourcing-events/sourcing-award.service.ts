import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import {
  addMoney,
  asMoney,
  compareMoney,
  parseMoney,
} from '../../common/money';
import { SourcingEventAwardLine } from '../../database/entities/sourcing-event-award-line.entity';
import { SourcingEventAward } from '../../database/entities/sourcing-event-award.entity';
import { SourcingEventLine } from '../../database/entities/sourcing-event-line.entity';
import { SourcingEvent } from '../../database/entities/sourcing-event.entity';
import { SupplierQuotationLine } from '../../database/entities/supplier-quotation-line.entity';
import { SupplierQuotation } from '../../database/entities/supplier-quotation.entity';
import { PurchaseRequisitionLine } from '../../database/entities/purchase-requisition-line.entity';
import { PurchaseRequisition } from '../../database/entities/purchase-requisition.entity';
import { ItemMaster } from '../../database/entities/item-master.entity';
import { EmployeeProfile } from '../../database/entities/employee-profile.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { OutboxService } from '../common-services/outbox.service';
import { SequencesService } from '../common-services/sequences.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import {
  ProcurementTermsService,
  type DeliveryTermSnapshot,
  type PaymentTermSnapshot,
} from '../procurement-terms/procurement-terms.service';
import {
  assertAllocationsWithinCaps,
  groupPoInputBySupplier,
  totalAwardedAmount,
} from './award-allocation';
import { assertRfqMutable } from './rfq-cancellation';
import type {
  ApproveSourcingAwardDto,
  UpsertSourcingAwardDto,
  ValidateSourcingAwardDto,
} from './dto/upsert-sourcing-award.dto';
import { SourcingAwardRecommendationService } from './sourcing-award-recommendation.service';

export type AwardValidationIssue = {
  code: string;
  message: string;
  severity: 'blocking' | 'warning';
  sourcingEventLineId?: string;
  supplierQuotationId?: string;
};

export type AwardValidationResult = {
  isValid: boolean;
  totalAwardedAmount: string;
  expectedPurchaseOrderCount: number;
  strategy: string | null;
  recommendationMethod: string | null;
  blockingIssues: AwardValidationIssue[];
  warnings: AwardValidationIssue[];
};

@Injectable()
export class SourcingAwardService {
  constructor(
    @InjectRepository(SourcingEvent)
    private readonly events: Repository<SourcingEvent>,
    @InjectRepository(SourcingEventLine)
    private readonly eventLines: Repository<SourcingEventLine>,
    @InjectRepository(SourcingEventAward)
    private readonly awards: Repository<SourcingEventAward>,
    @InjectRepository(SourcingEventAwardLine)
    private readonly awardLines: Repository<SourcingEventAwardLine>,
    @InjectRepository(SupplierQuotation)
    private readonly quotations: Repository<SupplierQuotation>,
    @InjectRepository(SupplierQuotationLine)
    private readonly quoteLines: Repository<SupplierQuotationLine>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly sequences: SequencesService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
    private readonly procurementTerms: ProcurementTermsService,
    private readonly recommendations: SourcingAwardRecommendationService,
  ) {}

  private requireBuyer(user: RequestUser): string {
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  private async loadEvent(
    eventId: string,
    tenantId: string,
  ): Promise<SourcingEvent> {
    const event = await this.events.findOne({
      where: { id: eventId, tenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    return event;
  }

  private assertQuotationsOpened(event: SourcingEvent): void {
    if (!event.quotationsOpenedAt) {
      throw new BadRequestException(
        'Quotations must be opened before award actions',
      );
    }
  }

  private async getOrCreateAward(
    eventId: string,
    tenantId: string,
    user: RequestUser,
  ): Promise<SourcingEventAward> {
    const existing = await this.awards.findOne({
      where: { sourcingEventId: eventId, tenantId },
    });
    if (existing) return existing;

    const seq = await this.sequences.next(user, 'sourcing_award', {
      tenantId,
    });
    const documentNumber = `SA-${String(seq.value).padStart(6, '0')}`;
    const award = this.awards.create({
      tenantId,
      sourcingEventId: eventId,
      documentNumber,
      status: 'draft',
      totalAwardedAmount: '0',
      createdByUserId: user.sub,
    });
    return this.awards.save(award);
  }

  private async mapAwardResponse(award: SourcingEventAward) {
    const lines = await this.awardLines.find({
      where: { awardId: award.id },
      order: { createdAt: 'ASC' },
    });
    // Display enrichment: PR reference + item/UoM + requested qty/estimated
    // price per allocation, so detail screens never render raw line UUIDs.
    const prLineIds = [
      ...new Set(
        lines
          .map((row) => row.purchaseRequisitionLineId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    const prLines = prLineIds.length
      ? await this.dataSource.getRepository(PurchaseRequisitionLine).find({
          where: { tenantId: award.tenantId, id: In(prLineIds) },
        })
      : [];
    const prLineById = new Map(prLines.map((l) => [l.id, l]));
    const itemIds = [
      ...new Set(
        prLines
          .map((l) => l.itemMasterId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    const items = itemIds.length
      ? await this.dataSource.getRepository(ItemMaster).find({
          where: { tenantId: award.tenantId, id: In(itemIds) },
        })
      : [];
    const itemById = new Map(items.map((i) => [i.id, i]));
    const prIds = [...new Set(prLines.map((l) => l.purchaseRequisitionId))];
    const prs = prIds.length
      ? await this.dataSource.getRepository(PurchaseRequisition).find({
          where: { tenantId: award.tenantId, id: In(prIds) },
          select: ['id', 'documentNumber', 'currency'],
        })
      : [];
    const prById = new Map(prs.map((p) => [p.id, p]));
    const approver = award.approvedByUserId
      ? await this.dataSource.getRepository(EmployeeProfile).findOne({
          where: { tenantId: award.tenantId, userId: award.approvedByUserId },
          select: ['id', 'fullName'],
        })
      : null;
    return {
      ...award,
      approvedByName: approver?.fullName ?? null,
      snapshotVersion:
        award.status === 'approved'
          ? String(award.updatedAt.getTime())
          : undefined,
      totalAwardedAmount: asMoney(award.totalAwardedAmount),
      allocations: lines.map((row) => {
        const prLine = prLineById.get(row.purchaseRequisitionLineId);
        const item = prLine?.itemMasterId
          ? itemById.get(prLine.itemMasterId)
          : null;
        return {
          ...row,
          awardedAmount: asMoney(row.awardedAmount),
          unitPriceSnapshot:
            row.unitPriceSnapshot != null
              ? asMoney(row.unitPriceSnapshot)
              : null,
          taxAmountSnapshot:
            row.taxAmountSnapshot != null
              ? asMoney(row.taxAmountSnapshot)
              : null,
          purchaseRequisitionId: prLine?.purchaseRequisitionId ?? null,
          prNumber: prLine
            ? (prById.get(prLine.purchaseRequisitionId)?.documentNumber ?? null)
            : null,
          estimateCurrency: prLine
            ? prById.get(prLine.purchaseRequisitionId)?.currency
            : null,
          prLineNumber: prLine?.lineNumber ?? null,
          itemCode: item?.itemCode ?? null,
          itemName: item?.name ?? prLine?.description ?? null,
          uom: item?.defaultUomCode ?? null,
          requestedQuantity: prLine?.quantity ?? null,
          estimatedUnitPrice:
            prLine?.unitPrice != null
              ? asMoney(prLine.unitPrice)
              : prLine?.quantity && Number(prLine.quantity) > 0
                ? asMoney(Number(prLine.amount) / Number(prLine.quantity))
                : null,
        };
      }),
    };
  }

  async getAward(eventId: string, user: RequestUser) {
    const tenantId = this.requireBuyer(user);
    await this.loadEvent(eventId, tenantId);
    const award = await this.awards.findOne({
      where: { sourcingEventId: eventId, tenantId },
    });
    if (!award) {
      return {
        sourcingEventId: eventId,
        status: null,
        allocations: [],
      };
    }
    return this.mapAwardResponse(award);
  }

  async upsertAward(
    eventId: string,
    dto: UpsertSourcingAwardDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireBuyer(user);
    const event = await this.loadEvent(eventId, tenantId);
    assertRfqMutable(event);
    this.assertQuotationsOpened(event);

    const award = await this.getOrCreateAward(eventId, tenantId, user);
    if (award.status === 'approved') {
      throw new BadRequestException('Award is locked after approval');
    }

    const eventLineRows = await this.eventLines.find({
      where: { sourcingEventId: eventId, tenantId },
    });
    const eventLineById = new Map(eventLineRows.map((l) => [l.id, l]));

    const quoteIds = [
      ...new Set(dto.allocations.map((a) => a.supplierQuotationId)),
    ];
    const quotes = await this.quotations.find({
      where: {
        id: In(quoteIds),
        buyerTenantId: tenantId,
        sourcingEventId: eventId,
        status: 'submitted',
      },
    });
    if (quotes.length !== quoteIds.length) {
      throw new BadRequestException('Invalid or non-submitted quotation');
    }
    const quoteById = new Map(quotes.map((q) => [q.id, q]));

    const quoteLineIds = dto.allocations.map((a) => a.supplierQuotationLineId);
    const qLines = await this.quoteLines.find({
      where: {
        id: In(quoteLineIds),
        supplierQuotationId: In(quoteIds),
      },
    });
    const qLineById = new Map(qLines.map((l) => [l.id, l]));

    const capInputs = dto.allocations.map((a) => ({
      sourcingEventLineId: a.sourcingEventLineId,
      awardedAmount: a.awardedAmount,
    }));

    try {
      assertAllocationsWithinCaps(
        capInputs,
        eventLineRows.map((l) => ({
          sourcingEventLineId: l.id,
          lineAmount: asMoney(l.amount),
        })),
      );
    } catch (err) {
      throw new BadRequestException(
        err instanceof Error ? err.message : 'Invalid allocation',
      );
    }

    const persistRows: SourcingEventAwardLine[] = [];
    for (const row of dto.allocations) {
      const eventLine = eventLineById.get(row.sourcingEventLineId);
      if (!eventLine) {
        throw new BadRequestException('Sourcing event line not found');
      }
      const quote = quoteById.get(row.supplierQuotationId);
      if (!quote) throw new BadRequestException('Quotation not found');
      const qLine = qLineById.get(row.supplierQuotationLineId);
      if (!qLine || qLine.supplierQuotationId !== quote.id) {
        throw new BadRequestException('Quotation line mismatch');
      }
      if (qLine.sourcingEventLineId !== row.sourcingEventLineId) {
        throw new BadRequestException(
          'Quotation line does not match sourcing event line',
        );
      }
      const awarded = parseMoney(row.awardedAmount, 'awardedAmount');
      if (compareMoney(awarded, asMoney(qLine.lineTotal)) > 0) {
        throw new BadRequestException(
          'Awarded amount exceeds quoted line total',
        );
      }
      persistRows.push(
        this.awardLines.create({
          tenantId,
          awardId: award.id,
          sourcingEventLineId: row.sourcingEventLineId,
          supplierQuotationId: quote.id,
          supplierQuotationLineId: qLine.id,
          supplierTenantId: quote.supplierTenantId,
          purchaseRequisitionLineId: eventLine.purchaseRequisitionLineId,
          awardedAmount: awarded,
          selectionReason: row.selectionReason?.trim() || null,
          unitPriceSnapshot: asMoney(qLine.unitPrice),
          taxAmountSnapshot: asMoney(qLine.taxAmount),
          awardedQuantity: qLine.quantity,
          leadTimeDaysSnapshot: quote.leadTimeDays,
          quotationRevisionNumber: quote.revisionNumber,
        }),
      );
    }

    const total = totalAwardedAmount(capInputs);

    await this.dataSource.transaction(async (manager) => {
      const lineRepo = manager.getRepository(SourcingEventAwardLine);
      const awardRepo = manager.getRepository(SourcingEventAward);
      await lineRepo.delete({ awardId: award.id, tenantId });
      await lineRepo.save(persistRows);
      award.totalAwardedAmount = total;
      if (dto.strategy) award.strategy = dto.strategy;
      if (dto.recommendationMethod)
        award.recommendationMethod = dto.recommendationMethod;
      await awardRepo.save(award);
    });

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'sourcing_award.draft_saved',
      resourceType: 'sourcing_event',
      resourceId: eventId,
      metadata: {
        awardId: award.id,
        totalAwardedAmount: total,
        strategy: dto.strategy ?? award.strategy,
        recommendationMethod:
          dto.recommendationMethod ?? award.recommendationMethod,
        allocations: persistRows.map((r) => ({
          sourcingEventLineId: r.sourcingEventLineId,
          supplierQuotationId: r.supplierQuotationId,
          awardedAmount: asMoney(r.awardedAmount),
          selectionReason: r.selectionReason,
        })),
      },
    });

    return this.mapAwardResponse(
      (await this.awards.findOne({ where: { id: award.id } }))!,
    );
  }

  /**
   * Structured pre-approval validation (rfq_supplier.md §11.2): every
   * blocking rule the approve endpoint enforces is reported here with
   * a stable code so the UI can explain, localize and link each issue
   * to its item/supplier instead of surfacing a raw error string.
   * Validates the stored draft by default, or a supplied allocation
   * set when the buyer wants a what-if check before saving.
   */
  async validateAward(
    eventId: string,
    user: RequestUser,
    dto?: ValidateSourcingAwardDto,
  ): Promise<AwardValidationResult> {
    const tenantId = this.requireBuyer(user);
    const event = await this.loadEvent(eventId, tenantId);
    const blockingIssues: AwardValidationIssue[] = [];
    const warnings: AwardValidationIssue[] = [];
    const block = (issue: Omit<AwardValidationIssue, 'severity'>) =>
      blockingIssues.push({ ...issue, severity: 'blocking' });
    const warn = (issue: Omit<AwardValidationIssue, 'severity'>) =>
      warnings.push({ ...issue, severity: 'warning' });

    if (event.status === 'cancelled') {
      block({ code: 'RFQ_CANCELLED', message: 'RFQ has been cancelled' });
    }
    if (event.status === 'closed') {
      block({ code: 'RFQ_CLOSED', message: 'RFQ has been closed' });
    }
    if (!event.quotationsOpenedAt) {
      block({
        code: 'QUOTATIONS_NOT_OPENED',
        message: 'Quotations must be opened before award',
      });
    }

    const award = await this.awards.findOne({
      where: { sourcingEventId: eventId, tenantId },
    });
    const supplied = dto?.allocations;
    let storedLines: SourcingEventAwardLine[] = [];
    if (!supplied && award) {
      storedLines = await this.awardLines.find({
        where: { awardId: award.id, tenantId },
      });
    }
    if (!supplied && !award) {
      block({
        code: 'NO_AWARD_DRAFT',
        message: 'Award draft not found — save an award draft first',
      });
    }

    type Alloc = {
      sourcingEventLineId: string;
      supplierQuotationId: string;
      supplierQuotationLineId: string;
      awardedAmount: string;
      selectionReason?: string | null;
      unitPriceSnapshot?: string | null;
      taxAmountSnapshot?: string | null;
      quotationRevisionNumber?: number | null;
    };
    const allocations: Alloc[] = supplied
      ? supplied.map((a) => ({ ...a }))
      : storedLines.map((l) => ({
          sourcingEventLineId: l.sourcingEventLineId,
          supplierQuotationId: l.supplierQuotationId,
          supplierQuotationLineId: l.supplierQuotationLineId,
          awardedAmount: l.awardedAmount,
          selectionReason: l.selectionReason,
          unitPriceSnapshot: l.unitPriceSnapshot,
          taxAmountSnapshot: l.taxAmountSnapshot,
          quotationRevisionNumber: l.quotationRevisionNumber,
        }));

    const eventLineRows = await this.eventLines.find({
      where: { sourcingEventId: eventId, tenantId },
    });
    const eventLineById = new Map(eventLineRows.map((l) => [l.id, l]));

    const quoteIds = [
      ...new Set(allocations.map((a) => a.supplierQuotationId)),
    ];
    const quotes = quoteIds.length
      ? await this.quotations.find({
          where: { id: In(quoteIds), buyerTenantId: tenantId },
        })
      : [];
    const quoteById = new Map(quotes.map((q) => [q.id, q]));
    const qLineIds = allocations.map((a) => a.supplierQuotationLineId);
    const qLines = qLineIds.length
      ? await this.quoteLines.find({ where: { id: In(qLineIds) } })
      : [];
    const qLineById = new Map(qLines.map((l) => [l.id, l]));

    const recommendations = event.quotationsOpenedAt
      ? await this.recommendations
          .getRecommendations(eventId, user)
          .catch(() => null)
      : null;
    const hasCriteria =
      recommendations != null &&
      recommendations.recommendationMethod !== 'price_fallback';
    const weightedByQuote = new Map<string, string | null>();
    if (recommendations) {
      for (const item of recommendations.perItem) {
        for (const alt of item.alternatives) {
          if (!weightedByQuote.has(alt.quotationId)) {
            weightedByQuote.set(alt.quotationId, alt.weightedTotal);
          }
        }
      }
      for (const row of recommendations.singleSupplier.ranked) {
        if (!weightedByQuote.has(row.quotationId)) {
          weightedByQuote.set(row.quotationId, row.weightedTotal);
        }
      }
    }
    const recByLine = new Map(
      (recommendations?.perItem ?? []).map((p) => [p.sourcingEventLineId, p]),
    );

    // Coverage: MVP awards each item exactly once, in full. Totals use
    // the shared money helpers (string-safe, never float arithmetic).
    let totalAwarded = '0.00';
    const summedByLine = new Map<string, string>();
    for (const a of allocations) {
      let amount: string;
      try {
        amount = parseMoney(a.awardedAmount, 'awardedAmount');
      } catch {
        block({
          code: 'INVALID_AWARDED_AMOUNT',
          message: `Awarded amount is not a valid amount: ${a.awardedAmount}`,
          sourcingEventLineId: a.sourcingEventLineId,
          supplierQuotationId: a.supplierQuotationId,
        });
        continue;
      }
      totalAwarded = addMoney(totalAwarded, amount);
      const prior = summedByLine.get(a.sourcingEventLineId) ?? '0.00';
      summedByLine.set(a.sourcingEventLineId, addMoney(prior, amount));
    }

    for (const line of eventLineRows) {
      const count = allocations.filter(
        (a) => a.sourcingEventLineId === line.id,
      ).length;
      if (count === 0) {
        block({
          code: 'UNALLOCATED_ITEM',
          message: 'RFQ item has not been allocated to a supplier',
          sourcingEventLineId: line.id,
        });
      } else if (count > 1) {
        block({
          code: 'DUPLICATE_ITEM_ALLOCATION',
          message:
            'RFQ item is allocated more than once (quantity-split award is not available yet)',
          sourcingEventLineId: line.id,
        });
      }
      const summed = summedByLine.get(line.id);
      if (summed && compareMoney(summed, asMoney(line.amount)) > 0) {
        block({
          code: 'AWARD_EXCEEDS_LINE_AMOUNT',
          message: 'Awarded amount exceeds the RFQ item amount',
          sourcingEventLineId: line.id,
        });
      }
    }

    const strategy = dto?.strategy ?? award?.strategy ?? null;
    if (
      strategy === 'single_supplier' &&
      new Set(allocations.map((a) => a.supplierQuotationId)).size > 1
    ) {
      block({
        code: 'SINGLE_SUPPLIER_VIOLATION',
        message: 'Single-supplier strategy requires one supplier for all items',
      });
    }

    const today = new Date().toISOString().slice(0, 10);
    const awardedQuoteIds = new Set<string>();
    for (const a of allocations) {
      awardedQuoteIds.add(a.supplierQuotationId);
      const quote = quoteById.get(a.supplierQuotationId);
      const qLine = qLineById.get(a.supplierQuotationLineId);
      const ref = {
        sourcingEventLineId: a.sourcingEventLineId,
        supplierQuotationId: a.supplierQuotationId,
      };
      if (!quote || !['submitted', 'closed'].includes(quote.status)) {
        block({
          ...ref,
          code: 'QUOTATION_NOT_SUBMITTED',
          message: 'Awarded quotation is not a submitted quotation',
        });
      }
      if (
        quote &&
        quote.validityDate &&
        quote.validityDate.slice(0, 10) < today
      ) {
        block({
          ...ref,
          code: 'QUOTATION_EXPIRED',
          message: 'Quotation validity date has expired',
        });
      }
      if (!qLine || qLine.supplierQuotationId !== a.supplierQuotationId) {
        block({
          ...ref,
          code: 'QUOTATION_LINE_MISMATCH',
          message: 'Quotation line does not belong to the awarded quotation',
        });
      } else {
        try {
          const amount = parseMoney(a.awardedAmount, 'awardedAmount');
          if (compareMoney(amount, asMoney(qLine.lineTotal)) > 0) {
            block({
              ...ref,
              code: 'AWARD_EXCEEDS_QUOTED_TOTAL',
              message: 'Awarded amount exceeds the quoted line total',
            });
          }
        } catch {
          // Already reported as INVALID_AWARDED_AMOUNT above.
        }
        const isStale =
          award?.status !== 'approved' &&
          ((a.unitPriceSnapshot != null &&
            (compareMoney(a.unitPriceSnapshot, asMoney(qLine.unitPrice)) !==
              0 ||
              (a.taxAmountSnapshot != null &&
                compareMoney(a.taxAmountSnapshot, asMoney(qLine.taxAmount)) !==
                  0))) ||
            (quote != null &&
              a.quotationRevisionNumber != null &&
              quote.revisionNumber !== a.quotationRevisionNumber));
        if (isStale) {
          block({
            ...ref,
            code: 'QUOTATION_CHANGED',
            message:
              'Quotation price changed after the award draft was saved — refresh the draft',
          });
        }
      }
      if (!eventLineById.has(a.sourcingEventLineId)) {
        block({
          ...ref,
          code: 'UNKNOWN_EVENT_LINE',
          message: 'Awarded item does not belong to this RFQ',
        });
      }

      // Override of the system recommendation requires a reason (§11.3).
      const rec = recByLine.get(a.sourcingEventLineId);
      if (rec) {
        if (rec.blockingReasons.includes('CURRENCY_NOT_COMPARABLE')) {
          warn({
            ...ref,
            code: 'CURRENCY_NOT_COMPARABLE',
            message:
              'Quotations use different currencies and cannot be compared by price',
          });
        } else if (
          rec.recommendedQuotationId &&
          rec.recommendedQuotationId !== a.supplierQuotationId &&
          !a.selectionReason?.trim()
        ) {
          block({
            ...ref,
            code: 'OVERRIDE_WITHOUT_REASON',
            message:
              'A selection reason is required when choosing a supplier other than the recommended one',
          });
        } else if (rec.tiedQuotationIds.includes(a.supplierQuotationId)) {
          warn({
            ...ref,
            code: 'TIED_SUPPLIER_SELECTED',
            message: 'Selected supplier is one of the tied best suppliers',
          });
        }
      }
    }

    // Financial sanity (non-blocking): awarded goods value above the
    // estimated RFQ lines amount is surfaced as a warning so the buyer
    // consciously approves an over-estimate award. Same basis on both
    // sides — item amounts including tax, excluding shipping.
    const estimatedTotal = eventLineRows.reduce(
      (acc, l) => addMoney(acc, asMoney(l.amount)),
      '0.00',
    );
    if (
      estimatedTotal !== '0.00' &&
      compareMoney(totalAwarded, estimatedTotal) > 0
    ) {
      warn({
        code: 'ESTIMATE_EXCEEDED',
        message: 'Awarded goods value exceeds the estimated purchase value',
      });
    }

    // Commercial terms: required terms must be agreed, pending term
    // revisions block approval (mirrors the existing approve rules).
    const paymentSnapshot = (event.paymentTermsSnapshot ??
      null) as PaymentTermSnapshot | null;
    const deliverySnapshot = (event.deliveryTermsSnapshot ??
      null) as DeliveryTermSnapshot | null;
    for (const quoteId of awardedQuoteIds) {
      const quote = quoteById.get(quoteId);
      if (!quote) continue;
      try {
        this.procurementTerms.assertTermResponses({
          paymentSnapshot,
          deliverySnapshot,
          paymentResponse: quote.paymentTermsResponse,
          deliveryResponse: quote.deliveryTermsResponse,
        });
      } catch (err) {
        block({
          code: 'TERMS_NOT_AGREED',
          message:
            err instanceof Error
              ? err.message
              : 'Required terms are not agreed',
          supplierQuotationId: quoteId,
        });
      }
      const revisions = await this.procurementTerms.listTermRevisions(
        quoteId,
        tenantId,
      );
      const hasPending = revisions.some((r) => r.status === 'pending');
      if (
        hasPending &&
        (paymentSnapshot?.isRequired || deliverySnapshot?.isRequired)
      ) {
        block({
          code: 'TERMS_NEGOTIATION_PENDING',
          message: 'Required terms are still awaiting supplier response',
          supplierQuotationId: quoteId,
        });
      } else if (hasPending) {
        warn({
          code: 'TERMS_REVISION_PENDING',
          message: 'A terms revision is still pending supplier response',
          supplierQuotationId: quoteId,
        });
      }
    }

    // Evaluation gate (§9): RFP awards require completed weighted
    // evaluation; legacy RFQs without criteria fall back to price.
    if (recommendations) {
      if (event.eventType === 'rfp') {
        if (!hasCriteria) {
          block({
            code: 'EVALUATION_CRITERIA_MISSING',
            message: 'RFP evaluation criteria are not configured',
          });
        } else {
          for (const quoteId of awardedQuoteIds) {
            if (weightedByQuote.get(quoteId) == null) {
              block({
                code: 'EVALUATION_INCOMPLETE',
                message: 'Awarded quotation has not been fully evaluated',
                supplierQuotationId: quoteId,
              });
            }
          }
        }
      } else if (!hasCriteria && quotes.length > 0) {
        warn({
          code: 'PRICE_FALLBACK_USED',
          message:
            'RFQ has no evaluation criteria — supplier recommendation uses price fallback',
        });
      }
    }

    const expectedPurchaseOrderCount = new Set(
      [...awardedQuoteIds].map(
        (id) => quoteById.get(id)?.supplierTenantId ?? id,
      ),
    ).size;

    return {
      isValid: blockingIssues.length === 0,
      totalAwardedAmount: totalAwarded,
      expectedPurchaseOrderCount,
      strategy,
      recommendationMethod:
        recommendations?.recommendationMethod ??
        award?.recommendationMethod ??
        null,
      blockingIssues,
      warnings,
    };
  }

  async approveAward(
    eventId: string,
    dto: ApproveSourcingAwardDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireBuyer(user);
    const event = await this.loadEvent(eventId, tenantId);
    assertRfqMutable(event);
    this.assertQuotationsOpened(event);

    const existingByKey = await this.awards.findOne({
      where: { tenantId, approveIdempotencyKey: dto.idempotencyKey },
    });
    if (existingByKey) {
      if (existingByKey.sourcingEventId !== eventId) {
        throw new BadRequestException('Idempotency key reused for other event');
      }
      return this.mapAwardResponse(existingByKey);
    }

    const award = await this.awards.findOne({
      where: { sourcingEventId: eventId, tenantId },
    });
    if (!award) {
      throw new BadRequestException('Award draft not found');
    }
    if (award.status === 'approved') {
      return this.mapAwardResponse(award);
    }

    const lines = await this.awardLines.find({
      where: { awardId: award.id },
    });
    if (lines.length === 0) {
      throw new BadRequestException('Award has no allocations');
    }

    // Full pre-approval validation (coverage, eligibility, terms,
    // evaluation gate, override reasons, stale quotations). The first
    // blocking issue keeps the historical `CODE: message` error shape.
    const validation = await this.validateAward(eventId, user);
    if (validation.blockingIssues.length > 0) {
      const [first, ...rest] = validation.blockingIssues;
      throw new BadRequestException(
        `${first.code}: ${first.message}` +
          (rest.length > 0 ? ` (+${rest.length} more blocking issue(s))` : ''),
      );
    }
    if (!award.recommendationMethod && validation.recommendationMethod) {
      award.recommendationMethod = validation.recommendationMethod;
    }

    // Freeze the approved snapshot: fill any missing snapshot fields
    // from the current quotation lines (legacy drafts saved before
    // snapshots existed). From here the award is locked, so PO
    // generation reads these columns instead of live quote prices.
    const awardQuoteLines = await this.quoteLines.find({
      where: { id: In(lines.map((l) => l.supplierQuotationLineId)) },
    });
    const awardQLineById = new Map(awardQuoteLines.map((l) => [l.id, l]));
    const awardQuotes = await this.quotations.find({
      where: {
        id: In([...new Set(lines.map((l) => l.supplierQuotationId))]),
        buyerTenantId: tenantId,
      },
    });
    const awardQuoteById = new Map(awardQuotes.map((q) => [q.id, q]));
    for (const line of lines) {
      const qLine = awardQLineById.get(line.supplierQuotationLineId);
      const quote = awardQuoteById.get(line.supplierQuotationId);
      if (!qLine) continue;
      let dirty = false;
      if (line.unitPriceSnapshot == null) {
        line.unitPriceSnapshot = asMoney(qLine.unitPrice);
        dirty = true;
      }
      if (line.taxAmountSnapshot == null) {
        line.taxAmountSnapshot = asMoney(qLine.taxAmount);
        dirty = true;
      }
      if (line.awardedQuantity == null && qLine.quantity != null) {
        line.awardedQuantity = qLine.quantity;
        dirty = true;
      }
      if (line.leadTimeDaysSnapshot == null && quote) {
        line.leadTimeDaysSnapshot = quote.leadTimeDays;
        dirty = true;
      }
      if (line.quotationRevisionNumber == null && quote) {
        line.quotationRevisionNumber = quote.revisionNumber;
        dirty = true;
      }
      if (dirty) await this.awardLines.save(line);
    }

    const approvedAt = new Date();
    award.status = 'approved';
    award.approvedAt = approvedAt;
    award.approvedByUserId = user.sub;
    award.approveIdempotencyKey = dto.idempotencyKey;

    await this.awards.save(award);

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'sourcing_award.approved',
      resourceType: 'sourcing_event_award',
      resourceId: award.id,
      metadata: {
        sourcingEventId: eventId,
        totalAwardedAmount: asMoney(award.totalAwardedAmount),
        strategy: award.strategy,
        recommendationMethod: award.recommendationMethod,
        allocations: lines.map((l) => ({
          sourcingEventLineId: l.sourcingEventLineId,
          supplierQuotationId: l.supplierQuotationId,
          awardedAmount: asMoney(l.awardedAmount),
          selectionReason: l.selectionReason,
        })),
      },
    });

    await this.outbox.enqueue({
      idempotencyKey: `sourcing-award-approved:${award.id}`,
      eventType: 'sourcing_award.approved',
      payload: {
        awardId: award.id,
        sourcingEventId: eventId,
        documentNumber: award.documentNumber,
        totalAwardedAmount: asMoney(award.totalAwardedAmount),
      },
    });

    const supplierIds = [...new Set(lines.map((l) => l.supplierTenantId))];
    for (const supplierTenantId of supplierIds) {
      const supplierLines = lines.filter(
        (l) => l.supplierTenantId === supplierTenantId,
      );
      await this.outbox.enqueue({
        idempotencyKey: `sourcing-award-notify:${award.id}:${supplierTenantId}`,
        eventType: 'sourcing_award.supplier_notified',
        payload: {
          awardId: award.id,
          sourcingEventId: eventId,
          supplierTenantId,
          awardedLineCount: supplierLines.length,
        },
      });
    }

    return this.mapAwardResponse(award);
  }

  async getPoInput(eventId: string, user: RequestUser) {
    const tenantId = this.requireBuyer(user);
    await this.loadEvent(eventId, tenantId);

    const award = await this.awards.findOne({
      where: { sourcingEventId: eventId, tenantId, status: 'approved' },
    });
    if (!award) {
      throw new BadRequestException('Approved award required for PO input');
    }

    const lines = await this.awardLines.find({
      where: { awardId: award.id },
    });
    if (lines.length === 0) {
      throw new BadRequestException('Award has no lines');
    }

    const quoteIds = [...new Set(lines.map((l) => l.supplierQuotationId))];
    const quotes = await this.quotations.find({ where: { id: In(quoteIds) } });
    const quoteById = new Map(quotes.map((q) => [q.id, q]));

    const qLineIds = lines.map((l) => l.supplierQuotationLineId);
    const qLines = await this.quoteLines.find({ where: { id: In(qLineIds) } });
    const qLineById = new Map(qLines.map((l) => [l.id, l]));

    const poLines = lines.map((row) => {
      const quote = quoteById.get(row.supplierQuotationId);
      const qLine = qLineById.get(row.supplierQuotationLineId);
      if (!quote || !qLine) {
        throw new BadRequestException(
          'Award references missing quotation data',
        );
      }
      return {
        supplierTenantId: row.supplierTenantId,
        purchaseRequisitionLineId: row.purchaseRequisitionLineId,
        sourcingEventLineId: row.sourcingEventLineId,
        supplierQuotationId: row.supplierQuotationId,
        supplierQuotationLineId: row.supplierQuotationLineId,
        awardedAmount: asMoney(row.awardedAmount),
        // Approved snapshot wins over the live quotation price (§12).
        unitPrice:
          row.unitPriceSnapshot != null
            ? asMoney(row.unitPriceSnapshot)
            : asMoney(qLine.unitPrice),
        currency: quote.currency,
        leadTimeDays: quote.leadTimeDays,
      };
    });

    return {
      sourcingEventId: eventId,
      awardId: award.id,
      awardDocumentNumber: award.documentNumber,
      suppliers: groupPoInputBySupplier(poLines),
    };
  }
}
