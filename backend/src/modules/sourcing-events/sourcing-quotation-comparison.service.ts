import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { addMoney, asMoney, subMoney } from '../../common/money';
import { SourcingEventLine } from '../../database/entities/sourcing-event-line.entity';
import { SourcingEvent } from '../../database/entities/sourcing-event.entity';
import { SupplierQuotationLine } from '../../database/entities/supplier-quotation-line.entity';
import { PurchaseRequisitionLine } from '../../database/entities/purchase-requisition-line.entity';
import { SupplierQuotationVersion } from '../../database/entities/supplier-quotation-version.entity';
import { SupplierQuotationVersionLine } from '../../database/entities/supplier-quotation-version-line.entity';
import { SupplierQuotationNegotiation } from '../../database/entities/supplier-quotation-negotiation.entity';
import { SupplierQuotationNegotiationResponse } from '../../database/entities/supplier-quotation-negotiation-response.entity';
import { SupplierQuotationLineDeliveryFee } from '../../database/entities/supplier-quotation-line-delivery-fee.entity';
import { SupplierQuotationNegotiationDeliveryFee } from '../../database/entities/supplier-quotation-negotiation-delivery-fee.entity';
import { SupplierQuotationNegotiationResponseDeliveryFee } from '../../database/entities/supplier-quotation-negotiation-response-delivery-fee.entity';
import { SupplierQuotation } from '../../database/entities/supplier-quotation.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { assertTenantAccess } from '../tenants/tenant-access';
import {
  allSameCurrency,
  lowestLineTotalQuotationId,
  negotiationRoundsInOrder,
  rankByTotalAmountAsc,
  roundForSubmission,
  type ComparisonLineCell,
  type TrendNegotiationRef,
} from './quotation-comparison';
import { SourcingEvaluationService } from './sourcing-evaluation.service';

@Injectable()
export class SourcingQuotationComparisonService {
  constructor(
    @InjectRepository(SourcingEvent)
    private readonly events: Repository<SourcingEvent>,
    @InjectRepository(SourcingEventLine)
    private readonly eventLines: Repository<SourcingEventLine>,
    @InjectRepository(SupplierQuotation)
    private readonly quotations: Repository<SupplierQuotation>,
    @InjectRepository(SupplierQuotationLine)
    private readonly quoteLines: Repository<SupplierQuotationLine>,
    @InjectRepository(PurchaseRequisitionLine)
    private readonly prLines: Repository<PurchaseRequisitionLine>,
    @InjectRepository(SupplierQuotationVersion)
    private readonly versions: Repository<SupplierQuotationVersion>,
    @InjectRepository(SupplierQuotationVersionLine)
    private readonly versionLines: Repository<SupplierQuotationVersionLine>,
    @InjectRepository(SupplierQuotationNegotiation)
    private readonly negotiations: Repository<SupplierQuotationNegotiation>,
    @InjectRepository(SupplierQuotationNegotiationResponse)
    private readonly negotiationResponses: Repository<SupplierQuotationNegotiationResponse>,
    @InjectRepository(SupplierQuotationLineDeliveryFee)
    private readonly quoteLineFees: Repository<SupplierQuotationLineDeliveryFee>,
    @InjectRepository(SupplierQuotationNegotiationDeliveryFee)
    private readonly negotiationFees: Repository<SupplierQuotationNegotiationDeliveryFee>,
    @InjectRepository(SupplierQuotationNegotiationResponseDeliveryFee)
    private readonly negotiationResponseFees: Repository<SupplierQuotationNegotiationResponseDeliveryFee>,
    private readonly evaluation: SourcingEvaluationService,
  ) {}

  private requireBuyer(user: RequestUser): string {
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  private assertQuotationsOpened(event: SourcingEvent): void {
    if (!event.quotationsOpenedAt) {
      throw new ForbiddenException(
        'Quotations are not opened for comparison yet',
      );
    }
  }

  /**
   * Price-over-time series per supplier for one event line:
   * every submitted version (quoted unit price), each buyer
   * negotiation target, and each supplier response (accepted
   * target or counter price), in chronological order. Powers the
   * line chart on the quote-comparison tab. Sealed until the
   * buyer opens quotations, same gate as comparison.
   */
  async getPriceTrend(
    eventId: string,
    lineId: string | undefined,
    user: RequestUser,
  ) {
    const tenantId = this.requireBuyer(user);
    const event = await this.events.findOne({
      where: { id: eventId, tenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    this.assertQuotationsOpened(event);

    const eventLines = await this.eventLines.find({
      where: { sourcingEventId: eventId, tenantId },
      order: { createdAt: 'ASC' },
    });
    const selected = lineId
      ? eventLines.find((l) => l.id === lineId)
      : eventLines[0];
    if (lineId && !selected) {
      throw new NotFoundException('Sourcing event line not found');
    }
    if (!selected) {
      return {
        sourcingEventId: event.id,
        sourcingEventLineId: null,
        quotationsOpenedAt: event.quotationsOpenedAt,
        series: [] as never[],
      };
    }

    // Total cost is always computed against the demanded quantity
    // of the PR line: Total = Unit Price x Quantity + Shipping.
    const prLine = selected.purchaseRequisitionLineId
      ? await this.prLines.findOne({
          where: { id: selected.purchaseRequisitionLineId },
        })
      : null;
    const lineQuantity = prLine?.quantity ?? null;

    const quotes = await this.quotations.find({
      where: {
        sourcingEventId: eventId,
        buyerTenantId: tenantId,
        status: In(['submitted', 'closed']),
      },
      order: { submittedAt: 'ASC', documentNumber: 'ASC' },
    });
    const quoteIds = quotes.map((q) => q.id);
    const versions = quoteIds.length
      ? await this.versions.find({
          where: { supplierQuotationId: In(quoteIds) },
          order: { submittedAt: 'ASC', versionNumber: 'ASC' },
        })
      : [];
    const versionLines = versions.length
      ? await this.versionLines.find({
          where: {
            supplierQuotationVersionId: In(versions.map((v) => v.id)),
            sourcingEventLineId: selected.id,
          },
        })
      : [];
    const versionLineByVersion = new Map(
      versionLines.map((vl) => [vl.supplierQuotationVersionId, vl]),
    );
    const negotiations = quoteIds.length
      ? await this.negotiations.find({
          where: {
            supplierQuotationId: In(quoteIds),
            sourcingEventLineId: selected.id,
          },
          order: { createdAt: 'ASC' },
        })
      : [];
    const responses = negotiations.length
      ? await this.negotiationResponses.find({
          where: { negotiationId: In(negotiations.map((n) => n.id)) },
          order: { createdAt: 'ASC' },
        })
      : [];
    const responseByNegotiation = new Map(
      responses.map((r) => [r.negotiationId, r]),
    );

    const quoteLinesForTrend = quoteIds.length
      ? await this.quoteLines.find({
          where: {
            supplierQuotationId: In(quoteIds),
            sourcingEventLineId: selected.id,
          },
        })
      : [];
    const currentFees = quoteLinesForTrend.length
      ? await this.quoteLineFees.find({
          where: {
            supplierQuotationLineId: In(quoteLinesForTrend.map((l) => l.id)),
          },
        })
      : [];
    const currentFeesByQuote = new Map<
      string,
      SupplierQuotationLineDeliveryFee[]
    >();
    for (const fee of currentFees) {
      const ql = quoteLinesForTrend.find(
        (l) => l.id === fee.supplierQuotationLineId,
      );
      if (!ql) continue;
      const list = currentFeesByQuote.get(ql.supplierQuotationId) ?? [];
      list.push(fee);
      currentFeesByQuote.set(ql.supplierQuotationId, list);
    }
    const negotiationFeeRows = negotiations.length
      ? await this.negotiationFees.find({
          where: { negotiationId: In(negotiations.map((n) => n.id)) },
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
    const responseFeeRows = responses.length
      ? await this.negotiationResponseFees.find({
          where: { responseId: In(responses.map((r) => r.id)) },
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
    // Shipping scope for every trend point: this event line's
    // delivery fees across ALL delivery points of the line, each
    // point counted once. A point's fee for a delivery location is
    // reconstructed per location: the supplier's fee after the
    // latest response affecting that location at that time (accepted
    // target or counter), else the fee snapshot captured when the
    // negotiation was created, else (before any negotiation touched
    // the location) that first snapshot / the current fee. Target
    // and response points override the negotiated locations with
    // their target/counter amounts. This keeps one consistent scope
    // for quoted, target, accepted and counter points alike.
    const negFeeAt = (negotiationId: string, locationId: string) =>
      (negFeesByNegotiation.get(negotiationId) ?? []).find(
        (f) => f.deliveryLocationId === locationId,
      );
    const responseFeeForLocation = (
      negotiationId: string,
      locationId: string,
    ): number | null => {
      const resp = responseByNegotiation.get(negotiationId);
      if (!resp) return null;
      if (resp.acceptedTarget) {
        const target = negFeeAt(negotiationId, locationId)?.targetFeeAmount;
        return target != null ? Number(target) : null;
      }
      const respFee = (respFeesByResponse.get(resp.id) ?? []).find(
        (f) => f.deliveryLocationId === locationId,
      );
      const value =
        respFee?.counterFeeAmount ??
        respFee?.targetFeeAmount ??
        negFeeAt(negotiationId, locationId)?.currentFeeAmount ??
        null;
      return value != null ? Number(value) : null;
    };
    const feeForLocationAt = (
      quoteId: string,
      locationId: string,
      at: Date,
    ): number => {
      const latestRow = (currentFeesByQuote.get(quoteId) ?? []).find(
        (f) => f.deliveryLocationId === locationId,
      );
      const latestNum =
        latestRow?.feeAmount != null ? Number(latestRow.feeAmount) : 0;
      const affecting = negotiations.filter(
        (n) =>
          n.supplierQuotationId === quoteId &&
          negFeeAt(n.id, locationId) != null,
      );
      const atTime = new Date(at).getTime();
      for (let i = affecting.length - 1; i >= 0; i -= 1) {
        const resp = responseByNegotiation.get(affecting[i].id);
        if (resp && new Date(resp.createdAt).getTime() <= atTime) {
          return (
            responseFeeForLocation(affecting[i].id, locationId) ?? latestNum
          );
        }
      }
      for (let i = affecting.length - 1; i >= 0; i -= 1) {
        if (new Date(affecting[i].createdAt).getTime() <= atTime) {
          const current = negFeeAt(
            affecting[i].id,
            locationId,
          )?.currentFeeAmount;
          return current != null ? Number(current) : latestNum;
        }
      }
      const firstCurrent =
        affecting[0] != null
          ? negFeeAt(affecting[0].id, locationId)?.currentFeeAmount
          : null;
      return firstCurrent != null ? Number(firstCurrent) : latestNum;
    };
    const shippingAt = (
      quoteId: string,
      at: Date,
      overrides?: Map<string, number>,
    ): number => {
      const locations = new Set<string>();
      for (const f of currentFeesByQuote.get(quoteId) ?? []) {
        locations.add(f.deliveryLocationId);
      }
      for (const neg of negotiations) {
        if (neg.supplierQuotationId !== quoteId) continue;
        for (const f of negFeesByNegotiation.get(neg.id) ?? []) {
          locations.add(f.deliveryLocationId);
        }
      }
      for (const loc of overrides?.keys() ?? []) locations.add(loc);
      let sum = 0;
      for (const loc of locations) {
        sum += overrides?.get(loc) ?? feeForLocationAt(quoteId, loc, at);
      }
      return sum;
    };
    const totalFor = (
      unitPrice: string,
      quantity: string | null | undefined,
      feesTotal: number,
    ): string =>
      asMoney(Number(unitPrice) * (Number(quantity) || 1) + feesTotal);

    const series = quotes.map((quote) => {
      const points: {
        at: Date;
        kind: 'quoted' | 'target' | 'accepted' | 'counter';
        roundNumber: number | null;
        negotiationId: string | null;
        responseId: string | null;
        note: string | null;
        unitPrice: string;
        shippingCost: string;
        totalCost: string;
        versionNumber?: number;
      }[] = [];
      const quoteNegotiations = negotiations.filter(
        (n) => n.supplierQuotationId === quote.id,
      );
      const roundByNegotiation = negotiationRoundsInOrder(quoteNegotiations);
      const negRefs: TrendNegotiationRef[] = quoteNegotiations.map((n) => ({
        id: n.id,
        createdAt: n.createdAt,
        responseCreatedAt: responseByNegotiation.get(n.id)?.createdAt ?? null,
      }));
      let submissionIndex = 0;
      for (const version of versions) {
        if (version.supplierQuotationId !== quote.id) continue;
        const vl = versionLineByVersion.get(version.id);
        if (!vl) continue;
        const versionFees = shippingAt(quote.id, version.submittedAt);
        const assigned = roundForSubmission(
          negRefs,
          version.submittedAt,
          submissionIndex === 0,
        );
        submissionIndex += 1;
        points.push({
          at: version.submittedAt,
          kind: 'quoted',
          roundNumber: assigned.roundNumber,
          negotiationId: assigned.negotiationId,
          responseId: assigned.negotiationId
            ? (responseByNegotiation.get(assigned.negotiationId)?.id ?? null)
            : null,
          note: null,
          unitPrice: asMoney(vl.unitPrice),
          shippingCost: asMoney(versionFees),
          totalCost: totalFor(vl.unitPrice, lineQuantity, versionFees),
          versionNumber: version.versionNumber,
        });
      }
      for (const neg of negotiations) {
        if (neg.supplierQuotationId !== quote.id) continue;
        if (neg.targetUnitPrice != null) {
          const targetOverrides = new Map<string, number>(
            (negFeesByNegotiation.get(neg.id) ?? []).map((f) => [
              f.deliveryLocationId,
              Number(f.targetFeeAmount),
            ]),
          );
          const targetFees = shippingAt(
            quote.id,
            neg.createdAt,
            targetOverrides,
          );
          points.push({
            at: neg.createdAt,
            kind: 'target',
            roundNumber: roundByNegotiation.get(neg.id) ?? null,
            negotiationId: neg.id,
            responseId: null,
            note: neg.note ?? null,
            unitPrice: asMoney(neg.targetUnitPrice),
            shippingCost: asMoney(targetFees),
            totalCost: totalFor(neg.targetUnitPrice, lineQuantity, targetFees),
          });
        }
        const resp = responseByNegotiation.get(neg.id);
        if (resp) {
          const respFees = respFeesByResponse.get(resp.id) ?? [];
          const unitPrice = resp.acceptedTarget
            ? neg.targetUnitPrice != null
              ? asMoney(neg.targetUnitPrice)
              : null
            : resp.counterUnitPrice != null
              ? asMoney(resp.counterUnitPrice)
              : neg.targetUnitPrice != null
                ? asMoney(neg.targetUnitPrice)
                : null;
          if (
            unitPrice != null &&
            (resp.acceptedTarget ||
              resp.counterUnitPrice != null ||
              respFees.some((f) => f.counterFeeAmount != null))
          ) {
            const responseOverrides = new Map<string, number>();
            for (const f of negFeesByNegotiation.get(neg.id) ?? []) {
              if (resp.acceptedTarget) {
                responseOverrides.set(
                  f.deliveryLocationId,
                  Number(f.targetFeeAmount),
                );
              }
            }
            if (!resp.acceptedTarget) {
              for (const f of respFees) {
                const value =
                  f.counterFeeAmount ??
                  f.targetFeeAmount ??
                  negFeesByNegotiation
                    .get(neg.id)
                    ?.find(
                      (nf) => nf.deliveryLocationId === f.deliveryLocationId,
                    )?.currentFeeAmount ??
                  null;
                if (value != null) {
                  responseOverrides.set(f.deliveryLocationId, Number(value));
                }
              }
            }
            const feeTotal = shippingAt(
              quote.id,
              resp.createdAt,
              responseOverrides,
            );
            points.push({
              at: resp.createdAt,
              kind: resp.acceptedTarget ? 'accepted' : 'counter',
              roundNumber: roundByNegotiation.get(neg.id) ?? null,
              negotiationId: neg.id,
              responseId: resp.id,
              note: resp.note ?? null,
              unitPrice,
              shippingCost: asMoney(feeTotal),
              totalCost: totalFor(unitPrice, lineQuantity, feeTotal),
            });
          }
        }
      }
      points.sort(
        (a, b) => new Date(a.at).getTime() - new Date(b.at).getTime(),
      );
      return {
        quotationId: quote.id,
        documentNumber: quote.documentNumber,
        supplierTenantId: quote.supplierTenantId,
        currency: quote.currency,
        buyerDecision: quote.buyerDecision,
        status: quote.status,
        points,
      };
    });

    return {
      sourcingEventId: event.id,
      sourcingEventLineId: selected.id,
      quantity: lineQuantity,
      // Scope of every point: Total Cost = unit price x demanded
      // quantity of THIS event line + this line's delivery fees
      // (all delivery points of the line, counted once). Fees of
      // other event lines are never mixed into this line's total.
      totalIncludesShipping:
        currentFees.length > 0 || negotiationFeeRows.length > 0,
      quotationsOpenedAt: event.quotationsOpenedAt,
      series: series.filter((s) => s.points.length > 0),
    };
  }

  async getComparison(eventId: string, user: RequestUser) {
    const tenantId = this.requireBuyer(user);
    const event = await this.events.findOne({
      where: { id: eventId, tenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    this.assertQuotationsOpened(event);

    const eventLineRows = await this.eventLines.find({
      where: { sourcingEventId: eventId, tenantId },
      order: { createdAt: 'ASC' },
    });

    const quotes = await this.quotations.find({
      where: {
        sourcingEventId: eventId,
        buyerTenantId: tenantId,
        status: 'submitted',
      },
      order: { submittedAt: 'ASC', documentNumber: 'ASC' },
    });

    const quoteIds = quotes.map((q) => q.id);
    const allQuoteLines =
      quoteIds.length === 0
        ? []
        : await this.quoteLines.find({
            where: { supplierQuotationId: In(quoteIds) },
            order: { createdAt: 'ASC' },
          });

    const linesByQuote = new Map<string, SupplierQuotationLine[]>();
    for (const row of allQuoteLines) {
      const bucket = linesByQuote.get(row.supplierQuotationId) ?? [];
      bucket.push(row);
      linesByQuote.set(row.supplierQuotationId, bucket);
    }

    // Delivery fees live outside lineTotal (qty × unit + tax); sum them
    // per quote line so each cell can expose shipping and the evaluated
    // cost (lineTotal + shipping) used for ranking.
    const allLineIds = allQuoteLines.map((l) => l.id);
    const feeRows = allLineIds.length
      ? await this.quoteLineFees.find({
          where: { supplierQuotationLineId: In(allLineIds) },
        })
      : [];
    const shippingByQuoteLine = new Map<string, string>();
    for (const fee of feeRows) {
      const prior =
        shippingByQuoteLine.get(fee.supplierQuotationLineId) ?? '0.00';
      shippingByQuoteLine.set(
        fee.supplierQuotationLineId,
        addMoney(prior, asMoney(fee.feeAmount)),
      );
    }
    const shippingByQuote = new Map<string, string>();
    for (const row of allQuoteLines) {
      const fee = shippingByQuoteLine.get(row.id);
      if (!fee) continue;
      const prior = shippingByQuote.get(row.supplierQuotationId) ?? '0.00';
      shippingByQuote.set(row.supplierQuotationId, addMoney(prior, fee));
    }

    const lineMatrix = eventLineRows.map((eventLine) => {
      const cells: ComparisonLineCell[] = [];
      for (const quote of quotes) {
        const qLines = linesByQuote.get(quote.id) ?? [];
        const match = qLines.find(
          (l) => l.sourcingEventLineId === eventLine.id,
        );
        if (!match) continue;
        const lineTotal = asMoney(match.lineTotal);
        const taxAmount = asMoney(match.taxAmount);
        const shippingCost = shippingByQuoteLine.get(match.id) ?? '0.00';
        cells.push({
          quotationId: quote.id,
          supplierTenantId: quote.supplierTenantId,
          unitPrice: asMoney(match.unitPrice),
          taxAmount,
          subtotalExTax: asMoney(subMoney(lineTotal, taxAmount)),
          lineTotal,
          shippingCost,
          evaluatedTotalCost: addMoney(lineTotal, shippingCost),
          quantity: match.quantity,
        });
      }
      return {
        sourcingEventLineId: eventLine.id,
        purchaseRequisitionLineId: eventLine.purchaseRequisitionLineId,
        eventLineAmount: asMoney(eventLine.amount),
        lowestLineTotalQuotationId: lowestLineTotalQuotationId(cells),
        cells,
      };
    });

    const currencies = quotes.map((q) => q.currency);
    const comparableTotals = allSameCurrency(currencies);

    const priceRanks = comparableTotals
      ? rankByTotalAmountAsc(
          quotes.map((q) => ({
            quotationId: q.id,
            totalAmount: asMoney(q.totalAmount),
          })),
        )
      : new Map<string, number>();

    const evaluationResults = await this.evaluation.listResults(eventId, user);
    const scoreRankByQuote = new Map<string, number>();
    evaluationResults.forEach((row, index) => {
      scoreRankByQuote.set(row.quotationId, index + 1);
    });

    const quotations = quotes.map((quote) => {
      const evalRow = evaluationResults.find((r) => r.quotationId === quote.id);
      return {
        quotationId: quote.id,
        documentNumber: quote.documentNumber,
        supplierTenantId: quote.supplierTenantId,
        currency: quote.currency,
        leadTimeDays: quote.leadTimeDays,
        totalAmount: asMoney(quote.totalAmount),
        shippingTotalAmount: shippingByQuote.get(quote.id) ?? '0.00',
        normalizedTotalAmount: comparableTotals
          ? asMoney(quote.totalAmount)
          : null,
        priceRank: comparableTotals ? (priceRanks.get(quote.id) ?? null) : null,
        scoreRank: scoreRankByQuote.get(quote.id) ?? null,
        weightedTotal: evalRow?.weightedTotal ?? null,
        revisionNumber: quote.revisionNumber,
        submittedAt: quote.submittedAt,
      };
    });

    return {
      sourcingEventId: event.id,
      documentNumber: event.documentNumber,
      quotationsOpenedAt: event.quotationsOpenedAt,
      responseDeadline: event.responseDeadline,
      comparableTotals,
      currenciesPresent: [...new Set(currencies)],
      lines: lineMatrix,
      quotations,
      generatedAt: new Date().toISOString(),
    };
  }
}
