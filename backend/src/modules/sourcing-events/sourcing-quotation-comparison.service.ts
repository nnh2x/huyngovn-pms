import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { asMoney, subMoney } from '../../common/money';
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
  rankByTotalAmountAsc,
  type ComparisonLineCell,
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
    const sumFees = (fees: { amount: string | null }[]): number =>
      fees.reduce(
        (sum, f) => sum + (f.amount != null ? Number(f.amount) : 0),
        0,
      );
    const feesAtVersion = (quoteId: string, submittedAt: Date): number => {
      const nextNeg = negotiations.find(
        (n) =>
          n.supplierQuotationId === quoteId &&
          new Date(n.createdAt).getTime() >= new Date(submittedAt).getTime(),
      );
      if (nextNeg) {
        const rows = negFeesByNegotiation.get(nextNeg.id) ?? [];
        if (rows.length) {
          return sumFees(rows.map((f) => ({ amount: f.currentFeeAmount })));
        }
      }
      return sumFees(
        (currentFeesByQuote.get(quoteId) ?? []).map((f) => ({
          amount: f.feeAmount,
        })),
      );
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
        unitPrice: string;
        shippingCost: string;
        totalCost: string;
        versionNumber?: number;
      }[] = [];
      for (const version of versions) {
        if (version.supplierQuotationId !== quote.id) continue;
        const vl = versionLineByVersion.get(version.id);
        if (!vl) continue;
        const versionFees = feesAtVersion(quote.id, version.submittedAt);
        points.push({
          at: version.submittedAt,
          kind: 'quoted',
          unitPrice: asMoney(vl.unitPrice),
          shippingCost: asMoney(versionFees),
          totalCost: totalFor(vl.unitPrice, lineQuantity, versionFees),
          versionNumber: version.versionNumber,
        });
      }
      for (const neg of negotiations) {
        if (neg.supplierQuotationId !== quote.id) continue;
        if (neg.targetUnitPrice != null) {
          const targetFees = sumFees(
            (negFeesByNegotiation.get(neg.id) ?? []).map((f) => ({
              amount: f.targetFeeAmount,
            })),
          );
          points.push({
            at: neg.createdAt,
            kind: 'target',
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
            const negFees = negFeesByNegotiation.get(neg.id) ?? [];
            const feeTotal = resp.acceptedTarget
              ? sumFees(negFees.map((f) => ({ amount: f.targetFeeAmount })))
              : respFees.length
                ? sumFees(
                    respFees.map((f) => ({
                      amount:
                        f.counterFeeAmount ??
                        f.targetFeeAmount ??
                        negFees.find(
                          (nf) =>
                            nf.deliveryLocationId === f.deliveryLocationId,
                        )?.currentFeeAmount ??
                        null,
                    })),
                  )
                : sumFees(
                    (currentFeesByQuote.get(quote.id) ?? []).map((f) => ({
                      amount: f.feeAmount,
                    })),
                  );
            points.push({
              at: resp.createdAt,
              kind: resp.acceptedTarget ? 'accepted' : 'counter',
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
        cells.push({
          quotationId: quote.id,
          supplierTenantId: quote.supplierTenantId,
          unitPrice: asMoney(match.unitPrice),
          taxAmount,
          subtotalExTax: asMoney(subMoney(lineTotal, taxAmount)),
          lineTotal,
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
