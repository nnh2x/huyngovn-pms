import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { asMoney, compareMoney, parseMoney } from '../../common/money';
import { SourcingEventAwardLine } from '../../database/entities/sourcing-event-award-line.entity';
import { SourcingEventAward } from '../../database/entities/sourcing-event-award.entity';
import { SourcingEventLine } from '../../database/entities/sourcing-event-line.entity';
import { SourcingEvent } from '../../database/entities/sourcing-event.entity';
import { SupplierQuotationLine } from '../../database/entities/supplier-quotation-line.entity';
import { SupplierQuotation } from '../../database/entities/supplier-quotation.entity';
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
} from './dto/upsert-sourcing-award.dto';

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
    return {
      ...award,
      totalAwardedAmount: asMoney(award.totalAwardedAmount),
      allocations: lines.map((row) => ({
        ...row,
        awardedAmount: asMoney(row.awardedAmount),
      })),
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
      await awardRepo.save(award);
    });

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'sourcing_award.draft_saved',
      resourceType: 'sourcing_event',
      resourceId: eventId,
      metadata: { awardId: award.id, totalAwardedAmount: total },
    });

    return this.mapAwardResponse(
      (await this.awards.findOne({ where: { id: award.id } }))!,
    );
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

    // Required commercial terms must be resolved before awarding.
    const awardedQuoteIds = [
      ...new Set(lines.map((l) => l.supplierQuotationId)),
    ];
    for (const quoteId of awardedQuoteIds) {
      const quote = await this.quotations.findOne({
        where: { id: quoteId, buyerTenantId: tenantId },
      });
      if (!quote) continue;
      const paymentSnapshot = (event.paymentTermsSnapshot ??
        null) as PaymentTermSnapshot | null;
      const deliverySnapshot = (event.deliveryTermsSnapshot ??
        null) as DeliveryTermSnapshot | null;
      this.procurementTerms.assertTermResponses({
        paymentSnapshot,
        deliverySnapshot,
        paymentResponse: quote.paymentTermsResponse,
        deliveryResponse: quote.deliveryTermsResponse,
      });
      const revisions = await this.procurementTerms.listTermRevisions(
        quoteId,
        tenantId,
      );
      const hasPending = revisions.some((r) => r.status === 'pending');
      if (
        hasPending &&
        (paymentSnapshot?.isRequired || deliverySnapshot?.isRequired)
      ) {
        throw new BadRequestException(
          'TERMS_NEGOTIATION_PENDING: required terms are still awaiting supplier response',
        );
      }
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
        unitPrice: asMoney(qLine.unitPrice),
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
