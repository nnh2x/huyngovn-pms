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
        priceRank: comparableTotals
          ? (priceRanks.get(quote.id) ?? null)
          : null,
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