import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { addMoney, asMoney, parseMoney } from '../../common/money';
import { SourcingEventAwardLine } from '../../database/entities/sourcing-event-award-line.entity';
import { SupplierQuotationLineDeliveryFee } from '../../database/entities/supplier-quotation-line-delivery-fee.entity';
import { PurchaseRequisitionLine } from '../../database/entities/purchase-requisition-line.entity';
import { ItemMaster } from '../../database/entities/item-master.entity';
import { PurchaseRequisitionLineDeliveryAllocation } from '../../database/entities/purchase-requisition-line-delivery-allocation.entity';
import { DeliveryLocation } from '../../database/entities/delivery-location.entity';
import { SourcingEventLine } from '../../database/entities/sourcing-event-line.entity';
import { SourcingEventSupplierInvitation } from '../../database/entities/sourcing-event-supplier-invitation.entity';
import { SourcingEvent } from '../../database/entities/sourcing-event.entity';
import { SupplierQuotationClarification } from '../../database/entities/supplier-quotation-clarification.entity';
import { SupplierQuotationLine } from '../../database/entities/supplier-quotation-line.entity';
import { SupplierQuotationVersionLine } from '../../database/entities/supplier-quotation-version-line.entity';
import { SupplierQuotationVersion } from '../../database/entities/supplier-quotation-version.entity';
import {
  SupplierQuotation,
  type NegotiationDisplayStatus,
} from '../../database/entities/supplier-quotation.entity';
import { SupplierQuotationNegotiation } from '../../database/entities/supplier-quotation-negotiation.entity';
import { SupplierQuotationNegotiationDeliveryFee } from '../../database/entities/supplier-quotation-negotiation-delivery-fee.entity';
import { SupplierQuotationNegotiationResponse } from '../../database/entities/supplier-quotation-negotiation-response.entity';
import { SupplierQuotationNegotiationResponseDeliveryFee } from '../../database/entities/supplier-quotation-negotiation-response-delivery-fee.entity';
import { InAppNotification } from '../../database/entities/in-app-notification.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { OutboxService } from '../common-services/outbox.service';
import { SequencesService } from '../common-services/sequences.service';
import { RfqRequirementsService } from '../information-survey/services/rfq-requirements.service';
import { NegotiationTermRevision } from '../../database/entities/negotiation-term-revision.entity';
import { assertRfqMutable } from '../sourcing-events/rfq-cancellation';
import {
  ProcurementTermsService,
  type DeliveryTermSnapshot,
  type DeliveryTermsSnapshot,
  type PaymentTermSnapshot,
  type PaymentTermsSnapshot,
} from '../procurement-terms/procurement-terms.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { BuyerQuotationDecisionDto } from './dto/buyer-quotation-decision.dto';
import type { CreateSupplierQuotationDto } from './dto/create-supplier-quotation.dto';
import type { NegotiateSupplierQuotationDto } from './dto/negotiate-supplier-quotation.dto';
import type { RespondNegotiationDto } from './dto/respond-negotiation.dto';
import type { CreateQuotationClarificationDto } from './dto/create-quotation-clarification.dto';
import type { SubmitSupplierQuotationDto } from './dto/submit-supplier-quotation.dto';
import type { UpdateSupplierQuotationDto } from './dto/update-supplier-quotation.dto';
import { computeQuoteLineTotal } from './quote-line-total';

@Injectable()
export class SupplierQuotationsService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(SupplierQuotationsService.name);
  private negotiationStatusTimer: NodeJS.Timeout | null = null;
  private refreshingNegotiationStatuses = false;

  onModuleInit() {
    void this.refreshAllNegotiationStatuses().catch((err) =>
      this.logger.warn(
        `Initial negotiation status sweep failed: ${err instanceof Error ? err.message : String(err)}`,
      ),
    );
    this.negotiationStatusTimer = setInterval(
      () => {
        void this.refreshAllNegotiationStatuses().catch((err) =>
          this.logger.warn(
            `Negotiation status sweep failed: ${err instanceof Error ? err.message : String(err)}`,
          ),
        );
      },
      2 * 60 * 1000,
    );
    this.negotiationStatusTimer.unref?.();
  }

  onModuleDestroy() {
    if (this.negotiationStatusTimer) {
      clearInterval(this.negotiationStatusTimer);
      this.negotiationStatusTimer = null;
    }
  }
  constructor(
    @InjectRepository(SupplierQuotation)
    private readonly quotations: Repository<SupplierQuotation>,
    @InjectRepository(SupplierQuotationLine)
    private readonly quoteLines: Repository<SupplierQuotationLine>,
    @InjectRepository(SupplierQuotationVersion)
    private readonly versions: Repository<SupplierQuotationVersion>,
    @InjectRepository(SupplierQuotationVersionLine)
    private readonly versionLines: Repository<SupplierQuotationVersionLine>,
    @InjectRepository(SupplierQuotationClarification)
    private readonly clarifications: Repository<SupplierQuotationClarification>,
    @InjectRepository(SourcingEventSupplierInvitation)
    private readonly invitations: Repository<SourcingEventSupplierInvitation>,
    @InjectRepository(SourcingEvent)
    private readonly events: Repository<SourcingEvent>,
    @InjectRepository(SourcingEventLine)
    private readonly eventLines: Repository<SourcingEventLine>,
    @InjectRepository(InAppNotification)
    private readonly inbox: Repository<InAppNotification>,
    @InjectRepository(SupplierQuotationNegotiation)
    private readonly negotiations: Repository<SupplierQuotationNegotiation>,
    @InjectRepository(SupplierQuotationNegotiationDeliveryFee)
    private readonly negotiationFees: Repository<SupplierQuotationNegotiationDeliveryFee>,
    @InjectRepository(SupplierQuotationNegotiationResponse)
    private readonly negotiationResponses: Repository<SupplierQuotationNegotiationResponse>,
    @InjectRepository(SupplierQuotationNegotiationResponseDeliveryFee)
    private readonly negotiationResponseFees: Repository<SupplierQuotationNegotiationResponseDeliveryFee>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly sequences: SequencesService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
    private readonly rfqRequirements: RfqRequirementsService,
    @InjectRepository(NegotiationTermRevision)
    private readonly termRevisions: Repository<NegotiationTermRevision>,
    private readonly procurementTerms: ProcurementTermsService,
  ) {}

  private requireSupplier(user: RequestUser): string {
    if (user.role !== 'supplier') throw new ForbiddenException();
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    return user.tenantId;
  }

  private requireBuyer(user: RequestUser): string {
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  /**
   * RFQ freeze guard for every quotation mutation: a cancelled RFQ
   * (or one whose cancellation is pending approval) accepts no
   * create/edit/submit/revise/negotiate/respond. With a manager the
   * event row is locked so a concurrent RFQ cancellation cannot race
   * a submission already inside its transaction.
   */
  private async assertEventMutableForMutation(
    eventId: string,
    manager?: EntityManager,
  ): Promise<void> {
    const event = manager
      ? await manager.findOne(SourcingEvent, {
          where: { id: eventId },
          ...(this.dataSource.options.type === 'postgres'
            ? { lock: { mode: 'pessimistic_write' as const } }
            : {}),
        })
      : await this.events.findOne({ where: { id: eventId } });
    if (event) assertRfqMutable(event);
  }

  private async loadQuoteForUser(
    id: string,
    user: RequestUser,
  ): Promise<SupplierQuotation> {
    const quote = await this.quotations.findOne({ where: { id } });
    if (!quote) throw new NotFoundException('Quotation not found');

    if (user.role === 'supplier') {
      if (!user.tenantId || quote.supplierTenantId !== user.tenantId) {
        throw new ForbiddenException();
      }
      return quote;
    }
    if (user.role === 'buyer' || user.role === 'platform_admin') {
      const buyerTenantId = this.requireBuyer(user);
      if (quote.buyerTenantId !== buyerTenantId) throw new ForbiddenException();
      return quote;
    }
    throw new ForbiddenException();
  }

  /**
   * A submitted quotation is "negotiating" while the latest buyer
   * negotiation round is newer than the supplier's current
   * submission — i.e. the ball is with the supplier to revise and
   * resubmit. Resubmitting (newer submittedAt) clears the state.
   */
  private isNegotiating(
    quote: SupplierQuotation,
    latestNegotiationAt: Date | null | undefined,
  ): boolean {
    return (
      quote.status === 'submitted' &&
      !!quote.submittedAt &&
      !!latestNegotiationAt &&
      new Date(latestNegotiationAt).getTime() >
        new Date(quote.submittedAt).getTime()
    );
  }

  private async computeNegotiationStatus(
    quote: SupplierQuotation,
  ): Promise<NegotiationDisplayStatus> {
    const negotiationRows = await this.negotiations.find({
      where: { supplierQuotationId: quote.id },
      order: { createdAt: 'DESC' },
    });
    if (!negotiationRows.length) {
      return this.deriveNegotiationStatus(quote, [], new Set());
    }
    const responses = await this.negotiationResponses.find({
      where: { negotiationId: In(negotiationRows.map((n) => n.id)) },
    });
    return this.deriveNegotiationStatus(
      quote,
      negotiationRows,
      new Set(responses.map((r) => r.negotiationId)),
    );
  }

  private async syncNegotiationStatus(quote: SupplierQuotation): Promise<void> {
    const status = await this.computeNegotiationStatus(quote);
    if (quote.negotiationStatus !== status) {
      quote.negotiationStatus = status;
      await this.quotations.update(quote.id, { negotiationStatus: status });
    }
  }

  /**
   * Scheduled sweep (every 2 minutes, plus once at startup):
   * recomputes the stored negotiation status for every quotation
   * from its negotiation rounds/responses and buyer decision, and
   * persists any changes. The frontend only displays this value.
   */
  async refreshAllNegotiationStatuses(): Promise<number> {
    if (this.refreshingNegotiationStatuses) return 0;
    this.refreshingNegotiationStatuses = true;
    try {
      const quotes = await this.quotations.find({ take: 5000 });
      if (!quotes.length) return 0;
      const negotiationRows = await this.negotiations.find({
        where: { supplierQuotationId: In(quotes.map((q) => q.id)) },
        order: { createdAt: 'DESC' },
      });
      const responses = negotiationRows.length
        ? await this.negotiationResponses.find({
            where: {
              negotiationId: In(negotiationRows.map((n) => n.id)),
            },
          })
        : [];
      const respondedIds = new Set(responses.map((r) => r.negotiationId));
      const byQuote = new Map<string, SupplierQuotationNegotiation[]>();
      for (const neg of negotiationRows) {
        const list = byQuote.get(neg.supplierQuotationId) ?? [];
        list.push(neg);
        byQuote.set(neg.supplierQuotationId, list);
      }
      let updated = 0;
      for (const quote of quotes) {
        const status = this.deriveNegotiationStatus(
          quote,
          byQuote.get(quote.id) ?? [],
          respondedIds,
        );
        if (quote.negotiationStatus !== status) {
          await this.quotations.update(quote.id, {
            negotiationStatus: status,
          });
          updated += 1;
        }
      }
      if (updated > 0) {
        this.logger.log(
          `Negotiation status sweep updated ${updated} quotation(s)`,
        );
      }
      return updated;
    } finally {
      this.refreshingNegotiationStatuses = false;
    }
  }

  /**
   * Display negotiation status for a quotation revision:
   * 'negotiating' while a buyer round awaits the supplier response,
   * 'negotiated' once the supplier has responded to the latest
   * round per item (persists after resubmission), else 'none'.
   */
  private deriveNegotiationStatus(
    quote: SupplierQuotation,
    negotiationsDesc: SupplierQuotationNegotiation[],
    respondedNegotiationIds: Set<string>,
  ): 'none' | 'negotiating' | 'negotiated' {
    if (quote.status !== 'submitted') return 'none';
    if (quote.buyerDecision === 'accepted') return 'negotiated';
    const submittedAt = quote.submittedAt
      ? new Date(quote.submittedAt).getTime()
      : 0;
    const seen = new Set<string>();
    let pending = false;
    let responded = false;
    for (const neg of negotiationsDesc) {
      if (seen.has(neg.sourcingEventLineId)) continue;
      seen.add(neg.sourcingEventLineId);
      if (respondedNegotiationIds.has(neg.id)) {
        responded = true;
      } else if (new Date(neg.createdAt).getTime() > submittedAt) {
        pending = true;
      }
    }
    if (pending) return 'negotiating';
    if (responded) return 'negotiated';
    return 'none';
  }

  private mapLines(lines: SupplierQuotationLine[]) {
    return lines.map((row) => ({
      ...row,
      unitPrice: asMoney(row.unitPrice),
      taxAmount: asMoney(row.taxAmount),
      lineTotal: asMoney(row.lineTotal),
    }));
  }

  private async mapQuoteResponse(quote: SupplierQuotation) {
    const lines = await this.quoteLines.find({
      where: { supplierQuotationId: quote.id },
      order: { createdAt: 'ASC' },
    });
    const event = await this.events.findOne({
      where: { id: quote.sourcingEventId },
    });
    // Attach source-line delivery context (point + address) so both
    // supplier and buyer see where each quoted line delivers to.
    const eventLineIds = lines.map((l) => l.sourcingEventLineId);
    const eventLines = eventLineIds.length
      ? await this.eventLines.find({
          where: { id: In(eventLineIds), tenantId: quote.buyerTenantId },
        })
      : [];
    const eventLineById = new Map(eventLines.map((l) => [l.id, l]));
    const prLineIds = eventLines
      .map((l) => l.purchaseRequisitionLineId)
      .filter((v): v is string => Boolean(v));
    const prLines = prLineIds.length
      ? await this.dataSource.getRepository(PurchaseRequisitionLine).find({
          where: { id: In(prLineIds), tenantId: quote.buyerTenantId },
        })
      : [];
    const prLineById = new Map(prLines.map((l) => [l.id, l]));
    // Item master of each PR line (code/name for display + search).
    const itemMasterIds = [
      ...new Set(
        prLines
          .map((l) => l.itemMasterId)
          .filter((v): v is string => Boolean(v)),
      ),
    ];
    const itemMasters = itemMasterIds.length
      ? await this.dataSource.getRepository(ItemMaster).find({
          where: { id: In(itemMasterIds) },
        })
      : [];
    const itemById = new Map(itemMasters.map((i) => [i.id, i]));
    const allocations = prLineIds.length
      ? await this.dataSource
          .getRepository(PurchaseRequisitionLineDeliveryAllocation)
          .find({ where: { purchaseRequisitionLineId: In(prLineIds) } })
      : [];
    const locationIds = [
      ...new Set([
        ...(prLines
          .map((l) => l.deliveryLocationId)
          .filter(Boolean) as string[]),
        ...allocations.map((a) => a.deliveryLocationId),
      ]),
    ];
    const locations = locationIds.length
      ? await this.dataSource.getRepository(DeliveryLocation).find({
          where: { id: In(locationIds), tenantId: quote.buyerTenantId },
        })
      : [];
    const locationById = new Map(
      locations.map((loc) => [
        loc.id,
        {
          id: loc.id,
          code: loc.code,
          name: loc.name,
          address: [
            loc.addressLine1,
            loc.addressLine2,
            loc.city,
            loc.postalCode,
            loc.country,
          ]
            .filter(Boolean)
            .join(', '),
        },
      ]),
    );

    const snapshotLocation = (
      id: string,
      code: string | null | undefined,
      name: string | null | undefined,
      address: string | null | undefined,
    ) =>
      code || name || address
        ? { id, code: code ?? null, name: name ?? null, address: address ?? '' }
        : (locationById.get(id) ?? null);
    const feeRows = lines.length
      ? await this.dataSource
          .getRepository(SupplierQuotationLineDeliveryFee)
          .find({
            where: { supplierQuotationLineId: In(lines.map((l) => l.id)) },
          })
      : [];
    const feesByLineId = new Map<string, SupplierQuotationLineDeliveryFee[]>();
    for (const fee of feeRows) {
      const list = feesByLineId.get(fee.supplierQuotationLineId) ?? [];
      list.push(fee);
      feesByLineId.set(fee.supplierQuotationLineId, list);
    }
    const negotiationRows = lines.length
      ? await this.negotiations.find({
          where: { supplierQuotationId: quote.id },
          order: { createdAt: 'DESC' },
        })
      : [];
    const negotiationFeeRows = negotiationRows.length
      ? await this.negotiationFees.find({
          where: { negotiationId: In(negotiationRows.map((n) => n.id)) },
        })
      : [];
    const negFeesByNegotiation = new Map<
      string,
      SupplierQuotationNegotiationDeliveryFee[]
    >();
    for (const fee of negotiationFeeRows) {
      const list = negFeesByNegotiation.get(fee.negotiationId) ?? [];
      list.push(fee);
      negFeesByNegotiation.set(fee.negotiationId, list);
    }
    const latestNegotiationByLine = new Map<
      string,
      {
        id: string;
        sourcingEventLineId: string;
        targetUnitPrice: string | null;
        currentUnitPrice: string | null;
        note: string | null;
        createdByUserId: string;
        createdAt: Date;
        deliveryFeeTargets: {
          deliveryLocationId: string;
          code: string | null;
          name: string | null;
          address: string;
          quantity: string;
          currentFeeAmount: string | null;
          targetFeeAmount: string;
        }[];
        supplierResponse: {
          id: string;
          acceptedTarget: boolean;
          counterUnitPrice: string | null;
          note: string | null;
          createdByUserId: string;
          createdAt: Date;
          deliveryFeeTargets: {
            deliveryLocationId: string;
            code: string | null;
            name: string | null;
            address: string;
            quantity: string;
            targetFeeAmount: string | null;
            counterFeeAmount: string | null;
          }[];
        } | null;
      }
    >();
    for (const neg of negotiationRows) {
      if (latestNegotiationByLine.has(neg.sourcingEventLineId)) continue;
      latestNegotiationByLine.set(neg.sourcingEventLineId, {
        id: neg.id,
        sourcingEventLineId: neg.sourcingEventLineId,
        targetUnitPrice:
          neg.targetUnitPrice != null ? asMoney(neg.targetUnitPrice) : null,
        currentUnitPrice:
          neg.currentUnitPrice != null ? asMoney(neg.currentUnitPrice) : null,
        note: neg.note,
        createdByUserId: neg.createdByUserId,
        createdAt: neg.createdAt,
        deliveryFeeTargets: (negFeesByNegotiation.get(neg.id) ?? []).map(
          (fee) => ({
            deliveryLocationId: fee.deliveryLocationId,
            code: fee.deliveryLocationCode,
            name: fee.deliveryLocationName,
            address: fee.deliveryAddress ?? '',
            quantity: String(fee.quantity),
            currentFeeAmount:
              fee.currentFeeAmount != null
                ? asMoney(fee.currentFeeAmount)
                : null,
            targetFeeAmount: asMoney(fee.targetFeeAmount),
          }),
        ),
        supplierResponse: null,
      });
    }
    const enriched = lines.map((row) => {
      const eventLine = eventLineById.get(row.sourcingEventLineId);
      const prLine = eventLine?.purchaseRequisitionLineId
        ? prLineById.get(eventLine.purchaseRequisitionLineId)
        : undefined;
      const lineAllocations = allocations.filter(
        (a) => a.purchaseRequisitionLineId === prLine?.id,
      );
      return {
        latestNegotiation:
          latestNegotiationByLine.get(row.sourcingEventLineId) ?? null,
        description: prLine?.description ?? null,
        itemCode: prLine?.itemMasterId
          ? (itemById.get(prLine.itemMasterId)?.itemCode ?? null)
          : null,
        itemName: prLine?.itemMasterId
          ? (itemById.get(prLine.itemMasterId)?.name ?? null)
          : null,
        neededByDate: row.neededByDate ?? prLine?.neededByDate ?? null,
        expectedDeliveryDate: row.expectedDeliveryDate ?? null,
        lineType: prLine?.lineType ?? null,
        deliveryLocation: prLine?.deliveryLocationId
          ? snapshotLocation(
              prLine.deliveryLocationId,
              prLine.deliveryLocationCode,
              prLine.deliveryLocationName,
              prLine.deliveryAddress,
            )
          : null,
        deliveryFees: (feesByLineId.get(row.id) ?? []).map((fee) => ({
          deliveryLocationId: fee.deliveryLocationId,
          code: fee.deliveryLocationCode,
          name: fee.deliveryLocationName,
          address: fee.deliveryAddress ?? '',
          quantity: String(fee.quantity),
          feeAmount: String(fee.feeAmount),
        })),
        deliveryLocations: lineAllocations.map((a) => ({
          ...(snapshotLocation(
            a.deliveryLocationId,
            a.deliveryLocationCode,
            a.deliveryLocationName,
            a.deliveryAddress,
          ) ?? {
            id: a.deliveryLocationId,
            code: null,
            name: null,
            address: '',
          }),
          quantity: String(a.quantity),
          deliveryFeeAmount: String(a.deliveryFeeAmount ?? '0.00'),
        })),
      };
    });
    const responseRows = negotiationRows.length
      ? await this.negotiationResponses.find({
          where: { supplierQuotationId: quote.id },
          order: { createdAt: 'ASC' },
        })
      : [];
    const responseFeeRows = responseRows.length
      ? await this.negotiationResponseFees.find({
          where: { responseId: In(responseRows.map((r) => r.id)) },
        })
      : [];
    const respFeesByResponse = new Map<
      string,
      SupplierQuotationNegotiationResponseDeliveryFee[]
    >();
    for (const fee of responseFeeRows) {
      const list = respFeesByResponse.get(fee.responseId) ?? [];
      list.push(fee);
      respFeesByResponse.set(fee.responseId, list);
    }
    const responseByNegotiation = new Map(
      responseRows.map((resp) => [
        resp.negotiationId,
        {
          id: resp.id,
          acceptedTarget: resp.acceptedTarget,
          counterUnitPrice:
            resp.counterUnitPrice != null
              ? asMoney(resp.counterUnitPrice)
              : null,
          note: resp.note,
          createdByUserId: resp.createdByUserId,
          createdAt: resp.createdAt,
          deliveryFeeTargets: (respFeesByResponse.get(resp.id) ?? []).map(
            (fee) => ({
              deliveryLocationId: fee.deliveryLocationId,
              code: fee.deliveryLocationCode,
              name: fee.deliveryLocationName,
              address: fee.deliveryAddress ?? '',
              quantity: String(fee.quantity),
              targetFeeAmount:
                fee.targetFeeAmount != null
                  ? asMoney(fee.targetFeeAmount)
                  : null,
              counterFeeAmount:
                fee.counterFeeAmount != null
                  ? asMoney(fee.counterFeeAmount)
                  : null,
            }),
          ),
        },
      ]),
    );
    for (const latest of latestNegotiationByLine.values()) {
      latest.supplierResponse = responseByNegotiation.get(latest.id) ?? null;
    }
    const historyAsc = [...negotiationRows].reverse();
    const roundCounterByLine = new Map<string, number>();
    const negotiationHistory = historyAsc.map((neg) => {
      const roundNumber =
        (roundCounterByLine.get(neg.sourcingEventLineId) ?? 0) + 1;
      roundCounterByLine.set(neg.sourcingEventLineId, roundNumber);
      return {
        id: neg.id,
        roundNumber,
        sourcingEventLineId: neg.sourcingEventLineId,
        targetUnitPrice:
          neg.targetUnitPrice != null ? asMoney(neg.targetUnitPrice) : null,
        currentUnitPrice:
          neg.currentUnitPrice != null ? asMoney(neg.currentUnitPrice) : null,
        note: neg.note,
        createdByUserId: neg.createdByUserId,
        createdAt: neg.createdAt,
        deliveryFeeTargets: (negFeesByNegotiation.get(neg.id) ?? []).map(
          (fee) => ({
            deliveryLocationId: fee.deliveryLocationId,
            code: fee.deliveryLocationCode,
            name: fee.deliveryLocationName,
            address: fee.deliveryAddress ?? '',
            quantity: String(fee.quantity),
            currentFeeAmount:
              fee.currentFeeAmount != null
                ? asMoney(fee.currentFeeAmount)
                : null,
            targetFeeAmount: asMoney(fee.targetFeeAmount),
          }),
        ),
        supplierResponse: responseByNegotiation.get(neg.id) ?? null,
      };
    });
    const latestNegotiationAt = negotiationRows[0]?.createdAt ?? null;
    const termRevisions = await this.termRevisions.find({
      where: { supplierQuotationId: quote.id },
      order: { createdAt: 'ASC' },
    });
    return {
      ...quote,
      responseStartAt: event?.responseStartAt ?? null,
      responseDeadline: event?.responseDeadline ?? null,
      sourcingEventStatus: event?.status ?? null,
      cancelledAt: event?.cancelledAt ?? null,
      cancellationSupplierMessage: event?.cancellationSupplierMessage ?? null,
      cancellationPendingApproval:
        event?.cancellationApprovalStatus === 'pending',
      paymentTerms: event?.paymentTermsSnapshot ?? null,
      deliveryTerms: event?.deliveryTermsSnapshot ?? null,
      paymentTermsResponse: quote.paymentTermsResponse ?? null,
      deliveryTermsResponse: quote.deliveryTermsResponse ?? null,
      termRevisions,
      totalAmount: asMoney(quote.totalAmount),
      negotiationStatus:
        quote.negotiationStatus ??
        this.deriveNegotiationStatus(
          quote,
          negotiationRows,
          new Set(responseByNegotiation.keys()),
        ),
      latestNegotiationAt: latestNegotiationAt
        ? new Date(latestNegotiationAt).toISOString()
        : null,
      negotiationHistory,
      lines: this.mapLines(lines).map((row, i) => ({ ...row, ...enriched[i] })),
    };
  }

  private async resolveEventLines(
    quote: SupplierQuotation,
    lineIds: string[],
  ): Promise<SourcingEventLine[]> {
    if (new Set(lineIds).size !== lineIds.length) {
      throw new BadRequestException('Duplicate sourcing event line');
    }
    const eventLines = await this.eventLines.find({
      where: {
        tenantId: quote.buyerTenantId,
        sourcingEventId: quote.sourcingEventId,
        id: In(lineIds),
      },
    });
    if (eventLines.length !== lineIds.length) {
      throw new BadRequestException('Sourcing event line not found');
    }
    return eventLines;
  }

  /** Allocations (delivery points) allowed for fee entry, per event line. */
  private async allocationsByEventLine(
    buyerTenantId: string,
    eventLines: SourcingEventLine[],
  ): Promise<
    Map<string, Map<string, PurchaseRequisitionLineDeliveryAllocation>>
  > {
    const prLineIds = eventLines
      .map((l) => l.purchaseRequisitionLineId)
      .filter((v): v is string => Boolean(v));
    const allocations = prLineIds.length
      ? await this.dataSource
          .getRepository(PurchaseRequisitionLineDeliveryAllocation)
          .find({ where: { purchaseRequisitionLineId: In(prLineIds) } })
      : [];
    const byEventLine = new Map<
      string,
      Map<string, PurchaseRequisitionLineDeliveryAllocation>
    >();
    for (const eventLine of eventLines) {
      const byLocation = new Map<
        string,
        PurchaseRequisitionLineDeliveryAllocation
      >();
      if (eventLine.purchaseRequisitionLineId) {
        for (const a of allocations) {
          if (
            a.purchaseRequisitionLineId === eventLine.purchaseRequisitionLineId
          ) {
            byLocation.set(a.deliveryLocationId, a);
          }
        }
      }
      byEventLine.set(eventLine.id, byLocation);
    }
    void buyerTenantId;
    return byEventLine;
  }

  private validateDeliveryFees(
    lines: {
      sourcingEventLineId: string;
      deliveryFees?: { deliveryLocationId: string; feeAmount: string }[];
    }[],
    allowedByEventLine: Map<
      string,
      Map<string, PurchaseRequisitionLineDeliveryAllocation>
    >,
  ): void {
    for (const line of lines) {
      const seen = new Set<string>();
      for (const fee of line.deliveryFees ?? []) {
        if (seen.has(fee.deliveryLocationId)) {
          throw new BadRequestException(
            'Duplicate delivery fee for the same delivery point on a line',
          );
        }
        seen.add(fee.deliveryLocationId);
        if (
          !allowedByEventLine
            .get(line.sourcingEventLineId)
            ?.has(fee.deliveryLocationId)
        ) {
          throw new BadRequestException(
            'Delivery fee point is not an allocated delivery point for this line',
          );
        }
        parseMoney(fee.feeAmount, 'feeAmount');
      }
    }
  }

  private async saveLineDeliveryFees(
    manager: EntityManager,
    tenantId: string,
    buyerTenantId: string,
    quotationLineId: string,
    fees: { deliveryLocationId: string; feeAmount: string }[] | undefined,
    allocationsByLocation:
      Map<string, PurchaseRequisitionLineDeliveryAllocation> | undefined,
  ): Promise<void> {
    const feeRepo = manager.getRepository(SupplierQuotationLineDeliveryFee);
    await feeRepo.delete({ supplierQuotationLineId: quotationLineId });
    if (!fees?.length) return;
    const locationRepo = manager.getRepository(DeliveryLocation);
    for (const fee of fees) {
      const allocation = allocationsByLocation?.get(fee.deliveryLocationId);
      const live = allocation
        ? null
        : await locationRepo.findOne({
            where: { id: fee.deliveryLocationId, tenantId: buyerTenantId },
          });
      await feeRepo.save(
        feeRepo.create({
          tenantId,
          supplierQuotationLineId: quotationLineId,
          deliveryLocationId: fee.deliveryLocationId,
          deliveryLocationCode:
            allocation?.deliveryLocationCode ?? live?.code ?? null,
          deliveryLocationName:
            allocation?.deliveryLocationName ?? live?.name ?? null,
          deliveryAddress:
            allocation?.deliveryAddress ??
            (live
              ? [
                  live.addressLine1,
                  live.addressLine2,
                  live.city,
                  live.postalCode,
                  live.country,
                ]
                  .filter(Boolean)
                  .join(', ')
              : null),
          quantity: allocation ? String(allocation.quantity) : '0.0000',
          feeAmount: parseMoney(fee.feeAmount, 'feeAmount'),
        }),
      );
    }
  }

  private computeTotals(
    lines: {
      unitPrice: string;
      quantity?: string;
      taxAmount?: string;
      lineTotal?: string;
      deliveryFees?: { feeAmount: string }[];
    }[],
  ) {
    const lineTotals = lines.map((line) =>
      computeQuoteLineTotal({
        unitPrice: line.unitPrice,
        quantity: line.quantity,
        taxAmount: line.taxAmount,
        lineTotal: line.lineTotal,
      }),
    );
    const feesTotal = lines.reduce(
      (sum, line) =>
        addMoney(
          sum,
          (line.deliveryFees ?? []).reduce(
            (acc, fee) => addMoney(acc, parseMoney(fee.feeAmount, 'feeAmount')),
            '0.00',
          ),
        ),
      '0.00',
    );
    const totalAmount = addMoney(
      lineTotals.reduce((acc, value) => addMoney(acc, value), '0.00'),
      feesTotal,
    );
    return { lineTotals, totalAmount };
  }

  async listMine(user: RequestUser) {
    const supplierTenantId = this.requireSupplier(user);
    const rows = await this.quotations.find({
      where: { supplierTenantId },
      order: { updatedAt: 'DESC' },
      take: 100,
    });
    // Enrich each row with its RFQ identity (code/title), the PR
    // documents the RFQ lines reference, and whether the required
    // term responses are already present — the supplier list uses
    // this to show which RFQ a quotation belongs to and to avoid a
    // blind quick-submit that the backend would reject.
    const eventIds = [...new Set(rows.map((r) => r.sourcingEventId))];
    const events = eventIds.length
      ? await this.events.find({
          where: { id: In(eventIds) },
          select: [
            'id',
            'documentNumber',
            'title',
            'paymentTermsSnapshot',
            'deliveryTermsSnapshot',
          ],
        })
      : [];
    const eventById = new Map(events.map((e) => [e.id, e]));
    const eventLines = eventIds.length
      ? await this.eventLines.find({
          where: { sourcingEventId: In(eventIds) },
          select: ['sourcingEventId', 'purchaseRequisitionId'],
        })
      : [];
    const prIds = [
      ...new Set(
        eventLines
          .map((l) => l.purchaseRequisitionId)
          .filter((v): v is string => Boolean(v)),
      ),
    ];
    const prs = prIds.length
      ? ((await this.dataSource.getRepository('purchase_requisitions').find({
          where: { id: In(prIds) },
          select: ['id', 'documentNumber'],
        })) as Array<{ id: string; documentNumber: string }>)
      : [];
    const prNumberById = new Map(prs.map((pr) => [pr.id, pr.documentNumber]));
    const prRefsByEvent = new Map<string, string[]>();
    for (const line of eventLines) {
      const num = prNumberById.get(line.purchaseRequisitionId);
      if (!num) continue;
      const list = prRefsByEvent.get(line.sourcingEventId) ?? [];
      if (!list.includes(num)) list.push(num);
      prRefsByEvent.set(line.sourcingEventId, list);
    }
    const responseStatus = (
      resp: Record<string, unknown> | null | undefined,
    ): string | null =>
      resp && typeof resp.status === 'string' ? resp.status : null;
    const snapshotRequired = (snap: unknown): boolean =>
      Boolean(
        snap &&
        typeof snap === 'object' &&
        (snap as { isRequired?: unknown }).isRequired,
      );
    return rows.map((row) => {
      const event = eventById.get(row.sourcingEventId);
      return {
        id: row.id,
        documentNumber: row.documentNumber,
        sourcingEventId: row.sourcingEventId,
        sourcingEventDocumentNumber: event?.documentNumber ?? null,
        sourcingEventTitle: event?.title ?? null,
        sourcePrDocumentNumbers: prRefsByEvent.get(row.sourcingEventId) ?? [],
        paymentTermsRequired: snapshotRequired(event?.paymentTermsSnapshot),
        deliveryTermsRequired: snapshotRequired(event?.deliveryTermsSnapshot),
        paymentTermsResponseStatus: responseStatus(row.paymentTermsResponse),
        deliveryTermsResponseStatus: responseStatus(row.deliveryTermsResponse),
        sourcingEventSupplierInvitationId:
          row.sourcingEventSupplierInvitationId,
        status: row.status,
        negotiationStatus: row.negotiationStatus ?? 'none',
        buyerDecision: row.buyerDecision,
        totalAmount: asMoney(row.totalAmount),
        revisionNumber: row.revisionNumber,
        updatedAt: row.updatedAt,
      };
    });
  }

  async create(dto: CreateSupplierQuotationDto, user: RequestUser) {
    const supplierTenantId = this.requireSupplier(user);

    const invitation = await this.invitations.findOne({
      where: {
        id: dto.sourcingEventSupplierInvitationId,
        supplierTenantId,
      },
    });
    if (!invitation) throw new NotFoundException('Invitation not found');
    if (invitation.status !== 'accepted') {
      throw new BadRequestException(
        'Invitation must be accepted before quoting',
      );
    }
    await this.assertEventMutableForMutation(invitation.sourcingEventId);

    const existingActive = await this.quotations.findOne({
      where: {
        sourcingEventSupplierInvitationId: invitation.id,
        status: In(['draft', 'submitted']),
      },
    });
    if (existingActive) {
      // A live quotation for this invitation already exists: resume
      // it instead of dead-ending the supplier. A draft absorbs the
      // submitted prices; a submitted quotation is returned as-is
      // so the client can open/revise it through the normal flow.
      if (existingActive.status === 'draft') {
        return this.updateDraft(
          existingActive.id,
          {
            currency: dto.currency,
            validityDate: dto.validityDate,
            leadTimeDays: dto.leadTimeDays,
            lines: dto.lines,
            paymentTermsResponse: dto.paymentTermsResponse,
            deliveryTermsResponse: dto.deliveryTermsResponse,
          },
          user,
        );
      }
      return this.get(existingActive.id, user);
    }

    const event = await this.events.findOne({
      where: { id: invitation.sourcingEventId, tenantId: invitation.tenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    if (event.status !== 'draft' && event.status !== 'sent') {
      throw new BadRequestException(
        'Sourcing event is not open for quotations',
      );
    }
    this.assertQuotationWindowOpen(event);

    const paymentTermsResponse =
      await this.procurementTerms.buildPaymentTermResponse(
        (event.paymentTermsSnapshot ?? null) as
          PaymentTermSnapshot | PaymentTermsSnapshot | null,
        dto.paymentTermsResponse,
        invitation.tenantId,
      );
    const deliveryTermsResponse =
      await this.procurementTerms.buildDeliveryTermResponse(
        (event.deliveryTermsSnapshot ?? null) as
          DeliveryTermSnapshot | DeliveryTermsSnapshot | null,
        dto.deliveryTermsResponse,
        invitation.tenantId,
      );

    const eventLines = await this.resolveEventLines(
      {
        buyerTenantId: invitation.tenantId,
        sourcingEventId: event.id,
      } as SupplierQuotation,
      dto.lines.map((l) => l.sourcingEventLineId),
    );
    const allowedFees = await this.allocationsByEventLine(
      invitation.tenantId,
      eventLines,
    );
    this.validateDeliveryFees(dto.lines, allowedFees);

    // Document numbers are unique per buyer tenant, so the sequence
    // is scoped to the invitation's buyer tenant — not the supplier's.
    // Skip numbers already taken (legacy per-supplier sequences may
    // have produced colliding numbers for this buyer).
    let seq = await this.sequences.next(user, 'supplier_quotation', {
      tenantId: invitation.tenantId,
      allowCrossTenant: true,
    });
    let documentNumber = `QT-${String(seq.value).padStart(6, '0')}`;
    while (
      await this.quotations.exists({
        where: {
          buyerTenantId: invitation.tenantId,
          documentNumber,
        },
      })
    ) {
      seq = await this.sequences.next(user, 'supplier_quotation', {
        tenantId: invitation.tenantId,
        allowCrossTenant: true,
      });
      documentNumber = `QT-${String(seq.value).padStart(6, '0')}`;
    }
    const { lineTotals, totalAmount } = this.computeTotals(dto.lines);

    const createdId = await this.dataSource.transaction(async (manager) => {
      const quoteRepo = manager.getRepository(SupplierQuotation);
      const quote = await quoteRepo.save(
        quoteRepo.create({
          buyerTenantId: invitation.tenantId,
          supplierTenantId,
          sourcingEventId: event.id,
          sourcingEventSupplierInvitationId: invitation.id,
          documentNumber,
          status: 'draft',
          currency: (dto.currency ?? 'VND').toUpperCase(),
          validityDate: dto.validityDate,
          leadTimeDays: dto.leadTimeDays ?? null,
          paymentTermsResponse,
          deliveryTermsResponse,
          totalAmount: asMoney(totalAmount),
          submitIdempotencyKey: null,
          submittedAt: null,
          revisionNumber: 0,
          createdByUserId: user.sub,
        }),
      );

      const lineRepo = manager.getRepository(SupplierQuotationLine);
      for (let i = 0; i < dto.lines.length; i += 1) {
        const input = dto.lines[i];
        const savedLine = await lineRepo.save(
          lineRepo.create({
            tenantId: supplierTenantId,
            supplierQuotationId: quote.id,
            sourcingEventLineId: input.sourcingEventLineId,
            quantity: input.quantity ?? '1.0000',
            unitPrice: parseMoney(input.unitPrice, 'unitPrice'),
            taxAmount: parseMoney(input.taxAmount ?? '0.00', 'taxAmount'),
            lineTotal: lineTotals[i],
            neededByDate: input.neededByDate?.slice(0, 10) ?? null,
            expectedDeliveryDate:
              input.expectedDeliveryDate?.slice(0, 10) ?? null,
          }),
        );
        await this.saveLineDeliveryFees(
          manager,
          supplierTenantId,
          invitation.tenantId,
          savedLine.id,
          input.deliveryFees,
          allowedFees.get(input.sourcingEventLineId),
        );
      }

      await this.audit.log({
        tenantId: supplierTenantId,
        actorUserId: user.sub,
        action: 'supplier_quotation.created',
        resourceType: 'supplier_quotation',
        resourceId: quote.id,
      });

      return quote.id;
    });

    // Inherit requirement results this supplier already submitted on
    // an earlier quotation for the same RFQ: only the price is
    // re-quoted on a fresh quotation, requirements are not resent.
    const createdQuote = await this.quotations.findOne({
      where: { id: createdId },
    });
    if (createdQuote) {
      await this.rfqRequirements.carryOverSubmittedRequirementResponses(
        createdQuote,
      );
    }
    return this.get(createdId, user);
  }

  async get(id: string, user: RequestUser) {
    const quote = await this.loadQuoteForUser(id, user);
    return this.mapQuoteResponse(quote);
  }

  /**
   * Unit prices the supplier agreed to (accepted the buyer target
   * in their latest negotiation response for that line) are locked:
   * they cannot be re-quoted at a different price ever after.
   */
  private async agreedUnitPriceByLine(
    quotationId: string,
  ): Promise<Map<string, string>> {
    const negotiationRows = await this.negotiations.find({
      where: { supplierQuotationId: quotationId },
      order: { createdAt: 'DESC' },
    });
    if (!negotiationRows.length) return new Map();
    const responses = await this.negotiationResponses.find({
      where: { negotiationId: In(negotiationRows.map((n) => n.id)) },
    });
    const responseByNegotiation = new Map(
      responses.map((r) => [r.negotiationId, r]),
    );
    const locked = new Map<string, string>();
    const seen = new Set<string>();
    for (const neg of negotiationRows) {
      if (seen.has(neg.sourcingEventLineId)) continue;
      seen.add(neg.sourcingEventLineId);
      const resp = responseByNegotiation.get(neg.id);
      if (resp?.acceptedTarget && neg.targetUnitPrice != null) {
        locked.set(neg.sourcingEventLineId, asMoney(neg.targetUnitPrice));
      }
    }
    return locked;
  }

  private async assertAgreedUnitPricesLocked(
    quotationId: string,
    lines: { sourcingEventLineId: string; unitPrice: string }[],
  ): Promise<void> {
    const locked = await this.agreedUnitPriceByLine(quotationId);
    if (!locked.size) return;
    for (const line of lines) {
      const agreed = locked.get(line.sourcingEventLineId);
      if (agreed && parseMoney(line.unitPrice, 'unitPrice') !== agreed) {
        throw new BadRequestException(
          `Unit price for an agreed item is locked at ${agreed} and cannot be re-quoted`,
        );
      }
    }
  }

  async updateDraft(
    id: string,
    dto: UpdateSupplierQuotationDto,
    user: RequestUser,
  ) {
    const supplierTenantId = this.requireSupplier(user);
    const quote = await this.quotations.findOne({
      where: { id, supplierTenantId },
    });
    if (!quote) throw new NotFoundException('Quotation not found');
    if (quote.status !== 'draft') {
      throw new BadRequestException('Only draft quotations can be updated');
    }
    await this.assertEventMutableForMutation(quote.sourcingEventId);

    const event = await this.events.findOne({
      where: { id: quote.sourcingEventId, tenantId: quote.buyerTenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    this.assertQuotationWindowOpen(event);

    if (dto.currency != null) quote.currency = dto.currency.toUpperCase();
    if (dto.validityDate != null) quote.validityDate = dto.validityDate;
    if (dto.leadTimeDays !== undefined) quote.leadTimeDays = dto.leadTimeDays;
    if (dto.paymentTermsResponse !== undefined) {
      quote.paymentTermsResponse =
        await this.procurementTerms.buildPaymentTermResponse(
          (event.paymentTermsSnapshot ?? null) as
            PaymentTermSnapshot | PaymentTermsSnapshot | null,
          dto.paymentTermsResponse,
          quote.buyerTenantId,
        );
    }
    if (dto.deliveryTermsResponse !== undefined) {
      quote.deliveryTermsResponse =
        await this.procurementTerms.buildDeliveryTermResponse(
          (event.deliveryTermsSnapshot ?? null) as
            DeliveryTermSnapshot | DeliveryTermsSnapshot | null,
          dto.deliveryTermsResponse,
          quote.buyerTenantId,
        );
    }

    let lineTotals: string[] | null = null;
    let normalizedLines = dto.lines;
    let allowedFees = new Map<
      string,
      Map<string, PurchaseRequisitionLineDeliveryAllocation>
    >();
    if (dto.lines != null) {
      const eventLines = await this.resolveEventLines(
        quote,
        dto.lines.map((l) => l.sourcingEventLineId),
      );
      allowedFees = await this.allocationsByEventLine(
        quote.buyerTenantId,
        eventLines,
      );
      // Preserve previously recorded fees when the client omits them.
      const existingLines = await this.quoteLines.find({
        where: { supplierQuotationId: quote.id },
      });
      const existingFees = existingLines.length
        ? await this.dataSource
            .getRepository(SupplierQuotationLineDeliveryFee)
            .find({
              where: {
                supplierQuotationLineId: In(existingLines.map((l) => l.id)),
              },
            })
        : [];
      const existingFeesByEventLine = new Map<
        string,
        SupplierQuotationLineDeliveryFee[]
      >();
      for (const fee of existingFees) {
        const source = existingLines.find(
          (l) => l.id === fee.supplierQuotationLineId,
        );
        if (!source) continue;
        const list =
          existingFeesByEventLine.get(source.sourcingEventLineId) ?? [];
        list.push(fee);
        existingFeesByEventLine.set(source.sourcingEventLineId, list);
      }
      normalizedLines = dto.lines.map((input) => ({
        ...input,
        deliveryFees:
          input.deliveryFees ??
          (existingFeesByEventLine.get(input.sourcingEventLineId) ?? []).map(
            (fee) => ({
              deliveryLocationId: fee.deliveryLocationId,
              feeAmount: String(fee.feeAmount),
            }),
          ),
      }));
      this.validateDeliveryFees(normalizedLines, allowedFees);
      await this.assertAgreedUnitPricesLocked(quote.id, normalizedLines);
      const computed = this.computeTotals(normalizedLines);
      lineTotals = computed.lineTotals;
      quote.totalAmount = asMoney(computed.totalAmount);
    }

    await this.dataSource.transaction(async (manager) => {
      const quoteRepo = manager.getRepository(SupplierQuotation);
      await quoteRepo.save(quote);

      if (dto.lines != null && lineTotals) {
        const lineRepo = manager.getRepository(SupplierQuotationLine);
        const awardLineRepo = manager.getRepository(SourcingEventAwardLine);
        const existing = await lineRepo.find({
          where: { supplierQuotationId: quote.id },
        });
        const byEventLine = new Map(
          existing.map((line) => [line.sourcingEventLineId, line]),
        );

        for (let i = 0; i < normalizedLines!.length; i += 1) {
          const input = normalizedLines![i];
          const prior = byEventLine.get(input.sourcingEventLineId);
          const payload = {
            quantity: input.quantity ?? '1.0000',
            unitPrice: parseMoney(input.unitPrice, 'unitPrice'),
            taxAmount: parseMoney(input.taxAmount ?? '0.00', 'taxAmount'),
            lineTotal: lineTotals[i],
            neededByDate:
              input.neededByDate?.slice(0, 10) ?? prior?.neededByDate ?? null,
            expectedDeliveryDate:
              input.expectedDeliveryDate?.slice(0, 10) ??
              prior?.expectedDeliveryDate ??
              null,
          };
          let savedLineId: string;
          if (prior) {
            Object.assign(prior, payload);
            await lineRepo.save(prior);
            savedLineId = prior.id;
            byEventLine.delete(input.sourcingEventLineId);
          } else {
            const createdLine = await lineRepo.save(
              lineRepo.create({
                tenantId: supplierTenantId,
                supplierQuotationId: quote.id,
                sourcingEventLineId: input.sourcingEventLineId,
                ...payload,
              }),
            );
            savedLineId = createdLine.id;
          }
          await this.saveLineDeliveryFees(
            manager,
            supplierTenantId,
            quote.buyerTenantId,
            savedLineId,
            input.deliveryFees,
            allowedFees.get(input.sourcingEventLineId),
          );
        }

        for (const orphan of byEventLine.values()) {
          const awardRefs = await awardLineRepo.count({
            where: { supplierQuotationLineId: orphan.id },
          });
          if (awardRefs > 0) continue;
          await lineRepo.delete({ id: orphan.id });
        }
      }

      await this.audit.log({
        tenantId: supplierTenantId,
        actorUserId: user.sub,
        action: 'supplier_quotation.updated',
        resourceType: 'supplier_quotation',
        resourceId: quote.id,
      });
    });

    return this.get(id, user);
  }

  async revise(id: string, user: RequestUser) {
    const supplierTenantId = this.requireSupplier(user);
    const quote = await this.quotations.findOne({
      where: { id, supplierTenantId },
    });
    if (!quote) throw new NotFoundException('Quotation not found');
    if (quote.status !== 'submitted') {
      throw new BadRequestException('Only submitted quotations can be revised');
    }
    if (quote.buyerDecision === 'accepted') {
      throw new BadRequestException(
        'Quotation already accepted by the buyer — prices are locked',
      );
    }
    await this.assertEventMutableForMutation(quote.sourcingEventId);
    // Prices under negotiation are locked: the supplier must first
    // respond to every pending negotiation round (accept or counter
    // via the negotiation panel) before revising the quotation.
    if (quote.submittedAt) {
      const submittedAt = new Date(quote.submittedAt).getTime();
      const pendingNegotiations = (
        await this.negotiations.find({
          where: { supplierQuotationId: quote.id },
          order: { createdAt: 'DESC' },
        })
      ).filter((n) => new Date(n.createdAt).getTime() > submittedAt);
      for (const negotiation of pendingNegotiations) {
        const response = await this.negotiationResponses.findOne({
          where: { negotiationId: negotiation.id },
        });
        if (!response) {
          throw new BadRequestException(
            'Quotation is under negotiation — respond to the negotiation before revising prices',
          );
        }
      }
    }

    const event = await this.events.findOne({
      where: { id: quote.sourcingEventId, tenantId: quote.buyerTenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    this.assertQuotationWindowOpen(event);

    quote.status = 'draft';
    quote.submitIdempotencyKey = null;
    await this.quotations.save(quote);

    await this.audit.log({
      tenantId: supplierTenantId,
      actorUserId: user.sub,
      action: 'supplier_quotation.revised',
      resourceType: 'supplier_quotation',
      resourceId: quote.id,
      metadata: { revisionNumber: quote.revisionNumber },
    });

    await this.syncNegotiationStatus(quote);
    return this.get(id, user);
  }

  private assertQuotationWindowOpen(event: SourcingEvent) {
    const now = new Date();
    if (event.responseStartAt && now < new Date(event.responseStartAt)) {
      throw new BadRequestException(
        'QUOTATION_WINDOW_NOT_STARTED: quotation window has not started yet',
      );
    }
    if (now > new Date(event.responseDeadline)) {
      throw new BadRequestException('Response deadline has passed');
    }
  }

  private async snapshotVersion(
    manager: EntityManager,
    quote: SupplierQuotation,
    lines: SupplierQuotationLine[],
    versionNumber: number,
    submittedByUserId: string,
    submittedAt: Date,
  ) {
    const versionRepo = manager.getRepository(SupplierQuotationVersion);
    const version = await versionRepo.save(
      versionRepo.create({
        supplierQuotationId: quote.id,
        versionNumber,
        currency: quote.currency,
        validityDate: quote.validityDate,
        leadTimeDays: quote.leadTimeDays,
        totalAmount: asMoney(quote.totalAmount),
        submittedAt,
        submittedByUserId,
      }),
    );
    const versionLineRepo = manager.getRepository(SupplierQuotationVersionLine);
    for (const line of lines) {
      await versionLineRepo.save(
        versionLineRepo.create({
          supplierQuotationVersionId: version.id,
          sourcingEventLineId: line.sourcingEventLineId,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          taxAmount: line.taxAmount,
          lineTotal: line.lineTotal,
          neededByDate: line.neededByDate ?? null,
          expectedDeliveryDate: line.expectedDeliveryDate ?? null,
        }),
      );
    }
  }

  /**
   * Buyer enters a quotation on behalf of the invited supplier. The
   * regular supplier create/update pipeline runs under a synthetic
   * supplier actor scoped to the invitation's supplier tenant, so all
   * window/terms/needed-by validations apply identically; the audit
   * trail keeps the real buyer actor via the synthetic user's sub.
   */
  async createOnBehalf(dto: CreateSupplierQuotationDto, user: RequestUser) {
    const buyerTenantId = this.requireBuyer(user);
    const invitation = await this.invitations.findOne({
      where: {
        id: dto.sourcingEventSupplierInvitationId,
        tenantId: buyerTenantId,
      },
    });
    if (!invitation) throw new NotFoundException('Invitation not found');
    if (invitation.status === 'declined' || invitation.status === 'revoked') {
      throw new BadRequestException(
        'Cannot enter a quotation for a declined or revoked invitation',
      );
    }
    await this.assertEventMutableForMutation(invitation.sourcingEventId);
    if (invitation.status === 'pending') {
      // Buyer is recording the supplier's quote on their behalf: mark
      // the invitation accepted (respondedBy stays null = on-behalf).
      invitation.status = 'accepted';
      invitation.respondedAt = new Date();
      invitation.respondedByUserId = null;
      await this.invitations.save(invitation);
    }
    const synthetic: RequestUser = {
      sub: user.sub,
      email: user.email,
      role: 'supplier',
      tenantId: invitation.supplierTenantId,
      supplierPortalRole: null,
    };
    const created = await this.create(dto, synthetic);
    await this.audit.log({
      tenantId: buyerTenantId,
      actorUserId: user.sub,
      action: 'supplier_quotation.created_on_behalf',
      resourceType: 'supplier_quotation',
      resourceId: created.id,
      metadata: {
        invitationId: invitation.id,
        supplierTenantId: invitation.supplierTenantId,
      },
    });
    return created;
  }

  async updateOnBehalf(
    id: string,
    dto: UpdateSupplierQuotationDto,
    user: RequestUser,
  ) {
    const buyerTenantId = this.requireBuyer(user);
    const quote = await this.quotations.findOne({
      where: { id, buyerTenantId },
    });
    if (!quote) throw new NotFoundException('Quotation not found');
    const synthetic: RequestUser = {
      sub: user.sub,
      email: user.email,
      role: 'supplier',
      tenantId: quote.supplierTenantId,
      supplierPortalRole: null,
    };
    const updated = await this.updateDraft(id, dto, synthetic);
    await this.audit.log({
      tenantId: buyerTenantId,
      actorUserId: user.sub,
      action: 'supplier_quotation.updated_on_behalf',
      resourceType: 'supplier_quotation',
      resourceId: id,
      metadata: { supplierTenantId: quote.supplierTenantId },
    });
    return updated;
  }

  /** Synthetic supplier actor for on-behalf pipelines (see createOnBehalf). */
  private syntheticSupplierFor(
    quote: SupplierQuotation,
    user: RequestUser,
  ): RequestUser {
    return {
      sub: user.sub,
      email: user.email,
      role: 'supplier',
      tenantId: quote.supplierTenantId,
      supplierPortalRole: null,
    };
  }

  private async loadQuoteForOnBehalf(id: string, user: RequestUser) {
    const buyerTenantId = this.requireBuyer(user);
    const quote = await this.quotations.findOne({
      where: { id, buyerTenantId },
    });
    if (!quote) throw new NotFoundException('Quotation not found');
    return { buyerTenantId, quote };
  }

  async submitOnBehalf(
    id: string,
    dto: SubmitSupplierQuotationDto,
    user: RequestUser,
  ) {
    const { buyerTenantId, quote } = await this.loadQuoteForOnBehalf(id, user);
    const submitted = await this.submit(
      id,
      dto,
      this.syntheticSupplierFor(quote, user),
    );
    await this.audit.log({
      tenantId: buyerTenantId,
      actorUserId: user.sub,
      action: 'supplier_quotation.submitted_on_behalf',
      resourceType: 'supplier_quotation',
      resourceId: id,
      metadata: { supplierTenantId: quote.supplierTenantId },
    });
    return submitted;
  }

  async respondNegotiationOnBehalf(
    id: string,
    dto: RespondNegotiationDto,
    user: RequestUser,
  ) {
    const { buyerTenantId, quote } = await this.loadQuoteForOnBehalf(id, user);
    const responded = await this.respondNegotiation(
      id,
      dto,
      this.syntheticSupplierFor(quote, user),
    );
    await this.audit.log({
      tenantId: buyerTenantId,
      actorUserId: user.sub,
      action: 'supplier_quotation.negotiation_responded_on_behalf',
      resourceType: 'supplier_quotation',
      resourceId: id,
      metadata: { supplierTenantId: quote.supplierTenantId },
    });
    return responded;
  }

  async reviseOnBehalf(id: string, user: RequestUser) {
    const { buyerTenantId, quote } = await this.loadQuoteForOnBehalf(id, user);
    const revised = await this.revise(
      id,
      this.syntheticSupplierFor(quote, user),
    );
    await this.audit.log({
      tenantId: buyerTenantId,
      actorUserId: user.sub,
      action: 'supplier_quotation.revised_on_behalf',
      resourceType: 'supplier_quotation',
      resourceId: id,
      metadata: { supplierTenantId: quote.supplierTenantId },
    });
    return revised;
  }

  async submit(id: string, dto: SubmitSupplierQuotationDto, user: RequestUser) {
    const supplierTenantId = this.requireSupplier(user);

    const quote = await this.quotations.findOne({
      where: { id, supplierTenantId },
    });
    if (!quote) throw new NotFoundException('Quotation not found');

    if (
      quote.status === 'submitted' &&
      quote.submitIdempotencyKey === dto.idempotencyKey
    ) {
      await this.syncNegotiationStatus(quote);
      return this.get(id, user);
    }
    if (quote.status !== 'draft') {
      throw new BadRequestException('Only draft quotations can be submitted');
    }
    await this.assertEventMutableForMutation(quote.sourcingEventId);

    const event = await this.events.findOne({
      where: { id: quote.sourcingEventId, tenantId: quote.buyerTenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    this.assertQuotationWindowOpen(event);

    const lines = await this.quoteLines.find({
      where: { supplierQuotationId: quote.id },
      order: { createdAt: 'ASC' },
    });
    // Supplier must declare the needed-by date on every quoted line.
    // Legacy lines created before the column existed carry null even
    // though the referenced PR line has a date (the detail API already
    // falls back to it for display) — backfill from the PR line so a
    // resubmission only needs the price, then validate.
    const neededByEventLines = await this.eventLines.find({
      where: { id: In(lines.map((l) => l.sourcingEventLineId)) },
      select: ['id', 'purchaseRequisitionLineId'],
    });
    const neededByPrLineIds = [
      ...new Set(
        neededByEventLines
          .map((l) => l.purchaseRequisitionLineId)
          .filter((v): v is string => Boolean(v)),
      ),
    ];
    const neededByPrLines = neededByPrLineIds.length
      ? ((await this.dataSource
          .getRepository('purchase_requisition_lines')
          .find({
            where: { id: In(neededByPrLineIds) },
            select: ['id', 'neededByDate'],
          })) as Array<{ id: string; neededByDate: string | null }>)
      : [];
    const prNeededById = new Map(
      neededByPrLines.map((p) => [p.id, p.neededByDate]),
    );
    const eventLineForNeededBy = new Map(
      neededByEventLines.map((l) => [l.id, l.purchaseRequisitionLineId]),
    );
    for (const line of lines) {
      if (line.neededByDate) continue;
      const prLineId = eventLineForNeededBy.get(line.sourcingEventLineId);
      const prDate = prLineId ? prNeededById.get(prLineId) : null;
      if (prDate) {
        line.neededByDate = prDate;
        await this.quoteLines.update(line.id, { neededByDate: prDate });
      }
    }
    const missingNeededBy = lines.filter((l) => !l.neededByDate);
    if (missingNeededBy.length) {
      throw new BadRequestException(
        `NEEDED_BY_DATE_REQUIRED: ${missingNeededBy
          .map((l) => l.sourcingEventLineId)
          .join(',')}`,
      );
    }
    const paymentSnapshot = (event.paymentTermsSnapshot ?? null) as
      PaymentTermSnapshot | PaymentTermsSnapshot | null;
    const deliverySnapshot = (event.deliveryTermsSnapshot ?? null) as
      DeliveryTermSnapshot | DeliveryTermsSnapshot | null;
    this.procurementTerms.assertTermResponses({
      paymentSnapshot,
      deliverySnapshot,
      paymentResponse: quote.paymentTermsResponse,
      deliveryResponse: quote.deliveryTermsResponse,
    });
    const pendingTermRevisions = await this.termRevisions.count({
      where: { supplierQuotationId: quote.id, status: 'pending' },
    });
    if (
      pendingTermRevisions > 0 &&
      (paymentSnapshot?.isRequired || deliverySnapshot?.isRequired)
    ) {
      throw new BadRequestException(
        'TERMS_NEGOTIATION_PENDING: negotiated terms are still awaiting supplier response',
      );
    }
    await this.assertAgreedUnitPricesLocked(
      quote.id,
      lines.map((l) => ({
        sourcingEventLineId: l.sourcingEventLineId,
        unitPrice: asMoney(l.unitPrice),
      })),
    );
    // RFQ item requirements: required templates/fields/attachments must be
    // complete before the quotation can be submitted (backend authoritative).
    await this.rfqRequirements.assertQuotationCanSubmit(quote, lines, user);

    const submittedAt = new Date();
    const nextVersion = quote.revisionNumber + 1;

    await this.dataSource.transaction(async (manager) => {
      await this.assertEventMutableForMutation(quote.sourcingEventId, manager);
      await this.snapshotVersion(
        manager,
        quote,
        lines,
        nextVersion,
        user.sub,
        submittedAt,
      );
      await this.rfqRequirements.lockResponses(
        manager,
        quote,
        lines,
        user.sub,
        submittedAt,
      );

      const quoteRepo = manager.getRepository(SupplierQuotation);
      quote.status = 'submitted';
      quote.revisionNumber = nextVersion;
      quote.submitIdempotencyKey = dto.idempotencyKey;
      quote.submittedAt = submittedAt;
      quote.buyerDecision = null;
      quote.buyerDecisionNote = null;
      quote.buyerDecisionAt = null;
      quote.buyerDecisionByUserId = null;
      await quoteRepo.save(quote);
    });

    await this.outbox.enqueue({
      idempotencyKey: `supplier-quotation-submit:${quote.id}:${nextVersion}`,
      eventType: 'supplier_quotation.submitted',
      payload: {
        quotationId: quote.id,
        versionNumber: nextVersion,
        sourcingEventId: quote.sourcingEventId,
        buyerTenantId: quote.buyerTenantId,
        supplierTenantId: quote.supplierTenantId,
        totalAmount: quote.totalAmount,
      },
    });

    await this.audit.log({
      tenantId: supplierTenantId,
      actorUserId: user.sub,
      action: 'supplier_quotation.submitted',
      resourceType: 'supplier_quotation',
      resourceId: quote.id,
      metadata: { versionNumber: nextVersion },
    });

    return this.get(id, user);
  }

  async withdraw(id: string, user: RequestUser) {
    const supplierTenantId = this.requireSupplier(user);
    const quote = await this.quotations.findOne({
      where: { id, supplierTenantId },
    });
    if (!quote) throw new NotFoundException('Quotation not found');
    await this.syncNegotiationStatus(quote);
    if (quote.status === 'withdrawn') return this.get(id, user);
    if (quote.status !== 'submitted') {
      throw new BadRequestException(
        'Only submitted quotations can be withdrawn',
      );
    }

    quote.status = 'withdrawn';
    await this.quotations.save(quote);

    await this.audit.log({
      tenantId: supplierTenantId,
      actorUserId: user.sub,
      action: 'supplier_quotation.withdrawn',
      resourceType: 'supplier_quotation',
      resourceId: quote.id,
    });

    return this.get(id, user);
  }

  /**
   * Buyer-facing list of quotations for one sourcing event, with full
   * line detail. Prices stay sealed until the buyer opens quotations
   * (same gate as quotation comparison): before opening, an empty
   * list with `quotationsOpenedAt: null` is returned.
   */
  async listByEvent(eventId: string, user: RequestUser) {
    const tenantId = this.requireBuyer(user);
    const event = await this.events.findOne({
      where: { id: eventId, tenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    // Drafts entered by the buyer on behalf of a supplier are visible to
    // the buyer even before quotations are opened (the buyer typed them);
    // supplier-created drafts stay sealed with the submitted quotations.
    const draftRows = await this.quotations.find({
      where: {
        sourcingEventId: eventId,
        buyerTenantId: tenantId,
        status: 'draft',
      },
      order: { createdAt: 'DESC' },
    });
    const draftCreatorIds = [
      ...new Set(draftRows.map((d) => d.createdByUserId)),
    ];
    const draftCreators = draftCreatorIds.length
      ? await this.dataSource.getRepository('users').find({
          where: { id: In(draftCreatorIds) },
          select: ['id', 'role'],
        })
      : [];
    const buyerCreatorIds = new Set(
      (draftCreators as Array<{ id: string; role: string }>)
        .filter((u) => u.role === 'buyer' || u.role === 'platform_admin')
        .map((u) => u.id),
    );
    const onBehalfDrafts = draftRows.filter((d) =>
      buyerCreatorIds.has(d.createdByUserId),
    );
    const draftQuotations = await Promise.all(
      onBehalfDrafts.map((quote) => this.mapQuoteResponse(quote)),
    );
    if (!event.quotationsOpenedAt) {
      return {
        sourcingEventId: event.id,
        quotationsOpenedAt: null,
        quotations: [],
        draftQuotations,
      };
    }
    const quotes = await this.quotations.find({
      where: {
        sourcingEventId: eventId,
        buyerTenantId: tenantId,
        status: In(['submitted', 'withdrawn', 'closed']),
      },
      order: { submittedAt: 'DESC', documentNumber: 'ASC' },
    });
    const quotations = await Promise.all(
      quotes.map((quote) => this.mapQuoteResponse(quote)),
    );
    return {
      sourcingEventId: event.id,
      quotationsOpenedAt: event.quotationsOpenedAt,
      quotations,
      draftQuotations,
    };
  }

  /**
   * Buyer deal action on a submitted quotation: accept or reject the
   * quoted price (with an optional negotiation note). Every decision
   * notifies the supplier tenant: an outbox event for downstream
   * consumers plus an in-app notification visible in the supplier
   * portal inbox immediately. The supplier can then revise and
   * resubmit, which clears the decision for the new revision.
   */
  async buyerDecision(
    id: string,
    dto: BuyerQuotationDecisionDto,
    user: RequestUser,
  ) {
    const quote = await this.loadQuoteForUser(id, user);
    if (quote.status !== 'submitted') {
      throw new BadRequestException(
        'Only submitted quotations can be accepted or rejected',
      );
    }
    if (quote.buyerDecision === 'accepted') {
      throw new BadRequestException(
        'Quotation already accepted by the buyer — decision is locked',
      );
    }
    await this.assertEventMutableForMutation(quote.sourcingEventId);
    const note = dto.note?.trim() ? dto.note.trim() : null;
    const decidedAt = new Date();
    quote.buyerDecision = dto.decision;
    if (dto.decision === 'rejected') {
      // Rejected quotations are closed on the supplier side: no
      // revise/edit on this document — the supplier must submit a
      // brand-new quotation for the same invitation.
      quote.status = 'closed';
    }
    quote.buyerDecisionNote = note;
    quote.buyerDecisionAt = decidedAt;
    quote.buyerDecisionByUserId = user.sub;
    await this.quotations.save(quote);

    const eventType = `supplier_quotation.buyer_${dto.decision}`;
    const payload: Record<string, unknown> = {
      quotationId: quote.id,
      documentNumber: quote.documentNumber,
      sourcingEventId: quote.sourcingEventId,
      buyerTenantId: quote.buyerTenantId,
      supplierTenantId: quote.supplierTenantId,
      decision: dto.decision,
      note,
      revisionNumber: quote.revisionNumber,
      totalAmount: asMoney(quote.totalAmount),
      currency: quote.currency,
    };
    await this.outbox.enqueue({
      idempotencyKey: `supplier-quotation-buyer-decision:${quote.id}:r${quote.revisionNumber}:${dto.decision}:${decidedAt.getTime()}`,
      eventType,
      payload,
    });
    await this.inbox.save(
      this.inbox.create({
        tenantId: quote.supplierTenantId,
        recipientUserId: null,
        eventType,
        title:
          dto.decision === 'accepted'
            ? `Quotation ${quote.documentNumber} accepted`
            : `Quotation ${quote.documentNumber} rejected`,
        body:
          (dto.decision === 'accepted'
            ? `The buyer accepted your quotation ${quote.documentNumber} (total ${asMoney(quote.totalAmount)} ${quote.currency}).`
            : `The buyer rejected your quotation ${quote.documentNumber} (total ${asMoney(quote.totalAmount)} ${quote.currency}). This quotation is now closed and can no longer be revised. Please submit a new quotation with your best price.`) +
          (note ? ` Buyer note: ${note}` : ''),
        payload,
        sourceOutboxId: null,
        readAt: null,
      }),
    );

    await this.audit.log({
      tenantId: quote.buyerTenantId,
      actorUserId: user.sub,
      action: `supplier_quotation.buyer_${dto.decision}`,
      resourceType: 'supplier_quotation',
      resourceId: quote.id,
      metadata: {
        decision: dto.decision,
        documentNumber: quote.documentNumber,
        supplierTenantId: quote.supplierTenantId,
        hasNote: note != null,
      },
    });

    await this.syncNegotiationStatus(quote);
    return this.get(id, user);
  }

  /**
   * Buyer negotiation round on one quoted line: propose a target
   * unit price and/or target delivery fees per delivery point. The
   * supplier is notified (outbox event + in-app inbox) and sees the
   * latest proposal per line in the quotation detail; revising and
   * resubmitting answers the negotiation with new prices.
   */
  async negotiate(
    id: string,
    dto: NegotiateSupplierQuotationDto,
    user: RequestUser,
  ) {
    const quote = await this.loadQuoteForUser(id, user);
    if (quote.status !== 'submitted') {
      throw new BadRequestException(
        'Only submitted quotations can be negotiated',
      );
    }
    if (quote.buyerDecision === 'accepted') {
      throw new BadRequestException(
        'Quotation already accepted by the buyer — prices are locked, negotiation closed',
      );
    }
    await this.assertEventMutableForMutation(quote.sourcingEventId);
    const latestNegotiation = await this.negotiations.findOne({
      where: { supplierQuotationId: quote.id },
      order: { createdAt: 'DESC' },
    });
    if (this.isNegotiating(quote, latestNegotiation?.createdAt)) {
      throw new BadRequestException(
        'Quotation is already under negotiation — wait for the supplier to resubmit a revised quotation',
      );
    }
    if (
      new Set(dto.lines.map((l) => l.sourcingEventLineId)).size !==
      dto.lines.length
    ) {
      throw new BadRequestException(
        'Duplicate sourcing event line in negotiation',
      );
    }

    const buyerTenantId = quote.buyerTenantId;
    const eventLines = await this.eventLines.find({
      where: {
        tenantId: buyerTenantId,
        sourcingEventId: quote.sourcingEventId,
        id: In(dto.lines.map((l) => l.sourcingEventLineId)),
      },
    });
    const eventLineById = new Map(eventLines.map((l) => [l.id, l]));
    if (eventLines.length !== dto.lines.length) {
      throw new BadRequestException('Sourcing event line not found');
    }
    const allowedByLine = await this.allocationsByEventLine(
      buyerTenantId,
      eventLines,
    );

    // Current supplier fees per quoted line, for snapshot context.
    const quoteLines = await this.quoteLines.find({
      where: {
        supplierQuotationId: quote.id,
        sourcingEventLineId: In(dto.lines.map((l) => l.sourcingEventLineId)),
      },
    });
    const quoteLineByEventLine = new Map(
      quoteLines.map((l) => [l.sourcingEventLineId, l]),
    );
    if (quoteLines.length !== dto.lines.length) {
      throw new BadRequestException(
        'Quotation line not found for this quotation',
      );
    }
    const currentFees = await this.dataSource
      .getRepository(SupplierQuotationLineDeliveryFee)
      .find({
        where: {
          supplierQuotationLineId: In(quoteLines.map((l) => l.id)),
        },
      });
    const currentFeeByQuoteLine = new Map<
      string,
      SupplierQuotationLineDeliveryFee[]
    >();
    for (const fee of currentFees) {
      const list = currentFeeByQuoteLine.get(fee.supplierQuotationLineId) ?? [];
      list.push(fee);
      currentFeeByQuoteLine.set(fee.supplierQuotationLineId, list);
    }

    const prepared = dto.lines.map((input) => {
      const feeTargets = input.deliveryFeeTargets ?? [];
      const hasUnitTarget =
        input.targetUnitPrice != null && input.targetUnitPrice !== '';
      if (!hasUnitTarget && feeTargets.length === 0) {
        throw new BadRequestException(
          'Provide a target unit price and/or at least one target delivery fee per negotiated item',
        );
      }
      const allocationsByLocation =
        allowedByLine.get(input.sourcingEventLineId) ?? new Map();
      const seen = new Set<string>();
      for (const fee of feeTargets) {
        if (seen.has(fee.deliveryLocationId)) {
          throw new BadRequestException(
            'Duplicate delivery fee target for the same delivery point',
          );
        }
        seen.add(fee.deliveryLocationId);
        if (!allocationsByLocation.has(fee.deliveryLocationId)) {
          throw new BadRequestException(
            'Delivery fee point is not an allocated delivery point for this line',
          );
        }
        parseMoney(fee.targetFeeAmount, 'targetFeeAmount');
      }
      return {
        input,
        feeTargets,
        targetUnitPrice: hasUnitTarget
          ? parseMoney(input.targetUnitPrice!, 'targetUnitPrice')
          : null,
        allocationsByLocation,
      };
    });

    const note = dto.note?.trim() ? dto.note.trim() : null;
    const negotiations = await this.dataSource.transaction(async (manager) => {
      const negRepo = manager.getRepository(SupplierQuotationNegotiation);
      const feeRepo = manager.getRepository(
        SupplierQuotationNegotiationDeliveryFee,
      );
      const locationRepo = manager.getRepository(DeliveryLocation);
      const savedList: SupplierQuotationNegotiation[] = [];
      for (const prep of prepared) {
        const saved = await negRepo.save(
          negRepo.create({
            tenantId: buyerTenantId,
            supplierQuotationId: quote.id,
            sourcingEventLineId: prep.input.sourcingEventLineId,
            targetUnitPrice: prep.targetUnitPrice,
            currentUnitPrice: asMoney(
              quoteLineByEventLine.get(prep.input.sourcingEventLineId)
                ?.unitPrice ?? 0,
            ),
            note,
            createdByUserId: user.sub,
          }),
        );
        savedList.push(saved);
        const quoteLine = quoteLineByEventLine.get(
          prep.input.sourcingEventLineId,
        )!;
        const currentByLocation = new Map(
          (currentFeeByQuoteLine.get(quoteLine.id) ?? []).map((f) => [
            f.deliveryLocationId,
            f,
          ]),
        );
        for (const fee of prep.feeTargets) {
          const alloc = prep.allocationsByLocation.get(fee.deliveryLocationId)!;
          const live =
            alloc.deliveryLocationCode || alloc.deliveryLocationName
              ? null
              : await locationRepo.findOne({
                  where: {
                    id: fee.deliveryLocationId,
                    tenantId: buyerTenantId,
                  },
                });
          await feeRepo.save(
            feeRepo.create({
              tenantId: buyerTenantId,
              negotiationId: saved.id,
              deliveryLocationId: fee.deliveryLocationId,
              deliveryLocationCode:
                alloc.deliveryLocationCode ?? live?.code ?? null,
              deliveryLocationName:
                alloc.deliveryLocationName ?? live?.name ?? null,
              deliveryAddress:
                alloc.deliveryAddress ??
                (live
                  ? [
                      live.addressLine1,
                      live.addressLine2,
                      live.city,
                      live.postalCode,
                      live.country,
                    ]
                      .filter(Boolean)
                      .join(', ')
                  : null),
              quantity: String(alloc.quantity),
              currentFeeAmount:
                currentByLocation.get(fee.deliveryLocationId)?.feeAmount ??
                null,
              targetFeeAmount: parseMoney(
                fee.targetFeeAmount,
                'targetFeeAmount',
              ),
            }),
          );
        }
      }
      return savedList;
    });

    const prLineIds = eventLines
      .map((l) => l.purchaseRequisitionLineId)
      .filter((v): v is string => Boolean(v));
    const prLines = prLineIds.length
      ? await this.dataSource
          .getRepository(PurchaseRequisitionLine)
          .find({ where: { id: In(prLineIds) } })
      : [];
    const prLineById = new Map(prLines.map((l) => [l.id, l]));
    const labelOf = (eventLineId: string) =>
      prLineById.get(
        eventLineById.get(eventLineId)?.purchaseRequisitionLineId ?? '',
      )?.description ?? eventLineId.slice(0, 8);

    // Commercial-term proposals for this round: new revision rows only,
    // the supplier's submitted terms are never overwritten.
    if (dto.terms?.length) {
      const latestRoundId = negotiations[negotiations.length - 1]?.id ?? null;
      const paymentAgreed = (quote.paymentTermsResponse?.agreedValue ??
        quote.paymentTermsResponse?.proposedValue ??
        quote.paymentTermsResponse?.requestedValue) as Record<
        string,
        unknown
      > | null;
      const deliveryAgreed = (quote.deliveryTermsResponse?.agreedValue ??
        quote.deliveryTermsResponse?.proposedValue ??
        quote.deliveryTermsResponse?.requestedValue) as Record<
        string,
        unknown
      > | null;
      for (const term of dto.terms) {
        let initialValue: unknown = null;
        let buyerValue: unknown = term.proposedValue;
        if (term.termType === 'payment') {
          if (term.fieldKey === 'paymentTerm') {
            initialValue = paymentAgreed;
            if (typeof term.proposedValue === 'string') {
              buyerValue = await this.procurementTerms.resolvePaymentSnapshot(
                buyerTenantId,
                term.proposedValue,
              );
            }
          } else if (term.fieldKey === 'paymentSchedule') {
            initialValue = paymentAgreed?.schedules ?? null;
            const scheds = term.proposedValue as Array<Record<string, unknown>>;
            if (!Array.isArray(scheds)) {
              throw new BadRequestException(
                'Proposed payment schedule must be an array of schedule entries',
              );
            }
            this.procurementTerms.validateScheduleSet(
              scheds,
              scheds.length === 1 ? 'single' : 'installment',
            );
            buyerValue = scheds.map((sc, i) => ({
              sequence: (sc.sequence as number | undefined) ?? i + 1,
              milestoneName: sc.milestoneName,
              paymentPercentage: parseMoney(
                String(sc.paymentPercentage),
                'paymentPercentage',
              ),
              paymentTrigger: sc.paymentTrigger,
              customTriggerDescription:
                (sc.customTriggerDescription as string | undefined) ?? null,
              dueDays: (sc.dueDays as number | undefined) ?? 0,
              remark: (sc.remark as string | undefined) ?? null,
            }));
          }
        } else {
          if (term.fieldKey === 'deliveryTerm') {
            initialValue = deliveryAgreed;
            if (typeof term.proposedValue === 'string') {
              buyerValue = await this.procurementTerms.resolveDeliverySnapshot(
                buyerTenantId,
                term.proposedValue,
              );
            }
          } else {
            initialValue = deliveryAgreed?.[term.fieldKey] ?? null;
            if (
              term.fieldKey === 'leadTimeDays' &&
              !(typeof buyerValue === 'number' && buyerValue >= 0)
            ) {
              throw new BadRequestException(
                'Proposed lead time days must be a non-negative number',
              );
            }
          }
        }
        await this.termRevisions.save(
          this.termRevisions.create({
            tenantId: buyerTenantId,
            supplierQuotationId: quote.id,
            negotiationId: latestRoundId,
            termType: term.termType as never,
            fieldKey: term.fieldKey,
            initialValue,
            supplierProposedValue: initialValue,
            buyerProposedValue: buyerValue,
            agreedValue: null,
            status: 'pending',
            remark: term.remark ?? null,
            createdBy: user.sub,
            updatedBy: user.sub,
          }),
        );
      }
    }

    const eventType = 'supplier_quotation.negotiated';
    const payload: Record<string, unknown> = {
      quotationId: quote.id,
      documentNumber: quote.documentNumber,
      sourcingEventId: quote.sourcingEventId,
      buyerTenantId: quote.buyerTenantId,
      supplierTenantId: quote.supplierTenantId,
      negotiationIds: negotiations.map((n) => n.id),
      lines: prepared.map((prep, i) => ({
        negotiationId: negotiations[i].id,
        sourcingEventLineId: prep.input.sourcingEventLineId,
        targetUnitPrice: prep.targetUnitPrice,
        deliveryFeeTargets: prep.feeTargets.map((fee) => ({
          deliveryLocationId: fee.deliveryLocationId,
          targetFeeAmount: parseMoney(fee.targetFeeAmount, 'targetFeeAmount'),
        })),
      })),
      note,
    };
    await this.outbox.enqueue({
      idempotencyKey: `supplier-quotation-negotiation:${negotiations[0].id}:b${negotiations.length}`,
      eventType,
      payload,
    });
    const proposalParts = prepared.map((prep) => {
      const parts: string[] = [];
      if (prep.targetUnitPrice != null) {
        parts.push(
          `target unit price ${prep.targetUnitPrice} ${quote.currency}`,
        );
      }
      for (const fee of prep.feeTargets) {
        const alloc = prep.allocationsByLocation.get(fee.deliveryLocationId);
        const label =
          [alloc?.deliveryLocationCode, alloc?.deliveryLocationName]
            .filter(Boolean)
            .join(' ') || fee.deliveryLocationId;
        parts.push(
          `delivery fee at ${label} target ${parseMoney(fee.targetFeeAmount, 'targetFeeAmount')} ${quote.currency}`,
        );
      }
      return `${labelOf(prep.input.sourcingEventLineId)}: ${parts.join('; ')}`;
    });
    await this.inbox.save(
      this.inbox.create({
        tenantId: quote.supplierTenantId,
        recipientUserId: null,
        eventType,
        title: `Quotation ${quote.documentNumber} — price negotiation`,
        body:
          `The buyer wants to negotiate ${quote.documentNumber}: ${proposalParts.join(' | ')}.` +
          (note ? ` Buyer note: ${note}` : '') +
          ' Please revise your quotation with your best price.',
        payload,
        sourceOutboxId: null,
        readAt: null,
      }),
    );

    await this.audit.log({
      tenantId: quote.buyerTenantId,
      actorUserId: user.sub,
      action: 'supplier_quotation.negotiated',
      resourceType: 'supplier_quotation',
      resourceId: quote.id,
      metadata: {
        negotiationIds: negotiations.map((n) => n.id),
        lineCount: prepared.length,
        feeTargetCount: prepared.reduce((n, p) => n + p.feeTargets.length, 0),
        supplierTenantId: quote.supplierTenantId,
      },
    });

    await this.syncNegotiationStatus(quote);
    return this.get(id, user);
  }

  /**
   * Supplier response to pending buyer negotiation rounds, per
   * ticked item: accept the buyer target prices as-is or counter
   * with their own unit price / delivery fees. Responses are
   * recorded as negotiation history and notify the buyer tenant.
   * The supplier then revises the quotation applying the agreed
   * prices and resubmits (which clears the negotiating state).
   */
  async respondNegotiation(
    id: string,
    dto: RespondNegotiationDto,
    user: RequestUser,
  ) {
    const supplierTenantId = this.requireSupplier(user);
    const quote = await this.quotations.findOne({
      where: { id, supplierTenantId },
    });
    if (!quote) throw new NotFoundException('Quotation not found');
    if (quote.status !== 'submitted') {
      throw new BadRequestException(
        'Only submitted quotations can respond to negotiations',
      );
    }
    await this.assertEventMutableForMutation(quote.sourcingEventId);
    if (!dto.lines.length && !dto.termDecisions?.length) {
      throw new BadRequestException(
        'Provide at least one negotiation line or term decision',
      );
    }
    if (
      new Set(dto.lines.map((l) => l.sourcingEventLineId)).size !==
      dto.lines.length
    ) {
      throw new BadRequestException(
        'Duplicate sourcing event line in negotiation response',
      );
    }

    const buyerTenantId = quote.buyerTenantId;
    const eventLines = await this.eventLines.find({
      where: {
        tenantId: buyerTenantId,
        sourcingEventId: quote.sourcingEventId,
        id: In(dto.lines.map((l) => l.sourcingEventLineId)),
      },
    });
    if (eventLines.length !== dto.lines.length) {
      throw new BadRequestException('Sourcing event line not found');
    }
    const allowedByLine = await this.allocationsByEventLine(
      buyerTenantId,
      eventLines,
    );

    const prepared: {
      input: RespondNegotiationDto['lines'][number];
      negotiation: SupplierQuotationNegotiation;
      counterUnitPrice: string | null;
      feeTargets: {
        deliveryLocationId: string;
        counterFeeAmount: string | null;
      }[];
      allocationsByLocation: Map<
        string,
        PurchaseRequisitionLineDeliveryAllocation
      >;
    }[] = [];
    for (const input of dto.lines) {
      const negotiation = await this.negotiations.findOne({
        where: {
          supplierQuotationId: quote.id,
          sourcingEventLineId: input.sourcingEventLineId,
        },
        order: { createdAt: 'DESC' },
      });
      if (!negotiation) {
        throw new BadRequestException(
          'No negotiation to respond to for this item',
        );
      }
      if (!this.isNegotiating(quote, negotiation.createdAt)) {
        throw new BadRequestException('No pending negotiation for this item');
      }
      const existingResponse = await this.negotiationResponses.findOne({
        where: { negotiationId: negotiation.id },
      });
      if (existingResponse) {
        throw new BadRequestException(
          'This item has already been responded to',
        );
      }
      const allocationsByLocation =
        allowedByLine.get(input.sourcingEventLineId) ?? new Map();
      const feeTargets = (input.deliveryFeeTargets ?? []).map((fee) => {
        const parsedFee = fee.counterFeeAmount
          ? parseMoney(fee.counterFeeAmount, 'counterFeeAmount')
          : null;
        return {
          deliveryLocationId: fee.deliveryLocationId,
          counterFeeAmount:
            !input.acceptedTarget && parsedFee && Number(parsedFee) > 0
              ? parsedFee
              : null,
        };
      });
      const seen = new Set<string>();
      for (const fee of feeTargets) {
        if (seen.has(fee.deliveryLocationId)) {
          throw new BadRequestException(
            'Duplicate delivery fee for the same delivery point',
          );
        }
        seen.add(fee.deliveryLocationId);
        if (!allocationsByLocation.has(fee.deliveryLocationId)) {
          throw new BadRequestException(
            'Delivery fee point is not an allocated delivery point for this line',
          );
        }
      }
      const parsedCounterUnit = input.counterUnitPrice
        ? parseMoney(input.counterUnitPrice, 'counterUnitPrice')
        : null;
      const counterUnitPrice =
        !input.acceptedTarget &&
        parsedCounterUnit &&
        Number(parsedCounterUnit) > 0
          ? parsedCounterUnit
          : null;
      if (
        !input.acceptedTarget &&
        counterUnitPrice == null &&
        !feeTargets.some((f) => f.counterFeeAmount != null)
      ) {
        throw new BadRequestException(
          'Enter a counter unit price and/or counter delivery fee, or accept the buyer target',
        );
      }
      prepared.push({
        input,
        negotiation,
        counterUnitPrice,
        feeTargets,
        allocationsByLocation,
      });
    }

    const note = dto.note?.trim() ? dto.note.trim() : null;
    const responses = await this.dataSource.transaction(async (manager) => {
      const respRepo = manager.getRepository(
        SupplierQuotationNegotiationResponse,
      );
      const feeRepo = manager.getRepository(
        SupplierQuotationNegotiationResponseDeliveryFee,
      );
      const locationRepo = manager.getRepository(DeliveryLocation);
      const savedList: SupplierQuotationNegotiationResponse[] = [];
      for (const prep of prepared) {
        const saved = await respRepo.save(
          respRepo.create({
            tenantId: supplierTenantId,
            negotiationId: prep.negotiation.id,
            supplierQuotationId: quote.id,
            sourcingEventLineId: prep.input.sourcingEventLineId,
            acceptedTarget: prep.input.acceptedTarget,
            counterUnitPrice: prep.counterUnitPrice,
            note,
            createdByUserId: user.sub,
          }),
        );
        savedList.push(saved);
        const buyerFees = await manager
          .getRepository(SupplierQuotationNegotiationDeliveryFee)
          .find({ where: { negotiationId: prep.negotiation.id } });
        const buyerFeeByLocation = new Map(
          buyerFees.map((f) => [f.deliveryLocationId, f]),
        );
        for (const fee of prep.feeTargets) {
          const alloc = prep.allocationsByLocation.get(fee.deliveryLocationId)!;
          const live =
            alloc.deliveryLocationCode || alloc.deliveryLocationName
              ? null
              : await locationRepo.findOne({
                  where: {
                    id: fee.deliveryLocationId,
                    tenantId: buyerTenantId,
                  },
                });
          await feeRepo.save(
            feeRepo.create({
              tenantId: supplierTenantId,
              responseId: saved.id,
              deliveryLocationId: fee.deliveryLocationId,
              deliveryLocationCode:
                alloc.deliveryLocationCode ?? live?.code ?? null,
              deliveryLocationName:
                alloc.deliveryLocationName ?? live?.name ?? null,
              deliveryAddress:
                alloc.deliveryAddress ??
                (live
                  ? [
                      live.addressLine1,
                      live.addressLine2,
                      live.city,
                      live.postalCode,
                      live.country,
                    ]
                      .filter(Boolean)
                      .join(', ')
                  : null),
              quantity: String(alloc.quantity),
              targetFeeAmount:
                buyerFeeByLocation.get(fee.deliveryLocationId)
                  ?.targetFeeAmount ?? null,
              counterFeeAmount: fee.counterFeeAmount,
            }),
          );
        }
      }
      return savedList;
    });

    const prLineIds = eventLines
      .map((l) => l.purchaseRequisitionLineId)
      .filter((v): v is string => Boolean(v));
    const prLines = prLineIds.length
      ? await this.dataSource
          .getRepository(PurchaseRequisitionLine)
          .find({ where: { id: In(prLineIds) } })
      : [];
    const prLineById = new Map(prLines.map((l) => [l.id, l]));
    const eventLineById = new Map(eventLines.map((l) => [l.id, l]));
    const labelOf = (eventLineId: string) =>
      prLineById.get(
        eventLineById.get(eventLineId)?.purchaseRequisitionLineId ?? '',
      )?.description ?? eventLineId.slice(0, 8);

    if (dto.termDecisions?.length) {
      for (const decision of dto.termDecisions) {
        const revision = await this.termRevisions.findOne({
          where: {
            id: decision.revisionId,
            supplierQuotationId: quote.id,
          },
        });
        if (!revision) {
          throw new BadRequestException(
            'Negotiated term revision not found for this quotation',
          );
        }
        if (revision.status !== 'pending') {
          throw new BadRequestException(
            'Negotiated term revision has already been decided',
          );
        }
        if (decision.accepted) {
          revision.status = 'accepted';
          revision.agreedValue = revision.buyerProposedValue;
        } else if (decision.counterValue !== undefined) {
          let counterValue = decision.counterValue;
          if (revision.fieldKey === 'paymentSchedule') {
            const scheds = decision.counterValue as Array<
              Record<string, unknown>
            >;
            if (!Array.isArray(scheds)) {
              throw new BadRequestException(
                'Counter payment schedule must be an array of schedule entries',
              );
            }
            this.procurementTerms.validateScheduleSet(
              scheds,
              scheds.length === 1 ? 'single' : 'installment',
            );
            counterValue = scheds.map((sc, i) => ({
              sequence: (sc.sequence as number | undefined) ?? i + 1,
              milestoneName: sc.milestoneName,
              paymentPercentage: parseMoney(
                String(sc.paymentPercentage),
                'paymentPercentage',
              ),
              paymentTrigger: sc.paymentTrigger,
              customTriggerDescription:
                (sc.customTriggerDescription as string | undefined) ?? null,
              dueDays: (sc.dueDays as number | undefined) ?? 0,
              remark: (sc.remark as string | undefined) ?? null,
            }));
          }
          if (
            revision.fieldKey === 'leadTimeDays' &&
            !(typeof counterValue === 'number' && counterValue >= 0)
          ) {
            throw new BadRequestException(
              'Counter lead time days must be a non-negative number',
            );
          }
          revision.status = 'countered';
          revision.supplierProposedValue = counterValue;
        } else {
          revision.status = 'rejected';
        }
        revision.updatedBy = user.sub;
        await this.termRevisions.save(revision);
      }
    }

    const eventType = 'supplier_quotation.negotiation_responded';
    const payload: Record<string, unknown> = {
      quotationId: quote.id,
      documentNumber: quote.documentNumber,
      sourcingEventId: quote.sourcingEventId,
      buyerTenantId: quote.buyerTenantId,
      supplierTenantId: quote.supplierTenantId,
      responseIds: responses.map((r) => r.id),
      lines: prepared.map((prep, i) => ({
        responseId: responses[i].id,
        sourcingEventLineId: prep.input.sourcingEventLineId,
        acceptedTarget: prep.input.acceptedTarget,
        counterUnitPrice: prep.counterUnitPrice,
        deliveryFeeTargets: prep.feeTargets,
      })),
      note,
    };
    await this.outbox.enqueue({
      idempotencyKey: `supplier-quotation-negotiation-response:${responses[0]?.id ?? quote.id}:b${responses.length}`,
      eventType,
      payload,
    });
    const responseParts = prepared.map((prep) => {
      if (prep.input.acceptedTarget) {
        return `${labelOf(prep.input.sourcingEventLineId)}: accepted buyer target`;
      }
      const parts: string[] = [];
      if (prep.counterUnitPrice != null) {
        parts.push(
          `counter unit price ${prep.counterUnitPrice} ${quote.currency}`,
        );
      }
      for (const fee of prep.feeTargets) {
        if (fee.counterFeeAmount == null) continue;
        const alloc = prep.allocationsByLocation.get(fee.deliveryLocationId);
        const label =
          [alloc?.deliveryLocationCode, alloc?.deliveryLocationName]
            .filter(Boolean)
            .join(' ') || fee.deliveryLocationId;
        parts.push(
          `delivery fee at ${label} counter ${fee.counterFeeAmount} ${quote.currency}`,
        );
      }
      return `${labelOf(prep.input.sourcingEventLineId)}: ${parts.join('; ')}`;
    });
    await this.inbox.save(
      this.inbox.create({
        tenantId: quote.buyerTenantId,
        recipientUserId: null,
        eventType,
        title: `Supplier responded to negotiation — ${quote.documentNumber}`,
        body:
          `The supplier responded to your negotiation on ${quote.documentNumber}: ${responseParts.join(' | ')}.` +
          (note ? ` Supplier note: ${note}` : ''),
        payload,
        sourceOutboxId: null,
        readAt: null,
      }),
    );

    await this.audit.log({
      tenantId: supplierTenantId,
      actorUserId: user.sub,
      action: 'supplier_quotation.negotiation_responded',
      resourceType: 'supplier_quotation',
      resourceId: quote.id,
      metadata: {
        responseIds: responses.map((r) => r.id),
        lineCount: prepared.length,
        buyerTenantId: quote.buyerTenantId,
      },
    });

    await this.syncNegotiationStatus(quote);
    return this.get(id, user);
  }

  async listVersions(id: string, user: RequestUser) {
    await this.loadQuoteForUser(id, user);
    const versions = await this.versions.find({
      where: { supplierQuotationId: id },
      order: { versionNumber: 'ASC' },
    });

    const result = [];
    for (const version of versions) {
      const lines = await this.versionLines.find({
        where: { supplierQuotationVersionId: version.id },
        order: { createdAt: 'ASC' },
      });
      result.push({
        ...version,
        totalAmount: asMoney(version.totalAmount),
        lines: lines.map((row) => ({
          ...row,
          unitPrice: asMoney(row.unitPrice),
          taxAmount: asMoney(row.taxAmount),
          lineTotal: asMoney(row.lineTotal),
        })),
      });
    }
    return result;
  }

  async listClarifications(id: string, user: RequestUser) {
    await this.loadQuoteForUser(id, user);
    return this.clarifications.find({
      where: { supplierQuotationId: id },
      order: { createdAt: 'ASC' },
    });
  }

  async addClarification(
    id: string,
    dto: CreateQuotationClarificationDto,
    user: RequestUser,
  ) {
    const quote = await this.loadQuoteForUser(id, user);
    await this.assertEventMutableForMutation(quote.sourcingEventId);

    let authorRole: 'buyer' | 'supplier';
    if (user.role === 'supplier') {
      if (quote.supplierTenantId !== user.tenantId)
        throw new ForbiddenException();
      authorRole = 'supplier';
    } else if (user.role === 'buyer' || user.role === 'platform_admin') {
      authorRole = 'buyer';
    } else {
      throw new ForbiddenException();
    }

    const saved = await this.clarifications.save(
      this.clarifications.create({
        buyerTenantId: quote.buyerTenantId,
        supplierQuotationId: quote.id,
        authorRole,
        authorUserId: user.sub,
        message: dto.message.trim(),
      }),
    );

    await this.audit.log({
      tenantId:
        authorRole === 'buyer' ? quote.buyerTenantId : quote.supplierTenantId,
      actorUserId: user.sub,
      action: 'supplier_quotation.clarification_added',
      resourceType: 'supplier_quotation',
      resourceId: quote.id,
      metadata: { clarificationId: saved.id, authorRole },
    });

    await this.outbox.enqueue({
      idempotencyKey: `supplier-quotation-clarification:${saved.id}`,
      eventType: 'supplier_quotation.clarification_posted',
      payload: {
        quotationId: quote.id,
        clarificationId: saved.id,
        authorRole,
        buyerTenantId: quote.buyerTenantId,
        supplierTenantId: quote.supplierTenantId,
      },
    });

    return saved;
  }
}
