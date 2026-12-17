import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, ILike, In, Repository, type FindOptionsWhere } from 'typeorm';
import { Tenant } from '../../database/entities/tenant.entity';
import { addMoney, asMoney } from '../../common/money';
import {
  ProcurementTermsService,
  paymentTermSummary,
  type PaymentTermSnapshot,
} from '../procurement-terms/procurement-terms.service';
import { DeliveryLocation } from '../../database/entities/delivery-location.entity';
import { PurchaseOrderGeneration } from '../../database/entities/purchase-order-generation.entity';
import { PurchaseOrderLine } from '../../database/entities/purchase-order-line.entity';
import { PurchaseOrder } from '../../database/entities/purchase-order.entity';
import { SourcingEventAwardLine } from '../../database/entities/sourcing-event-award-line.entity';
import { SourcingEventAward } from '../../database/entities/sourcing-event-award.entity';
import { SourcingEvent } from '../../database/entities/sourcing-event.entity';
import { SupplierQuotationLine } from '../../database/entities/supplier-quotation-line.entity';
import { SupplierQuotation } from '../../database/entities/supplier-quotation.entity';
import { Currency } from '../../database/entities/currency.entity';
import { CurrencyExchangeRate } from '../../database/entities/currency-exchange-rate.entity';
import { ProcurementConfig } from '../../database/entities/procurement-config.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { OutboxService } from '../common-services/outbox.service';
import { SequencesService } from '../common-services/sequences.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import { assertRfqMutable } from '../sourcing-events/rfq-cancellation';
import type { CreatePurchaseOrdersFromAwardDto } from './dto/create-purchase-orders-from-award.dto';

@Injectable()
export class PurchaseOrdersService {
  constructor(
    @InjectRepository(PurchaseOrder)
    private readonly orders: Repository<PurchaseOrder>,
    @InjectRepository(PurchaseOrderLine)
    private readonly orderLines: Repository<PurchaseOrderLine>,
    @InjectRepository(PurchaseOrderGeneration)
    private readonly generations: Repository<PurchaseOrderGeneration>,
    @InjectRepository(SourcingEvent)
    private readonly events: Repository<SourcingEvent>,
    @InjectRepository(SourcingEventAward)
    private readonly awards: Repository<SourcingEventAward>,
    @InjectRepository(SourcingEventAwardLine)
    private readonly awardLines: Repository<SourcingEventAwardLine>,
    @InjectRepository(SupplierQuotation)
    private readonly quotations: Repository<SupplierQuotation>,
    @InjectRepository(SupplierQuotationLine)
    private readonly quoteLines: Repository<SupplierQuotationLine>,
    @InjectRepository(DeliveryLocation)
    private readonly deliveryLocations: Repository<DeliveryLocation>,
    @InjectRepository(Currency)
    private readonly currencies: Repository<Currency>,
    @InjectRepository(CurrencyExchangeRate)
    private readonly currencyRates: Repository<CurrencyExchangeRate>,
    @InjectRepository(ProcurementConfig)
    private readonly procurementConfigs: Repository<ProcurementConfig>,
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

  private async mapOrderResponse(order: PurchaseOrder) {
    const lines = await this.orderLines.find({
      where: { purchaseOrderId: order.id },
      order: { lineNumber: 'ASC' },
    });
    return {
      ...order,
      totalAmount: asMoney(order.totalAmount),
      lines: lines.map((row) => ({
        ...row,
        unitPrice: asMoney(row.unitPrice),
        taxAmount: asMoney(row.taxAmount),
        lineTotal: asMoney(row.lineTotal),
      })),
    };
  }

  private mapListItem(order: PurchaseOrder) {
    return {
      id: order.id,
      documentNumber: order.documentNumber,
      status: order.status,
      approvalStatus: order.approvalStatus,
      supplierConfirmationStatus: order.supplierConfirmationStatus,
      supplierTenantId: order.supplierTenantId,
      currency: order.currency,
      totalAmount: asMoney(order.totalAmount),
      issuedAt: order.issuedAt,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }

  async list(
    user: RequestUser,
    page = 1,
    limit = 20,
    search?: string,
  ): Promise<{
    data: ReturnType<PurchaseOrdersService['mapListItem']>[];
    meta: { total: number; page: number; limit: number };
  }> {
    const tenantId = this.requireBuyer(user);
    const q = search?.trim();
    let where: FindOptionsWhere<PurchaseOrder> | FindOptionsWhere<PurchaseOrder>[] =
      { tenantId };
    if (q) {
      const matchedTenants = await this.dataSource
        .getRepository(Tenant)
        .find({ where: { name: ILike(`%${q}%`) }, select: ['id'] });
      const supplierTenantIds = matchedTenants.map((t) => t.id);
      where = [
        { tenantId, documentNumber: ILike(`%${q}%`) },
        ...(supplierTenantIds.length
          ? [{ tenantId, supplierTenantId: In(supplierTenantIds) }]
          : []),
      ];
    }
    const [rows, total] = await this.orders.findAndCount({
      where,
      order: { updatedAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return {
      data: rows.map((row) => this.mapListItem(row)),
      meta: { total, page, limit },
    };
  }

  async listForSupplier(user: RequestUser) {
    if (user.role !== 'supplier') {
      throw new ForbiddenException();
    }
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    const rows = await this.orders.find({
      where: { supplierTenantId: user.tenantId, status: 'issued' },
      order: { issuedAt: 'DESC' },
      take: 100,
    });
    return rows.map((row) => this.mapListItem(row));
  }

  async get(id: string, user: RequestUser) {
    if (user.role === 'supplier') {
      if (!user.tenantId) throw new ForbiddenException();
      const order = await this.orders.findOne({
        where: { id, supplierTenantId: user.tenantId, status: 'issued' },
      });
      if (!order) throw new NotFoundException('Purchase order not found');
      return this.mapOrderResponse(order);
    }
    const tenantId = this.requireBuyer(user);
    const order = await this.orders.findOne({ where: { id, tenantId } });
    if (!order) throw new NotFoundException('Purchase order not found');
    return this.mapOrderResponse(order);
  }

  async listForEvent(eventId: string, user: RequestUser) {
    const tenantId = this.requireBuyer(user);
    const event = await this.events.findOne({
      where: { id: eventId, tenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');

    const rows = await this.orders.find({
      where: { sourcingEventId: eventId, tenantId },
      order: { documentNumber: 'ASC' },
    });
    return Promise.all(rows.map((row) => this.mapOrderResponse(row)));
  }

  async createFromAward(
    eventId: string,
    dto: CreatePurchaseOrdersFromAwardDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireBuyer(user);
    const event = await this.events.findOne({
      where: { id: eventId, tenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    assertRfqMutable(event);

    const existingGen = await this.generations.findOne({
      where: { tenantId, idempotencyKey: dto.idempotencyKey },
    });
    if (existingGen) {
      if (existingGen.sourcingEventId !== eventId) {
        throw new BadRequestException(
          'Idempotency key already used for another event',
        );
      }
      const orders = await this.orders.find({
        where: { purchaseOrderGenerationId: existingGen.id, tenantId },
        order: { documentNumber: 'ASC' },
      });
      return {
        generationId: existingGen.id,
        purchaseOrders: await Promise.all(
          orders.map((o) => this.mapOrderResponse(o)),
        ),
      };
    }

    const award = await this.awards.findOne({
      where: { sourcingEventId: eventId, tenantId, status: 'approved' },
    });
    if (!award) {
      throw new BadRequestException('Approved award is required');
    }

    // Retry safety (rfq_supplier.md §14): generation runs in one
    // transaction, so a generation already recorded for this award
    // means every PO exists — return them instead of creating
    // duplicates when the buyer retries with a fresh key.
    const existingForAward = await this.generations.findOne({
      where: { tenantId, sourcingEventId: eventId, awardId: award.id },
    });
    if (existingForAward) {
      const orders = await this.orders.find({
        where: { purchaseOrderGenerationId: existingForAward.id, tenantId },
        order: { documentNumber: 'ASC' },
      });
      return {
        generationId: existingForAward.id,
        purchaseOrders: await Promise.all(
          orders.map((o) => this.mapOrderResponse(o)),
        ),
      };
    }

    const awardLineRows = await this.awardLines.find({
      where: { awardId: award.id, tenantId },
    });
    if (awardLineRows.length === 0) {
      throw new BadRequestException('Award has no lines');
    }

    if (dto.deliveryLocationId) {
      const location = await this.deliveryLocations.findOne({
        where: { id: dto.deliveryLocationId, tenantId },
      });
      if (!location || location.status !== 'active') {
        throw new BadRequestException(
          'Delivery location not found or inactive',
        );
      }
    }

    const quoteIds = [
      ...new Set(awardLineRows.map((l) => l.supplierQuotationId)),
    ];
    const quotes = await this.quotations.find({ where: { id: In(quoteIds) } });
    const quoteById = new Map(quotes.map((q) => [q.id, q]));

    const qLineIds = awardLineRows.map((l) => l.supplierQuotationLineId);
    const qLines = await this.quoteLines.find({ where: { id: In(qLineIds) } });
    const qLineById = new Map(qLines.map((l) => [l.id, l]));

    const bySupplier = new Map<string, SourcingEventAwardLine[]>();
    for (const row of awardLineRows) {
      const bucket = bySupplier.get(row.supplierTenantId) ?? [];
      bucket.push(row);
      bySupplier.set(row.supplierTenantId, bucket);
    }

    const createdOrderIds: string[] = [];

    await this.dataSource.transaction(async (manager) => {
      const genRepo = manager.getRepository(PurchaseOrderGeneration);
      const orderRepo = manager.getRepository(PurchaseOrder);
      const lineRepo = manager.getRepository(PurchaseOrderLine);

      const generation = await genRepo.save(
        genRepo.create({
          tenantId,
          sourcingEventId: eventId,
          awardId: award.id,
          idempotencyKey: dto.idempotencyKey,
          deliveryLocationId: dto.deliveryLocationId ?? null,
          paymentTerms: dto.paymentTerms?.trim() ?? null,
          createdByUserId: user.sub,
        }),
      );

      for (const [supplierTenantId, supplierAwardLines] of bySupplier) {
        const quote = quoteById.get(supplierAwardLines[0].supplierQuotationId);
        const currency = quote?.currency ?? 'VND';
        const rateSnapshot = await this.resolveRateSnapshot(currency, tenantId);

        const seq = await this.sequences.next(user, 'purchase_order', {
          tenantId,
        });
        const documentNumber = `PO-${String(seq.value).padStart(6, '0')}`;

        let total = '0.00';
        const poLinePayloads: PurchaseOrderLine[] = [];

        supplierAwardLines.forEach((awardLine, index) => {
          const qLine = qLineById.get(awardLine.supplierQuotationLineId);
          if (!qLine) {
            throw new BadRequestException(
              'Award references missing quote line',
            );
          }
          const lineTotal = asMoney(awardLine.awardedAmount);
          total = addMoney(total, lineTotal);
          poLinePayloads.push(
            lineRepo.create({
              tenantId,
              purchaseOrderId: '',
              lineNumber: index + 1,
              purchaseRequisitionLineId: awardLine.purchaseRequisitionLineId,
              sourcingEventLineId: awardLine.sourcingEventLineId,
              sourcingEventAwardLineId: awardLine.id,
              supplierQuotationId: awardLine.supplierQuotationId,
              supplierQuotationLineId: awardLine.supplierQuotationLineId,
              // Approved award snapshot wins over the live quote price.
              unitPrice:
                awardLine.unitPriceSnapshot != null
                  ? asMoney(awardLine.unitPriceSnapshot)
                  : asMoney(qLine.unitPrice),
              taxAmount:
                awardLine.taxAmountSnapshot != null
                  ? asMoney(awardLine.taxAmountSnapshot)
                  : asMoney(qLine.taxAmount),
              lineTotal,
              quantity: qLine.quantity,
            }),
          );
        });

        const agreedTerms = quote
          ? await this.procurementTerms.resolveAgreedTermsForQuotation(quote)
          : { payment: null, delivery: null };
        const order = await orderRepo.save(
          orderRepo.create({
            tenantId,
            supplierTenantId,
            purchaseOrderGenerationId: generation.id,
            sourcingEventId: eventId,
            awardId: award.id,
            documentNumber,
            status: 'draft',
            currency,
            ...rateSnapshot,
            totalAmount: total,
            deliveryLocationId: dto.deliveryLocationId ?? null,
            paymentTerms:
              dto.paymentTerms?.trim() ||
              paymentTermSummary(
                agreedTerms.payment as PaymentTermSnapshot | null,
              ) ||
              null,
            paymentTermsSnapshot: agreedTerms.payment,
            deliveryTermsSnapshot: agreedTerms.delivery,
            createdByUserId: user.sub,
          }),
        );
        createdOrderIds.push(order.id);

        for (const payload of poLinePayloads) {
          payload.purchaseOrderId = order.id;
        }
        await lineRepo.save(poLinePayloads);
      }
    });

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'purchase_order.created_from_award',
      resourceType: 'sourcing_event',
      resourceId: eventId,
      metadata: { awardId: award.id, purchaseOrderIds: createdOrderIds },
    });

    for (const orderId of createdOrderIds) {
      const order = await this.orders.findOne({ where: { id: orderId } });
      if (!order) continue;
      await this.outbox.enqueue({
        idempotencyKey: `purchase-order-created:${order.id}`,
        eventType: 'purchase_order.created',
        payload: {
          purchaseOrderId: order.id,
          documentNumber: order.documentNumber,
          sourcingEventId: eventId,
          supplierTenantId: order.supplierTenantId,
          totalAmount: asMoney(order.totalAmount),
        },
      });
    }

    const generation = await this.generations.findOne({
      where: { tenantId, idempotencyKey: dto.idempotencyKey },
    });
    const orders = await this.orders.find({
      where: { purchaseOrderGenerationId: generation!.id, tenantId },
      order: { documentNumber: 'ASC' },
    });

    return {
      generationId: generation!.id,
      purchaseOrders: await Promise.all(
        orders.map((o) => this.mapOrderResponse(o)),
      ),
    };
  }

  private async resolveRateSnapshot(currency: string, tenantId: string) {
    const config = await this.procurementConfigs.findOne({ where: { tenantId } });
    const baseCurrency = config?.settings?.defaultCurrency?.toUpperCase() ?? 'VND';
    if (currency === baseCurrency) return { baseCurrency, exchangeRate: '1', exchangeRateDate: new Date().toISOString().slice(0, 10), exchangeRateSource: 'same_currency' };
    const source = await this.currencies.findOne({ where: { tenantId, code: currency, status: 'active' } });
    const base = await this.currencies.findOne({ where: { tenantId, code: baseCurrency, status: 'active' } });
    if (!source || !base) throw new BadRequestException('Active currencies are required to create a PO');
    const direct = await this.currencyRates.findOne({ where: { tenantId, fromCurrencyId: source.id, toCurrencyId: base.id } });
    const reverse = direct ?? await this.currencyRates.findOne({ where: { tenantId, fromCurrencyId: base.id, toCurrencyId: source.id } });
    if (!reverse) throw new BadRequestException(`No exchange rate available for ${currency} to ${baseCurrency}`);
    return { baseCurrency, exchangeRate: direct ? direct.rate : (1 / Number(reverse.rate)).toFixed(10), exchangeRateDate: reverse.rateDate, exchangeRateSource: reverse.source };
  }
}
