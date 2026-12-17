import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { SourcingEvent } from '../../database/entities/sourcing-event.entity';
import { SourcingEventLine } from '../../database/entities/sourcing-event-line.entity';
import { SupplierQuotation } from '../../database/entities/supplier-quotation.entity';
import { SupplierQuotationLine } from '../../database/entities/supplier-quotation-line.entity';
import { SourcingEvaluationCriterion } from '../../database/entities/sourcing-evaluation-criterion.entity';
import { SupplierQuotationLineDeliveryFee } from '../../database/entities/supplier-quotation-line-delivery-fee.entity';
import { addMoney, asMoney } from '../../common/money';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { RequestUser } from '../auth/jwt.strategy';
import { SourcingEvaluationService } from './sourcing-evaluation.service';
import { computeAwardRecommendations } from './award-recommendation';

/**
 * Loads the submitted-quotation snapshot for one event and delegates
 * every ranking decision to the pure recommendation engine
 * (`award-recommendation.ts`). Mirrors the quotation-comparison gate:
 * nothing is exposed until the buyer opens the quotations.
 */
@Injectable()
export class SourcingAwardRecommendationService {
  constructor(
    @InjectRepository(SourcingEvent)
    private readonly events: Repository<SourcingEvent>,
    @InjectRepository(SourcingEventLine)
    private readonly eventLines: Repository<SourcingEventLine>,
    @InjectRepository(SupplierQuotation)
    private readonly quotations: Repository<SupplierQuotation>,
    @InjectRepository(SupplierQuotationLine)
    private readonly quoteLines: Repository<SupplierQuotationLine>,
    @InjectRepository(SourcingEvaluationCriterion)
    private readonly criteria: Repository<SourcingEvaluationCriterion>,
    @InjectRepository(SupplierQuotationLineDeliveryFee)
    private readonly quoteLineFees: Repository<SupplierQuotationLineDeliveryFee>,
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

  async getRecommendations(eventId: string, user: RequestUser) {
    const tenantId = this.requireBuyer(user);
    const event = await this.events.findOne({
      where: { id: eventId, tenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    if (!event.quotationsOpenedAt) {
      throw new ForbiddenException('Quotations are not opened yet');
    }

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
    const allLines = quoteIds.length
      ? await this.quoteLines.find({
          where: { supplierQuotationId: In(quoteIds) },
          order: { createdAt: 'ASC' },
        })
      : [];
    const linesByQuote = new Map<string, typeof allLines>();
    for (const row of allLines) {
      const bucket = linesByQuote.get(row.supplierQuotationId) ?? [];
      bucket.push(row);
      linesByQuote.set(row.supplierQuotationId, bucket);
    }

    // Shipping lives in per-delivery-location fee rows, outside
    // lineTotal; sum per quote line for the evaluated cost.
    const feeRows = allLines.length
      ? await this.quoteLineFees.find({
          where: {
            supplierQuotationLineId: In(allLines.map((l) => l.id)),
          },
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

    const [results, criteriaRows] = await Promise.all([
      this.evaluation.listResults(eventId, user).catch(() => []),
      this.criteria.find({ where: { sourcingEventId: eventId, tenantId } }),
    ]);
    const weightedByQuote = new Map(
      results.map((r) => [r.quotationId, r.weightedTotal] as const),
    );

    const computed = computeAwardRecommendations(
      eventLineRows.map((l) => ({ id: l.id, amount: l.amount })),
      quotes.map((q) => ({
        id: q.id,
        documentNumber: q.documentNumber,
        supplierTenantId: q.supplierTenantId,
        currency: q.currency,
        totalAmount: q.totalAmount,
        leadTimeDays: q.leadTimeDays,
        validityDate: q.validityDate,
        revisionNumber: q.revisionNumber,
        weightedTotal: weightedByQuote.get(q.id) ?? null,
        lines: (linesByQuote.get(q.id) ?? []).map((l) => ({
          id: l.id,
          sourcingEventLineId: l.sourcingEventLineId,
          unitPrice: l.unitPrice,
          taxAmount: l.taxAmount,
          lineTotal: l.lineTotal,
          shippingCost: shippingByQuoteLine.get(l.id) ?? '0.00',
          quantity: l.quantity,
        })),
      })),
      { hasEvaluationCriteria: criteriaRows.length > 0 },
    );

    return {
      sourcingEventId: event.id,
      eventType: event.eventType,
      quotationsOpenedAt: event.quotationsOpenedAt,
      generatedAt: new Date().toISOString(),
      ...computed,
    };
  }
}
