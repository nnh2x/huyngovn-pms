import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import {
  DataSource,
  ILike,
  In,
  Repository,
  type FindOptionsWhere,
} from 'typeorm';
import { Tenant } from '../../database/entities/tenant.entity';
import { addMoney, asMoney, compareMoney, subMoney } from '../../common/money';
import {
  ProcurementTermsService,
  paymentTermSummary,
  type PaymentTermSnapshot,
} from '../procurement-terms/procurement-terms.service';
import { DeliveryLocation } from '../../database/entities/delivery-location.entity';
import { PurchaseOrderGeneration } from '../../database/entities/purchase-order-generation.entity';
import { PurchaseOrderLine } from '../../database/entities/purchase-order-line.entity';
import { PurchaseOrderDeliverySchedule } from '../../database/entities/purchase-order-delivery-schedule.entity';
import { PurchaseRequisitionLineDeliveryAllocation } from '../../database/entities/purchase-requisition-line-delivery-allocation.entity';
import { SupplierQuotationLineDeliveryFee } from '../../database/entities/supplier-quotation-line-delivery-fee.entity';
import { PurchaseOrder } from '../../database/entities/purchase-order.entity';
import { SourcingEventAwardLine } from '../../database/entities/sourcing-event-award-line.entity';
import { SourcingEventAward } from '../../database/entities/sourcing-event-award.entity';
import { SourcingEvent } from '../../database/entities/sourcing-event.entity';
import { SourcingEventLine } from '../../database/entities/sourcing-event-line.entity';
import { SupplierQuotationLine } from '../../database/entities/supplier-quotation-line.entity';
import { SupplierQuotation } from '../../database/entities/supplier-quotation.entity';
import { Currency } from '../../database/entities/currency.entity';
import { CurrencyExchangeRate } from '../../database/entities/currency-exchange-rate.entity';
import { ProcurementConfig } from '../../database/entities/procurement-config.entity';
import { PurchaseRequisition } from '../../database/entities/purchase-requisition.entity';
import { PurchaseRequisitionLine } from '../../database/entities/purchase-requisition-line.entity';
import { BuyerSupplierRelationship } from '../../database/entities/buyer-supplier-relationship.entity';
import { ItemMaster } from '../../database/entities/item-master.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { OutboxService } from '../common-services/outbox.service';
import { SequencesService } from '../common-services/sequences.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import { isRfqCancellationPending } from '../sourcing-events/rfq-cancellation';
import type { CreatePurchaseOrdersFromAwardDto } from './dto/create-purchase-orders-from-award.dto';
import { quantityUnits } from './quantity-units';
import type { CreatePurchaseOrderFromPrDto } from './dto/create-purchase-order-from-pr.dto';
import { multiplyMoneyByRate } from '../../common/money';

type AwardDeliveryPoint = Pick<
  PurchaseRequisitionLineDeliveryAllocation,
  | 'deliveryLocationId'
  | 'deliveryLocationCode'
  | 'deliveryLocationName'
  | 'deliveryAddress'
  | 'quantity'
>;

/**
 * Delivery points for an award line: PR delivery allocations win; when the
 * PR line has none but carries a single delivery-location snapshot, that
 * point is the delivery point for the full awarded quantity.
 */
function effectiveAwardDeliveryPoints(
  allocations: PurchaseRequisitionLineDeliveryAllocation[],
  prLine: PurchaseRequisitionLine | undefined,
  awardedQuantity: string | null,
): AwardDeliveryPoint[] {
  if (allocations.length) return allocations;
  if (!prLine?.deliveryLocationId) return [];
  return [
    {
      deliveryLocationId: prLine.deliveryLocationId,
      deliveryLocationCode: prLine.deliveryLocationCode,
      deliveryLocationName: prLine.deliveryLocationName,
      deliveryAddress: prLine.deliveryAddress,
      quantity: awardedQuantity ?? prLine.quantity ?? '0',
    },
  ];
}

function awardDeliverySplits(
  allocations: AwardDeliveryPoint[],
  fees: Map<string, SupplierQuotationLineDeliveryFee>,
  quotationLineId: string,
  awardedQuantity: string | null,
) {
  if (!awardedQuantity)
    throw new BadRequestException('Award quantity is required');
  const totalUnits = allocations.reduce(
    (sum, row) => sum + quantityUnits(row.quantity),
    0n,
  );
  const awardUnits = quantityUnits(awardedQuantity);
  if (allocations.length && (totalUnits === 0n || awardUnits > totalUnits)) {
    throw new BadRequestException(
      'Award quantity exceeds PR delivery quantity',
    );
  }
  let assignedUnits = 0n;
  const splits = allocations.map((allocation, index) => {
    const units =
      index === allocations.length - 1
        ? awardUnits - assignedUnits
        : (awardUnits * quantityUnits(allocation.quantity)) / totalUnits;
    assignedUnits += units;
    const fee = fees.get(`${quotationLineId}:${allocation.deliveryLocationId}`);
    const quantity = `${units / 10_000n}.${String(units % 10_000n).padStart(4, '0')}`;
    const shippingAmount =
      fee && Number(fee.quantity) > 0
        ? asMoney(
            (Number(fee.feeAmount) * Number(quantity)) / Number(fee.quantity),
          )
        : '0.00';
    return { allocation, fee, quantity, shippingAmount };
  });
  if (assignedUnits !== awardUnits && allocations.length)
    throw new BadRequestException('Award delivery quantity mismatch');
  return splits;
}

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
    const [detail] = await this.mapOrderResponses([order], order.tenantId);
    return detail;
  }

  private async mapOrderResponses(orders: PurchaseOrder[], tenantId: string) {
    if (!orders.length) return [];
    const lines = await this.orderLines.find({
      where: { tenantId, purchaseOrderId: In(orders.map((o) => o.id)) },
      order: { lineNumber: 'ASC' },
    });
    // Human-readable enrichment for detail screens: supplier name, source
    // document numbers and per-line item/UoM + PR reference, so clients
    // never have to render raw UUIDs.
    const prLines = lines.length
      ? await this.dataSource.getRepository(PurchaseRequisitionLine).find({
          where: {
            tenantId,
            id: In(lines.map((line) => line.purchaseRequisitionLineId)),
          },
        })
      : [];
    const prLineById = new Map(prLines.map((line) => [line.id, line]));
    const itemIds = [
      ...new Set(
        prLines
          .map((line) => line.itemMasterId)
          .filter((itemId): itemId is string => Boolean(itemId)),
      ),
    ];
    const items = itemIds.length
      ? await this.dataSource.getRepository(ItemMaster).find({
          where: { tenantId, id: In(itemIds) },
        })
      : [];
    const itemById = new Map(items.map((item) => [item.id, item]));
    const prIds = [
      ...new Set([
        ...prLines.map((line) => line.purchaseRequisitionId),
        ...orders.flatMap((o) =>
          o.sourcePurchaseRequisitionId ? [o.sourcePurchaseRequisitionId] : [],
        ),
      ]),
    ];
    const prs = prIds.length
      ? await this.dataSource.getRepository(PurchaseRequisition).find({
          where: { tenantId, id: In(prIds) },
          select: ['id', 'documentNumber'],
        })
      : [];
    const prNumberById = new Map(prs.map((pr) => [pr.id, pr.documentNumber]));
    const [suppliers, events, awards, schedules] = await Promise.all([
      this.dataSource
        .getRepository(Tenant)
        .find({
          where: { id: In(orders.map((o) => o.supplierTenantId)) },
          select: ['id', 'name'],
        }),
      this.events.find({
        where: {
          tenantId,
          id: In(
            orders.flatMap((o) =>
              o.sourcingEventId ? [o.sourcingEventId] : [],
            ),
          ),
        },
        select: ['id', 'documentNumber'],
      }),
      this.dataSource
        .getRepository(SourcingEventAward)
        .find({
          where: {
            tenantId,
            id: In(orders.flatMap((o) => (o.awardId ? [o.awardId] : []))),
          },
          select: ['id', 'documentNumber'],
        }),
      this.dataSource
        .getRepository(PurchaseOrderDeliverySchedule)
        .find({
          where: { tenantId, purchaseOrderLineId: In(lines.map((l) => l.id)) },
        }),
    ]);
    return orders.map((order) => {
      const supplier = suppliers.find((s) => s.id === order.supplierTenantId);
      const rfqNumber =
        events.find((e) => e.id === order.sourcingEventId)?.documentNumber ??
        null;
      const awardNumber =
        awards.find((a) => a.id === order.awardId)?.documentNumber ?? null;
      const sourceDocumentNumber =
        order.sourceType === 'pr'
          ? order.sourcePurchaseRequisitionId
            ? (prNumberById.get(order.sourcePurchaseRequisitionId) ?? null)
            : null
          : rfqNumber;
      return {
        ...order,
        supplierName: supplier?.name ?? null,
        sourceDocumentNumber,
        rfqNumber,
        awardNumber,
        totalAmount: asMoney(order.totalAmount),
        shippingAmount: asMoney(order.shippingAmount),
        lines: lines
          .filter((l) => l.purchaseOrderId === order.id)
          .map((row) => {
            const prLine = prLineById.get(row.purchaseRequisitionLineId);
            const item = prLine?.itemMasterId
              ? itemById.get(prLine.itemMasterId)
              : null;
            return {
              ...row,
              deliverySchedules: schedules.filter(
                (s) => s.purchaseOrderLineId === row.id,
              ),
              unitPrice: asMoney(row.unitPrice),
              shippingAmount: asMoney(row.shippingAmount),
              taxAmount: asMoney(row.taxAmount),
              lineTotal: asMoney(row.lineTotal),
              itemCode: item?.itemCode ?? null,
              itemName: item?.name ?? prLine?.description ?? null,
              uom: item?.defaultUomCode ?? null,
              prNumber: prLine
                ? (prNumberById.get(prLine.purchaseRequisitionId) ?? null)
                : null,
              prLineNumber: prLine?.lineNumber ?? null,
            };
          }),
      };
    });
  }

  private mapListItem(order: PurchaseOrder) {
    return {
      id: order.id,
      documentNumber: order.documentNumber,
      status: order.status,
      approvalStatus: order.approvalStatus,
      supplierConfirmationStatus: order.supplierConfirmationStatus,
      supplierTenantId: order.supplierTenantId,
      sourceType: order.sourceType,
      sourcingEventId: order.sourcingEventId,
      sourcePurchaseRequisitionId: order.sourcePurchaseRequisitionId,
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
    let where:
      FindOptionsWhere<PurchaseOrder> | FindOptionsWhere<PurchaseOrder>[] = {
      tenantId,
    };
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
    await this.syncDraftRfqShipping(order, user);
    return this.mapOrderResponse(order);
  }

  /**
   * A draft RFQ purchase order keeps the awarded unit price. Shipping is
   * quoted per delivery location and can land after the order is generated.
   * Copy those fees onto the draft once, so the detail screen and later
   * issue use the same inherited amounts.
   */
  private async syncDraftRfqShipping(
    order: PurchaseOrder,
    user: RequestUser,
  ): Promise<void> {
    if (order.sourceType !== 'rfq' || order.status !== 'draft') return;
    const tenantId = order.tenantId;
    const lines = await this.orderLines.find({
      where: { tenantId, purchaseOrderId: order.id },
      order: { lineNumber: 'ASC' },
    });
    const quoteLineIds = lines
      .map((line) => line.supplierQuotationLineId)
      .filter((id): id is string => Boolean(id));
    if (!quoteLineIds.length) return;

    const scheduleRepo = this.dataSource.getRepository(
      PurchaseOrderDeliverySchedule,
    );
    const existingSchedules = await scheduleRepo.find({
      where: {
        tenantId,
        purchaseOrderLineId: In(lines.map((line) => line.id)),
      },
    });
    if (existingSchedules.length) return;

    const [fees, prLines, allocations] = await Promise.all([
      this.dataSource.getRepository(SupplierQuotationLineDeliveryFee).find({
        where: { supplierQuotationLineId: In(quoteLineIds) },
      }),
      this.dataSource.getRepository(PurchaseRequisitionLine).find({
        where: {
          tenantId,
          id: In(lines.map((line) => line.purchaseRequisitionLineId)),
        },
      }),
      this.dataSource
        .getRepository(PurchaseRequisitionLineDeliveryAllocation)
        .find({
          where: {
            tenantId,
            purchaseRequisitionLineId: In(
              lines.map((line) => line.purchaseRequisitionLineId),
            ),
          },
        }),
    ]);
    if (!fees.length) return;

    const feesByQuoteLineLocation = new Map(
      fees.map((fee) => [
        `${fee.supplierQuotationLineId}:${fee.deliveryLocationId}`,
        fee,
      ]),
    );
    const prLineById = new Map(prLines.map((line) => [line.id, line]));
    const updates: {
      line: PurchaseOrderLine;
      shippingAmount: string;
      splits: ReturnType<typeof awardDeliverySplits>;
    }[] = [];
    for (const line of lines) {
      if (!line.supplierQuotationLineId || !line.quantity) continue;
      if (compareMoney(asMoney(line.shippingAmount), '0.00') !== 0) continue;
      let splits: ReturnType<typeof awardDeliverySplits>;
      try {
        splits = awardDeliverySplits(
          effectiveAwardDeliveryPoints(
            allocations.filter(
              (row) =>
                row.purchaseRequisitionLineId ===
                line.purchaseRequisitionLineId,
            ),
            prLineById.get(line.purchaseRequisitionLineId),
            line.quantity,
          ),
          feesByQuoteLineLocation,
          line.supplierQuotationLineId,
          line.quantity,
        );
      } catch {
        continue;
      }
      const shippingAmount = splits.reduce(
        (sum, split) => addMoney(sum, split.shippingAmount),
        '0.00',
      );
      if (compareMoney(shippingAmount, '0.00') === 0) continue;
      updates.push({ line, shippingAmount, splits });
    }
    if (!updates.length) return;

    let shippingTotal = asMoney(order.shippingAmount);
    let total = asMoney(order.totalAmount);
    await this.dataSource.transaction(async (manager) => {
      const lineRepo = manager.getRepository(PurchaseOrderLine);
      const schedules = manager.getRepository(PurchaseOrderDeliverySchedule);
      for (const update of updates) {
        const lineTotal = addMoney(
          asMoney(update.line.lineTotal),
          update.shippingAmount,
        );
        const result = await lineRepo.update(
          {
            id: update.line.id,
            tenantId,
            shippingAmount: update.line.shippingAmount,
          },
          { shippingAmount: update.shippingAmount, lineTotal },
        );
        if (!result.affected) continue;
        shippingTotal = addMoney(shippingTotal, update.shippingAmount);
        total = addMoney(total, update.shippingAmount);
        const prLine = prLineById.get(update.line.purchaseRequisitionLineId);
        await schedules.save(
          update.splits.map(({ allocation, fee, quantity, shippingAmount }) =>
            schedules.create({
              tenantId,
              purchaseOrderLineId: update.line.id,
              deliveryLocationId: allocation.deliveryLocationId,
              deliveryLocationCode:
                fee?.deliveryLocationCode ?? allocation.deliveryLocationCode,
              deliveryLocationName:
                fee?.deliveryLocationName ?? allocation.deliveryLocationName,
              deliveryAddressSnapshot:
                fee?.deliveryAddress ?? allocation.deliveryAddress,
              scheduledQuantity: quantity,
              shippingAmount,
              requestedDeliveryDate: prLine?.neededByDate ?? null,
              deliveryTerms: order.deliveryTermsSnapshot,
              receivedQuantity: '0',
            }),
          ),
        );
      }
      await manager
        .getRepository(PurchaseOrder)
        .update(
          { id: order.id, tenantId },
          { shippingAmount: shippingTotal, totalAmount: total },
        );
    });
    order.shippingAmount = shippingTotal;
    order.totalAmount = total;
    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'purchase_order.shipping_inherited',
      resourceType: 'purchase_order',
      resourceId: order.id,
      metadata: { shippingAmount: shippingTotal, totalAmount: total },
    });
  }

  async listDeliverySchedules(id: string, user: RequestUser) {
    const order = await this.get(id, user);
    const lineIds = (order.lines as PurchaseOrderLine[]).map((line) => line.id);
    if (!lineIds.length) return [];
    const schedules = await this.dataSource
      .getRepository(PurchaseOrderDeliverySchedule)
      .find({
        where: { tenantId: order.tenantId, purchaseOrderLineId: In(lineIds) },
        order: { createdAt: 'ASC' },
      });
    return schedules.map((schedule) => ({
      ...schedule,
      shippingAmount: asMoney(schedule.shippingAmount),
    }));
  }

  async listSourceDocuments(id: string, user: RequestUser) {
    if (user.role !== 'buyer' && user.role !== 'platform_admin')
      throw new ForbiddenException();
    const order = await this.get(id, user);
    // Lines are already enriched by get()/mapOrderResponse with item and
    // PR-reference display fields; surface them alongside the raw ids.
    type EnrichedLine = PurchaseOrderLine & {
      itemCode?: string | null;
      itemName?: string | null;
      uom?: string | null;
      prNumber?: string | null;
      prLineNumber?: number | null;
    };
    const lineInfo = (line: PurchaseOrderLine) => {
      const enriched = line as EnrichedLine;
      return {
        itemCode: enriched.itemCode ?? null,
        itemName: enriched.itemName ?? null,
        uom: enriched.uom ?? null,
        prNumber: enriched.prNumber ?? null,
        prLineNumber: enriched.prLineNumber ?? null,
      };
    };
    if (order.sourceType === 'pr') {
      const lines = order.lines as PurchaseOrderLine[];
      const prLines = await this.dataSource
        .getRepository(PurchaseRequisitionLine)
        .find({
          where: {
            tenantId: order.tenantId,
            id: In(lines.map((line) => line.purchaseRequisitionLineId)),
          },
        });
      const prLineById = new Map(prLines.map((line) => [line.id, line]));
      return lines.map((line) => ({
        purchaseOrderLineId: line.id,
        purchaseRequisitionLineId: line.purchaseRequisitionLineId,
        sourcingEventLineId: null,
        purchaseRequisitionId: order.sourcePurchaseRequisitionId,
        awardLineId: null,
        quotationId: null,
        quotationLineId: null,
        quantity: line.quantity,
        unitPrice: asMoney(line.unitPrice),
        estimatedUnitPrice:
          prLineById.get(line.purchaseRequisitionLineId)?.unitPrice != null
            ? asMoney(prLineById.get(line.purchaseRequisitionLineId)!.unitPrice)
            : null,
        priceVariance:
          prLineById.get(line.purchaseRequisitionLineId)?.unitPrice != null
            ? subMoney(
                asMoney(line.unitPrice),
                asMoney(
                  prLineById.get(line.purchaseRequisitionLineId)!.unitPrice,
                ),
              )
            : null,
        shippingAmount: asMoney(line.shippingAmount),
        taxAmount: asMoney(line.taxAmount),
        totalAmount: asMoney(line.lineTotal),
        ...lineInfo(line),
      }));
    }
    if (!order.sourcingEventId) return [];
    const sourceLines = await this.dataSource
      .getRepository(SourcingEventLine)
      .find({
        where: {
          id: In(
            (order.lines as PurchaseOrderLine[])
              .map((line) => line.sourcingEventLineId)
              .filter((lineId): lineId is string => Boolean(lineId)),
          ),
          tenantId: order.tenantId,
          sourcingEventId: order.sourcingEventId,
        },
      });
    const sourceLineById = new Map(sourceLines.map((line) => [line.id, line]));
    const quoteIds = [
      ...new Set(
        (order.lines as PurchaseOrderLine[])
          .map((line) => line.supplierQuotationId)
          .filter((quoteId): quoteId is string => Boolean(quoteId)),
      ),
    ];
    const quotes = quoteIds.length
      ? await this.dataSource.getRepository(SupplierQuotation).find({
          where: { id: In(quoteIds) },
          select: ['id', 'documentNumber'],
        })
      : [];
    const quotationNumberById = new Map(
      quotes.map((quote) => [quote.id, quote.documentNumber]),
    );
    const enrichedOrder = order as typeof order & {
      rfqNumber?: string | null;
      awardNumber?: string | null;
    };
    return (order.lines as PurchaseOrderLine[]).map((line) => ({
      purchaseOrderLineId: line.id,
      purchaseRequisitionLineId: line.purchaseRequisitionLineId,
      sourcingEventLineId: line.sourcingEventLineId,
      purchaseRequisitionId:
        (line.sourcingEventLineId
          ? sourceLineById.get(line.sourcingEventLineId)?.purchaseRequisitionId
          : null) ?? null,
      awardLineId: line.sourcingEventAwardLineId,
      quotationId: line.supplierQuotationId,
      quotationLineId: line.supplierQuotationLineId,
      quantity: line.quantity,
      unitPrice: asMoney(line.unitPrice),
      shippingAmount: asMoney(line.shippingAmount),
      taxAmount: asMoney(line.taxAmount),
      totalAmount: asMoney(line.lineTotal),
      rfqNumber: enrichedOrder.rfqNumber ?? null,
      awardNumber: enrichedOrder.awardNumber ?? null,
      quotationNumber: line.supplierQuotationId
        ? (quotationNumberById.get(line.supplierQuotationId) ?? null)
        : null,
      ...lineInfo(line),
    }));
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
    return this.mapOrderResponses(rows, tenantId);
  }

  async createFromPr(
    prId: string,
    dto: CreatePurchaseOrderFromPrDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireBuyer(user);
    const existing = await this.generations.findOne({
      where: { tenantId, idempotencyKey: dto.idempotencyKey },
    });
    if (existing) {
      const orders = await this.orders.find({
        where: { purchaseOrderGenerationId: existing.id, tenantId },
      });
      return {
        purchaseOrders: await Promise.all(
          orders.map((row) => this.mapOrderResponse(row)),
        ),
      };
    }
    const supplier = await this.dataSource
      .getRepository(BuyerSupplierRelationship)
      .findOne({
        where: {
          buyerTenantId: tenantId,
          supplierTenantId: dto.supplierId,
          status: 'active',
        },
      });
    if (!supplier)
      throw new BadRequestException('Active supplier relationship is required');

    const created = await this.dataSource.transaction(async (manager) => {
      const pr = await manager
        .getRepository(PurchaseRequisition)
        .createQueryBuilder('pr')
        .setLock('pessimistic_write')
        .where('pr.id = :prId AND pr.tenant_id = :tenantId', { prId, tenantId })
        .getOne();
      if (!pr) throw new NotFoundException('Purchase requisition not found');
      if (pr.status !== 'approved')
        throw new BadRequestException(
          'Approved purchase requisition is required',
        );
      const priorGeneration = await manager
        .getRepository(PurchaseOrderGeneration)
        .findOne({ where: { tenantId, idempotencyKey: dto.idempotencyKey } });
      if (priorGeneration)
        return manager
          .getRepository(PurchaseOrder)
          .findOneByOrFail({
            tenantId,
            purchaseOrderGenerationId: priorGeneration.id,
          });
      const selectedIds = dto.lines.map((line) => line.prLineId);
      if (new Set(selectedIds).size !== selectedIds.length)
        throw new BadRequestException('Duplicate PR lines are not allowed');
      const prLines = await manager
        .getRepository(PurchaseRequisitionLine)
        .find({
          where: { id: In(selectedIds), purchaseRequisitionId: prId, tenantId },
        });
      if (prLines.length !== selectedIds.length)
        throw new BadRequestException('One or more PR lines are invalid');

      const sourced = await manager
        .createQueryBuilder()
        .select('sel.purchase_requisition_line_id', 'lineId')
        .addSelect('SUM(sel.amount)', 'amount')
        .from('sourcing_event_lines', 'sel')
        .innerJoin('sourcing_events', 'se', 'se.id = sel.sourcing_event_id')
        .where(
          'sel.tenant_id = :tenantId AND sel.purchase_requisition_line_id IN (:...ids) AND se.status IN (:...statuses)',
          { tenantId, ids: selectedIds, statuses: ['draft', 'sent'] },
        )
        .groupBy('sel.purchase_requisition_line_id')
        .getRawMany<{ lineId: string; amount: string }>();
      const sourcedAmount = new Map(
        sourced.map((row) => [row.lineId, row.amount]),
      );
      const priorLines = await manager
        .getRepository(PurchaseOrderLine)
        .find({
          where: { tenantId, purchaseRequisitionLineId: In(selectedIds) },
        });
      const priorOrders = priorLines.length
        ? await manager
            .getRepository(PurchaseOrder)
            .find({
              where: {
                id: In(priorLines.map((line) => line.purchaseOrderId)),
                tenantId,
              },
            })
        : [];
      const livePoIds = new Set(
        priorOrders
          .filter((row) => row.status !== 'cancelled')
          .map((row) => row.id),
      );
      const orderedByLine = new Map<string, number>();
      for (const row of priorLines)
        if (livePoIds.has(row.purchaseOrderId))
          orderedByLine.set(
            row.purchaseRequisitionLineId,
            (orderedByLine.get(row.purchaseRequisitionLineId) ?? 0) +
              Number(row.quantity ?? 0),
          );

      const lineById = new Map(prLines.map((line) => [line.id, line]));
      const sourceAmountByLine = new Map<string, number>();
      for (const row of sourced)
        sourceAmountByLine.set(row.lineId, Number(row.amount));
      const prEventLines = await manager
        .getRepository(SourcingEventLine)
        .find({
          where: { tenantId, purchaseRequisitionLineId: In(selectedIds) },
        });
      const approvedAwards = prEventLines.length
        ? await manager
            .getRepository(SourcingEventAward)
            .find({
              where: {
                tenantId,
                status: 'approved',
                sourcingEventId: In(
                  prEventLines.map((row) => row.sourcingEventId),
                ),
              },
            })
        : [];
      const allocations = approvedAwards.length
        ? await manager
            .getRepository(SourcingEventAwardLine)
            .find({
              where: {
                tenantId,
                awardId: In(approvedAwards.map((row) => row.id)),
              },
            })
        : [];
      const allocatedPoLines = allocations.length
        ? await manager
            .getRepository(PurchaseOrderLine)
            .find({
              where: {
                tenantId,
                sourcingEventAwardLineId: In(allocations.map((row) => row.id)),
              },
            })
        : [];
      for (const allocation of allocations) {
        const prLine = lineById.get(allocation.purchaseRequisitionLineId);
        if (!prLine || !Number(prLine.quantity) || !allocation.awardedQuantity)
          continue;
        const convertedQty = allocatedPoLines
          .filter(
            (row) =>
              row.sourcingEventAwardLineId === allocation.id &&
              livePoIds.has(row.purchaseOrderId),
          )
          .reduce((sum, row) => sum + Number(row.quantity ?? 0), 0);
        const remainingQty = Math.max(
          0,
          Number(allocation.awardedQuantity) - convertedQty,
        );
        const reservedAmount =
          (Number(prLine.amount) * remainingQty) / Number(prLine.quantity);
        sourceAmountByLine.set(
          allocation.purchaseRequisitionLineId,
          (sourceAmountByLine.get(allocation.purchaseRequisitionLineId) ?? 0) +
            reservedAmount,
        );
      }
      const dtoByLine = new Map(dto.lines.map((line) => [line.prLineId, line]));
      for (const id of selectedIds) {
        const line = lineById.get(id)!;
        if (line.quantity == null || Number(line.quantity) <= 0)
          throw new BadRequestException(
            'Only quantity based PR lines can be ordered directly',
          );
        const requestLine = dtoByLine.get(id)!;
        const requested = Number(requestLine.quantity);
        if (!(requested > 0))
          throw new BadRequestException('Purchase quantity must be positive');
        if (
          ![
            requestLine.unitPrice,
            requestLine.taxAmount ?? '0',
            requestLine.shippingAmount ?? '0',
          ].every(
            (amount) => Number.isFinite(Number(amount)) && Number(amount) >= 0,
          )
        ) {
          throw new BadRequestException(
            'Unit price, tax and shipping amounts must be non-negative',
          );
        }
        const activeQty = Math.max(
          0,
          Number(line.quantity) - Number(line.cancelledQuantity ?? 0),
        );
        const reservedQty =
          Number(line.amount) > 0
            ? (Number(line.quantity) * (sourceAmountByLine.get(id) ?? 0)) /
              Number(line.amount)
            : 0;
        const orderedQty = orderedByLine.get(id) ?? 0;
        const available = Math.max(0, activeQty - reservedQty - orderedQty);
        if (requested > available + 0.00005)
          throw new ConflictException(
            `Available quantity changed for PR line ${line.lineNumber}`,
          );
      }

      const currency = pr.currency || 'VND';
      const deliveryLocationId =
        dto.deliveryLocationId ?? pr.deliveryLocationId ?? null;
      if (deliveryLocationId) {
        const location = await manager
          .getRepository(DeliveryLocation)
          .findOne({
            where: { id: deliveryLocationId, tenantId, status: 'active' },
          });
        if (!location)
          throw new BadRequestException(
            'Delivery location not found or inactive',
          );
      }
      const prDeliveryAllocations = await manager
        .getRepository(PurchaseRequisitionLineDeliveryAllocation)
        .find({
          where: { tenantId, purchaseRequisitionLineId: In(selectedIds) },
          order: { createdAt: 'ASC' },
        });
      const locationIds = [
        ...new Set([
          ...prDeliveryAllocations.map((row) => row.deliveryLocationId),
          ...(deliveryLocationId ? [deliveryLocationId] : []),
        ]),
      ];
      const locations = locationIds.length
        ? await manager
            .getRepository(DeliveryLocation)
            .find({ where: { tenantId, id: In(locationIds) } })
        : [];
      const locationById = new Map(
        locations.map((location) => [location.id, location]),
      );
      if (
        prDeliveryAllocations.some(
          (allocation) =>
            !locationById.get(allocation.deliveryLocationId) ||
            locationById.get(allocation.deliveryLocationId)?.status !==
              'active',
        )
      ) {
        throw new BadRequestException(
          'A PR delivery location is no longer active',
        );
      }

      const generation = await manager
        .getRepository(PurchaseOrderGeneration)
        .save(
          manager.getRepository(PurchaseOrderGeneration).create({
            tenantId,
            sourceType: 'pr',
            sourcePurchaseRequisitionId: prId,
            sourcingEventId: null,
            awardId: null,
            idempotencyKey: dto.idempotencyKey,
            deliveryLocationId,
            paymentTerms: dto.paymentTerms?.trim() || null,
            createdByUserId: user.sub,
          }),
        );
      const rateSnapshot = await this.resolveRateSnapshot(currency, tenantId);
      const seq = await this.sequences.next(user, 'purchase_order', {
        tenantId,
      });
      const documentNumber = `PO-${String(seq.value).padStart(6, '0')}`;
      const orderLines = dto.lines.map((input, index) => {
        const unitPrice = asMoney(input.unitPrice);
        const itemAmount = multiplyMoneyByRate(unitPrice, input.quantity);
        const taxAmount = asMoney(input.taxAmount);
        const shippingAmount = asMoney(input.shippingAmount);
        const amount = addMoney(
          addMoney(itemAmount, taxAmount),
          shippingAmount,
        );
        return manager.getRepository(PurchaseOrderLine).create({
          tenantId,
          purchaseOrderId: '',
          lineNumber: index + 1,
          purchaseRequisitionLineId: input.prLineId,
          sourcingEventLineId: null,
          sourcingEventAwardLineId: null,
          supplierQuotationId: null,
          supplierQuotationLineId: null,
          unitPrice,
          taxAmount,
          shippingAmount,
          lineTotal: amount,
          quantity: input.quantity,
        });
      });
      const totalAmount = orderLines.reduce(
        (sum, line) => addMoney(sum, line.lineTotal),
        '0.00',
      );
      const shippingTotal = orderLines.reduce(
        (sum, line) => addMoney(sum, line.shippingAmount),
        '0.00',
      );
      const allocationLocationIds = new Set(
        prDeliveryAllocations.map((row) => row.deliveryLocationId),
      );
      const headerDeliveryLocationId =
        allocationLocationIds.size === 1
          ? [...allocationLocationIds][0]
          : prDeliveryAllocations.length
            ? null
            : deliveryLocationId;
      const order = await manager.getRepository(PurchaseOrder).save(
        manager.getRepository(PurchaseOrder).create({
          tenantId,
          sourceType: 'pr',
          sourcePurchaseRequisitionId: prId,
          supplierTenantId: dto.supplierId,
          poDate: dto.poDate ?? new Date().toISOString().slice(0, 10),
          poType: dto.poType ?? pr.requisitionType,
          purchaseOrderGenerationId: generation.id,
          sourcingEventId: null,
          awardId: null,
          documentNumber,
          status: 'draft',
          currency,
          ...rateSnapshot,
          totalAmount,
          shippingAmount: shippingTotal,
          deliveryLocationId: headerDeliveryLocationId,
          paymentTerms: dto.paymentTerms?.trim() || null,
          paymentTermsSnapshot: null,
          deliveryTermsSnapshot: null,
          createdByUserId: user.sub,
        }),
      );
      for (const line of orderLines) line.purchaseOrderId = order.id;
      const savedLines = await manager
        .getRepository(PurchaseOrderLine)
        .save(orderLines);
      const scheduleRepo = manager.getRepository(PurchaseOrderDeliverySchedule);
      const schedules = savedLines.flatMap((poLine, index) => {
        const input = dto.lines[index];
        const prLine = lineById.get(input.prLineId)!;
        const splits = prDeliveryAllocations.filter(
          (allocation) =>
            allocation.purchaseRequisitionLineId === input.prLineId,
        );
        if (!splits.length) {
          return headerDeliveryLocationId
            ? [
                scheduleRepo.create({
                  tenantId,
                  purchaseOrderLineId: poLine.id,
                  deliveryLocationId: headerDeliveryLocationId,
                  deliveryLocationCode:
                    locationById.get(headerDeliveryLocationId)?.code ?? null,
                  deliveryLocationName:
                    locationById.get(headerDeliveryLocationId)?.name ?? null,
                  deliveryAddressSnapshot: null,
                  scheduledQuantity: input.quantity,
                  shippingAmount: poLine.shippingAmount,
                  requestedDeliveryDate: prLine.neededByDate,
                  deliveryTerms: null,
                  receivedQuantity: '0',
                }),
              ]
            : [];
        }
        const inputShipping = Number(poLine.shippingAmount);
        const feeWeightTotal = splits.reduce(
          (sum, split) => sum + Number(split.deliveryFeeAmount),
          0,
        );
        const result = [] as PurchaseOrderDeliverySchedule[];
        let scheduledUnits = 0n;
        let assignedShipping = '0.00';
        splits.forEach((split, splitIndex) => {
          const requestedUnits = quantityUnits(input.quantity);
          const sourceUnits = quantityUnits(prLine.quantity ?? '0');
          const proportionalUnits =
            (requestedUnits * quantityUnits(split.quantity)) / sourceUnits;
          const remainingUnits = requestedUnits - scheduledUnits;
          const splitUnits =
            splitIndex === splits.length - 1
              ? remainingUnits
              : proportionalUnits;
          scheduledUnits += splitUnits;
          const shipping =
            splitIndex === splits.length - 1
              ? asMoney(subMoney(poLine.shippingAmount, assignedShipping))
              : asMoney(
                  inputShipping *
                    (feeWeightTotal > 0
                      ? Number(split.deliveryFeeAmount) / feeWeightTotal
                      : Number(split.quantity) / Number(prLine.quantity)),
                );
          assignedShipping = addMoney(assignedShipping, shipping);
          const location = locationById.get(split.deliveryLocationId)!;
          result.push(
            scheduleRepo.create({
              tenantId,
              purchaseOrderLineId: poLine.id,
              deliveryLocationId: location.id,
              deliveryLocationCode:
                split.deliveryLocationCode ?? location.code ?? null,
              deliveryLocationName: split.deliveryLocationName ?? location.name,
              deliveryAddressSnapshot: split.deliveryAddress ?? null,
              scheduledQuantity: `${splitUnits / 10_000n}.${String(splitUnits % 10_000n).padStart(4, '0')}`,
              shippingAmount: shipping,
              requestedDeliveryDate: prLine.neededByDate,
              deliveryTerms: null,
              receivedQuantity: '0',
            }),
          );
        });
        if (scheduledUnits !== quantityUnits(input.quantity))
          throw new BadRequestException(
            'PR delivery split quantity does not match PO quantity',
          );
        return result;
      });
      if (schedules.length) await scheduleRepo.save(schedules);
      return order;
    });
    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'purchase_order.created_from_pr',
      resourceType: 'purchase_requisition',
      resourceId: prId,
      metadata: {
        purchaseOrderId: created.id,
        supplierId: dto.supplierId,
        lineIds: dto.lines.map((line) => line.prLineId),
      },
    });
    await this.outbox.enqueue({
      idempotencyKey: `purchase-order-created:${created.id}`,
      eventType: 'purchase_order.created',
      payload: {
        purchaseOrderId: created.id,
        documentNumber: created.documentNumber,
        purchaseRequisitionId: prId,
        supplierTenantId: created.supplierTenantId,
        totalAmount: asMoney(created.totalAmount),
      },
    });
    return { purchaseOrders: [await this.mapOrderResponse(created)] };
  }

  async generationPreview(eventId: string, user: RequestUser) {
    const tenantId = this.requireBuyer(user);
    const event = await this.events.findOne({
      where: { id: eventId, tenantId },
    });
    if (!event) throw new NotFoundException('Sourcing event not found');
    if (event.status === 'cancelled' || isRfqCancellationPending(event))
      throw new BadRequestException(
        'RFQ is cancelled or cancellation is pending',
      );
    const award = await this.awards.findOne({
      where: { sourcingEventId: eventId, tenantId, status: 'approved' },
    });
    if (!award) throw new BadRequestException('Approved award is required');
    const rows = (
      await this.awardLines.find({ where: { awardId: award.id, tenantId } })
    ).sort((a, b) => a.id.localeCompare(b.id));
    if (!rows.length) throw new BadRequestException('Award has no lines');
    const quoteIds = [...new Set(rows.map((row) => row.supplierQuotationId))];
    const quotes = await this.quotations.find({
      where: { id: In(quoteIds), buyerTenantId: tenantId },
    });
    const quoteById = new Map(quotes.map((quote) => [quote.id, quote]));
    const lineIds = rows.map((row) => row.supplierQuotationLineId);
    // Quotation lines/fees are owned by the supplier tenant, not the buyer
    // tenant — scoping by buyer tenantId here would never match any row.
    const quoteLines = await this.quoteLines.find({
      where: { id: In(lineIds) },
    });
    const quoteLineById = new Map(quoteLines.map((line) => [line.id, line]));
    const prDeliveries = await this.dataSource
      .getRepository(PurchaseRequisitionLineDeliveryAllocation)
      .find({
        where: {
          tenantId,
          purchaseRequisitionLineId: In(
            rows.map((row) => row.purchaseRequisitionLineId),
          ),
        },
      });
    const deliveryFees = await this.dataSource
      .getRepository(SupplierQuotationLineDeliveryFee)
      .find({ where: { supplierQuotationLineId: In(lineIds) } });
    const feeMap = new Map(
      deliveryFees.map((fee) => [
        `${fee.supplierQuotationLineId}:${fee.deliveryLocationId}`,
        fee,
      ]),
    );
    const eventLines = await this.dataSource
      .getRepository(SourcingEventLine)
      .find({
        where: {
          id: In(rows.map((row) => row.sourcingEventLineId)),
          tenantId,
          sourcingEventId: eventId,
        },
      });
    const prLines = await this.dataSource
      .getRepository(PurchaseRequisitionLine)
      .find({
        where: {
          tenantId,
          id: In(rows.map((row) => row.purchaseRequisitionLineId)),
        },
      });
    const prLineById = new Map(prLines.map((line) => [line.id, line]));
    const prs = prLines.length
      ? await this.dataSource
          .getRepository(PurchaseRequisition)
          .find({
            where: {
              tenantId,
              id: In(prLines.map((line) => line.purchaseRequisitionId)),
            },
          })
      : [];
    const prById = new Map(prs.map((pr) => [pr.id, pr]));
    const itemIds = prLines
      .map((line) => line.itemMasterId)
      .filter((id): id is string => Boolean(id));
    const items = itemIds.length
      ? await this.dataSource
          .getRepository(ItemMaster)
          .find({ where: { tenantId, id: In(itemIds) } })
      : [];
    const itemById = new Map(items.map((item) => [item.id, item]));
    const termsByQuote = new Map<
      string,
      {
        payment: Record<string, unknown> | null;
        delivery: Record<string, unknown> | null;
      }
    >();
    const groups = new Map<
      string,
      {
        supplierId: string;
        currencyCode: string;
        paymentTerms: string | null;
        deliveryTerms: Record<string, unknown> | null;
        lines: unknown[];
        total: string;
      }
    >();
    const fingerprintRows: unknown[] = [];
    const currencyTotals = new Map<string, string>();
    for (const row of rows) {
      const quote = quoteById.get(row.supplierQuotationId);
      const quoteLine = quoteLineById.get(row.supplierQuotationLineId);
      if (
        !quote ||
        quote.supplierTenantId !== row.supplierTenantId ||
        !quoteLine ||
        quoteLine.tenantId !== row.supplierTenantId ||
        quoteLine.supplierQuotationId !== quote.id
      ) {
        throw new BadRequestException(
          'Award references invalid quotation data',
        );
      }
      const terms =
        termsByQuote.get(quote.id) ??
        (await this.procurementTerms.resolveAgreedTermsForQuotation(quote));
      termsByQuote.set(quote.id, terms);
      const paymentTerms =
        paymentTermSummary(terms.payment as PaymentTermSnapshot | null) || null;
      const groupKey = JSON.stringify([
        row.supplierTenantId,
        quote.currency,
        paymentTerms,
        terms.delivery,
      ]);
      const group = groups.get(groupKey) ?? {
        supplierId: row.supplierTenantId,
        currencyCode: quote.currency,
        paymentTerms,
        deliveryTerms: terms.delivery,
        lines: [],
        total: '0.00',
      };
      const price =
        row.unitPriceSnapshot == null ? null : asMoney(row.unitPriceSnapshot);
      const total = asMoney(row.awardedAmount);
      const prLine = prLineById.get(row.purchaseRequisitionLineId);
      const splits = awardDeliverySplits(
        effectiveAwardDeliveryPoints(
          prDeliveries.filter(
            (delivery) =>
              delivery.purchaseRequisitionLineId ===
              row.purchaseRequisitionLineId,
          ),
          prLine,
          row.awardedQuantity,
        ),
        feeMap,
        row.supplierQuotationLineId,
        row.awardedQuantity,
      );
      const shippingAmount = splits.reduce(
        (sum, split) => addMoney(sum, split.shippingAmount),
        '0.00',
      );
      const lineTotal = addMoney(total, shippingAmount);
      const item = prLine?.itemMasterId
        ? itemById.get(prLine.itemMasterId)
        : null;
      const deliveryLocations = splits.map(
        ({ allocation, fee, quantity, shippingAmount: pointShipping }) => ({
          code: allocation.deliveryLocationCode,
          name: allocation.deliveryLocationName,
          address: allocation.deliveryAddress,
          locationId: allocation.deliveryLocationId,
          quantity,
          shippingPrice:
            fee && Number(fee.quantity) > 0
              ? asMoney(Number(fee.feeAmount) / Number(fee.quantity))
              : '0.00',
          shippingAmount: pointShipping,
          deliveryDate: prLine?.neededByDate ?? null,
        }),
      );
      group.lines.push({
        awardAllocationId: row.id,
        rfqLineId: row.sourcingEventLineId,
        prLineId: row.purchaseRequisitionLineId,
        prNumber: prLine
          ? (prById.get(prLine.purchaseRequisitionId)?.documentNumber ?? null)
          : null,
        prLineNumber: prLine?.lineNumber ?? null,
        itemCode: item?.itemCode ?? null,
        itemName: item?.name ?? prLine?.description ?? null,
        uom: item?.defaultUomCode ?? null,
        deliveryLocations,
        quotationLineId: row.supplierQuotationLineId,
        quantity: row.awardedQuantity,
        unitPrice: price,
        taxAmount:
          row.taxAmountSnapshot == null ? null : asMoney(row.taxAmountSnapshot),
        shippingAmount,
        totalAmount: lineTotal,
      });
      group.total = addMoney(group.total, lineTotal);
      groups.set(groupKey, group);
      currencyTotals.set(
        quote.currency,
        addMoney(currencyTotals.get(quote.currency) ?? '0.00', lineTotal),
      );
      fingerprintRows.push([
        row.id,
        row.supplierTenantId,
        row.supplierQuotationId,
        row.supplierQuotationLineId,
        row.purchaseRequisitionLineId,
        row.awardedQuantity,
        row.unitPriceSnapshot,
        row.taxAmountSnapshot,
        row.awardedAmount,
        quote.currency,
        terms.payment,
        terms.delivery,
        prDeliveries
          .filter(
            (d) =>
              d.purchaseRequisitionLineId === row.purchaseRequisitionLineId,
          )
          .map((d) => [
            d.deliveryLocationId,
            d.quantity,
            feeMap.get(`${row.supplierQuotationLineId}:${d.deliveryLocationId}`)
              ?.feeAmount,
          ]),
      ]);
    }
    const awardVersion = String(award.updatedAt.getTime());
    const previewToken = createHash('sha256')
      .update(JSON.stringify([award.id, awardVersion, fingerprintRows]))
      .digest('hex');
    const grouped = [...groups.entries()].map(([groupId, group]) => ({
      groupId,
      ...group,
    }));
    return {
      rfqId: eventId,
      rfqNumber: event.documentNumber,
      awardId: award.id,
      awardNumber: award.documentNumber,
      awardVersion,
      previewToken,
      summary: {
        totalSuppliers: new Set(rows.map((row) => row.supplierTenantId)).size,
        totalSourcePRs: new Set(
          eventLines.map((line) => line.purchaseRequisitionId),
        ).size,
        totalItems: rows.length,
        expectedPurchaseOrders: grouped.length,
        allocationCoverage: 100,
        currencyTotals: [...currencyTotals].map(([currencyCode, amount]) => ({
          currencyCode,
          amount,
        })),
      },
      groups: grouped,
      validation: {
        isValid:
          fingerprintRows.length === rows.length &&
          rows.every(
            (row) =>
              row.unitPriceSnapshot != null &&
              row.taxAmountSnapshot != null &&
              row.awardedQuantity != null,
          ),
        blockingIssues: rows
          .filter(
            (row) =>
              row.unitPriceSnapshot == null ||
              row.taxAmountSnapshot == null ||
              row.awardedQuantity == null,
          )
          .map((row) => ({
            code: 'AWARD_SNAPSHOT_INCOMPLETE',
            severity: 'blocking',
            messageKey: 'purchaseOrder.validation.awardSnapshotMissing',
            awardAllocationId: row.id,
          })),
        warnings: [],
      },
    };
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
    if (event.status === 'cancelled' || isRfqCancellationPending(event))
      throw new BadRequestException(
        'RFQ is cancelled or cancellation is pending',
      );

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
    const preview = await this.generationPreview(eventId, user);
    if (
      dto.awardVersion !== preview.awardVersion ||
      dto.previewToken !== preview.previewToken
    ) {
      throw new ConflictException({
        code: 'PO_PREVIEW_OUTDATED',
        message:
          'Award changed after preview. Refresh before generating purchase orders.',
      });
    }

    const deliveryLocationSnapshot = dto.deliveryLocationId
      ? await this.deliveryLocations.findOne({
          where: { id: dto.deliveryLocationId, tenantId },
        })
      : null;
    if (dto.deliveryLocationId) {
      if (
        !deliveryLocationSnapshot ||
        deliveryLocationSnapshot.status !== 'active'
      ) {
        throw new BadRequestException(
          'Delivery location not found or inactive',
        );
      }
    }

    const quoteIds = [
      ...new Set(awardLineRows.map((l) => l.supplierQuotationId)),
    ];
    const quotes = await this.quotations.find({
      where: { id: In(quoteIds), buyerTenantId: tenantId },
    });
    const quoteById = new Map(quotes.map((q) => [q.id, q]));

    const qLineIds = awardLineRows.map((l) => l.supplierQuotationLineId);
    // Supplier-owned rows: do not scope by buyer tenantId (see preview).
    const qLines = await this.quoteLines.find({
      where: { id: In(qLineIds) },
    });
    const qLineById = new Map(qLines.map((l) => [l.id, l]));
    const sourceEventLines = await this.dataSource
      .getRepository(SourcingEventLine)
      .find({
        where: {
          id: In(awardLineRows.map((row) => row.sourcingEventLineId)),
          tenantId,
          sourcingEventId: eventId,
        },
      });
    const sourceEventLineById = new Map(
      sourceEventLines.map((line) => [line.id, line]),
    );
    const prDeliveryAllocations = await this.dataSource
      .getRepository(PurchaseRequisitionLineDeliveryAllocation)
      .find({
        where: {
          tenantId,
          purchaseRequisitionLineId: In(
            awardLineRows.map((row) => row.purchaseRequisitionLineId),
          ),
        },
      });
    const awardedPrLines = await this.dataSource
      .getRepository(PurchaseRequisitionLine)
      .find({
        where: {
          tenantId,
          id: In(awardLineRows.map((row) => row.purchaseRequisitionLineId)),
        },
      });
    const awardedPrLineById = new Map(
      awardedPrLines.map((line) => [line.id, line]),
    );
    const quotationDeliveryFees = await this.dataSource
      .getRepository(SupplierQuotationLineDeliveryFee)
      .find({
        where: { supplierQuotationLineId: In(qLineIds) },
      });
    const feesByQuoteLineLocation = new Map(
      quotationDeliveryFees.map((fee) => [
        `${fee.supplierQuotationLineId}:${fee.deliveryLocationId}`,
        fee,
      ]),
    );

    const byCommercialGroup = new Map<string, SourcingEventAwardLine[]>();
    const termsByQuotation = new Map<
      string,
      {
        payment: Record<string, unknown> | null;
        delivery: Record<string, unknown> | null;
      }
    >();
    for (const row of awardLineRows) {
      const quote = quoteById.get(row.supplierQuotationId);
      const qLine = qLineById.get(row.supplierQuotationLineId);
      const sourceLine = sourceEventLineById.get(row.sourcingEventLineId);
      if (
        !quote ||
        quote.buyerTenantId !== tenantId ||
        quote.sourcingEventId !== eventId ||
        quote.supplierTenantId !== row.supplierTenantId ||
        !qLine ||
        qLine.tenantId !== row.supplierTenantId ||
        qLine.supplierQuotationId !== quote.id ||
        qLine.sourcingEventLineId !== row.sourcingEventLineId ||
        !sourceLine ||
        sourceLine.purchaseRequisitionLineId !== row.purchaseRequisitionLineId
      ) {
        throw new BadRequestException(
          'Award references invalid quotation data',
        );
      }
      if (
        row.unitPriceSnapshot == null ||
        row.taxAmountSnapshot == null ||
        row.awardedQuantity == null
      ) {
        throw new BadRequestException(
          'Approved award price snapshot is incomplete',
        );
      }
      let terms = termsByQuotation.get(quote.id);
      if (!terms) {
        terms =
          await this.procurementTerms.resolveAgreedTermsForQuotation(quote);
        termsByQuotation.set(quote.id, terms);
      }
      const paymentKey =
        dto.paymentTerms?.trim() ||
        paymentTermSummary(terms.payment as PaymentTermSnapshot | null) ||
        '';
      const deliveryKey = JSON.stringify(terms.delivery ?? null);
      const groupKey = JSON.stringify([
        row.supplierTenantId,
        quote.currency,
        paymentKey,
        deliveryKey,
      ]);
      const bucket = byCommercialGroup.get(groupKey) ?? [];
      bucket.push(row);
      byCommercialGroup.set(groupKey, bucket);
    }

    const createdOrderIds: string[] = [];

    const persistPurchaseOrders = () =>
      this.dataSource.transaction(async (manager) => {
        const prIds = [
          ...new Set(
            awardLineRows
              .map(
                (row) =>
                  sourceEventLineById.get(row.sourcingEventLineId)
                    ?.purchaseRequisitionId,
              )
              .filter((value): value is string => Boolean(value)),
          ),
        ];
        if (prIds.length) {
          await manager
            .getRepository(PurchaseRequisition)
            .createQueryBuilder('pr')
            .setLock('pessimistic_write')
            .where('pr.id IN (:...prIds) AND pr.tenant_id = :tenantId', {
              prIds,
              tenantId,
            })
            .getMany();
        }
        const prLineIds = [
          ...new Set(awardLineRows.map((row) => row.purchaseRequisitionLineId)),
        ];
        const sourcePrLines = await manager
          .getRepository(PurchaseRequisitionLine)
          .find({ where: { tenantId, id: In(prLineIds) } });
        if (sourcePrLines.length !== prLineIds.length)
          throw new BadRequestException('Award references missing PR lines');
        const previousLines = await manager
          .getRepository(PurchaseOrderLine)
          .find({
            where: { tenantId, purchaseRequisitionLineId: In(prLineIds) },
          });
        const previousOrders = previousLines.length
          ? await manager
              .getRepository(PurchaseOrder)
              .find({
                where: {
                  tenantId,
                  id: In(previousLines.map((line) => line.purchaseOrderId)),
                },
              })
          : [];
        const activeOrderIds = new Set(
          previousOrders
            .filter((order) => order.status !== 'cancelled')
            .map((order) => order.id),
        );
        for (const source of sourcePrLines) {
          const ordered = previousLines
            .filter(
              (line) =>
                line.purchaseRequisitionLineId === source.id &&
                activeOrderIds.has(line.purchaseOrderId),
            )
            .reduce(
              (sum, line) => sum + quantityUnits(line.quantity ?? '0'),
              0n,
            );
          const creating = awardLineRows
            .filter((line) => line.purchaseRequisitionLineId === source.id)
            .reduce(
              (sum, line) => sum + quantityUnits(line.awardedQuantity ?? '0'),
              0n,
            );
          const available =
            quantityUnits(source.quantity ?? '0') -
            quantityUnits(source.cancelledQuantity ?? '0');
          if (ordered + creating > available)
            throw new ConflictException(
              `Award quantity exceeds remaining PR quantity for line ${source.lineNumber}`,
            );
        }
        const genRepo = manager.getRepository(PurchaseOrderGeneration);
        const orderRepo = manager.getRepository(PurchaseOrder);
        const lineRepo = manager.getRepository(PurchaseOrderLine);
        const scheduleRepo = manager.getRepository(
          PurchaseOrderDeliverySchedule,
        );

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

        for (const supplierAwardLines of byCommercialGroup.values()) {
          const supplierTenantId = supplierAwardLines[0].supplierTenantId;
          const quote = quoteById.get(
            supplierAwardLines[0].supplierQuotationId,
          );
          const currency = quote?.currency ?? 'VND';
          const rateSnapshot = await this.resolveRateSnapshot(
            currency,
            tenantId,
          );

          const seq = await this.sequences.next(user, 'purchase_order', {
            tenantId,
          });
          const documentNumber = `PO-${String(seq.value).padStart(6, '0')}`;

          let total = '0.00';
          let shippingTotal = '0.00';
          const poLinePayloads: PurchaseOrderLine[] = [];

          supplierAwardLines.forEach((awardLine, index) => {
            const qLine = qLineById.get(awardLine.supplierQuotationLineId);
            if (!qLine) {
              throw new BadRequestException(
                'Award references missing quote line',
              );
            }
            const shippingAmount = awardDeliverySplits(
              effectiveAwardDeliveryPoints(
                prDeliveryAllocations.filter(
                  (allocation) =>
                    allocation.purchaseRequisitionLineId ===
                    awardLine.purchaseRequisitionLineId,
                ),
                awardedPrLineById.get(awardLine.purchaseRequisitionLineId),
                awardLine.awardedQuantity,
              ),
              feesByQuoteLineLocation,
              awardLine.supplierQuotationLineId,
              awardLine.awardedQuantity,
            ).reduce(
              (sum, split) => addMoney(sum, split.shippingAmount),
              '0.00',
            );
            const lineTotal = addMoney(
              asMoney(awardLine.awardedAmount),
              shippingAmount,
            );
            total = addMoney(total, lineTotal);
            shippingTotal = addMoney(shippingTotal, shippingAmount);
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
                shippingAmount,
                lineTotal,
                quantity: awardLine.awardedQuantity,
              }),
            );
          });

          const agreedTerms = quote
            ? termsByQuotation.get(quote.id)
            : undefined;
          const order = await orderRepo.save(
            orderRepo.create({
              tenantId,
              poDate: dto.poDate ?? new Date().toISOString().slice(0, 10),
              poType: dto.poType ?? null,
              supplierTenantId,
              purchaseOrderGenerationId: generation.id,
              sourcingEventId: eventId,
              awardId: award.id,
              documentNumber,
              status: 'draft',
              currency,
              ...rateSnapshot,
              totalAmount: total,
              shippingAmount: shippingTotal,
              deliveryLocationId: dto.deliveryLocationId ?? null,
              paymentTerms:
                dto.paymentTerms?.trim() ||
                paymentTermSummary(
                  agreedTerms?.payment as PaymentTermSnapshot | null,
                ) ||
                null,
              paymentTermsSnapshot: agreedTerms?.payment ?? null,
              deliveryTermsSnapshot: agreedTerms?.delivery ?? null,
              createdByUserId: user.sub,
            }),
          );
          createdOrderIds.push(order.id);

          for (const payload of poLinePayloads) {
            payload.purchaseOrderId = order.id;
          }
          const savedLines = await lineRepo.save(poLinePayloads);
          const schedules = savedLines.flatMap((poLine) => {
            const prLineAllocations = effectiveAwardDeliveryPoints(
              prDeliveryAllocations.filter(
                (row) =>
                  row.purchaseRequisitionLineId ===
                  poLine.purchaseRequisitionLineId,
              ),
              awardedPrLineById.get(poLine.purchaseRequisitionLineId),
              poLine.quantity,
            );
            if (!prLineAllocations.length && dto.deliveryLocationId) {
              return [
                scheduleRepo.create({
                  tenantId,
                  purchaseOrderLineId: poLine.id,
                  deliveryLocationId: dto.deliveryLocationId,
                  scheduledQuantity: poLine.quantity ?? '0',
                  shippingAmount: '0.00',
                  deliveryLocationCode: deliveryLocationSnapshot?.code ?? null,
                  deliveryLocationName: deliveryLocationSnapshot?.name ?? null,
                  deliveryAddressSnapshot: deliveryLocationSnapshot
                    ? [
                        deliveryLocationSnapshot.city,
                        deliveryLocationSnapshot.postalCode,
                        deliveryLocationSnapshot.country,
                      ]
                        .filter(Boolean)
                        .join(', ')
                    : null,
                  requestedDeliveryDate: null,
                  deliveryTerms: null,
                  receivedQuantity: '0',
                }),
              ];
            }
            const rows = awardDeliverySplits(
              prLineAllocations,
              feesByQuoteLineLocation,
              poLine.supplierQuotationLineId!,
              poLine.quantity,
            ).map(({ allocation, fee, quantity, shippingAmount }) => {
              return scheduleRepo.create({
                tenantId,
                purchaseOrderLineId: poLine.id,
                deliveryLocationId: allocation.deliveryLocationId,
                deliveryLocationCode:
                  fee?.deliveryLocationCode ?? allocation.deliveryLocationCode,
                deliveryLocationName:
                  fee?.deliveryLocationName ?? allocation.deliveryLocationName,
                deliveryAddressSnapshot:
                  fee?.deliveryAddress ?? allocation.deliveryAddress,
                scheduledQuantity: quantity,
                shippingAmount,
                requestedDeliveryDate: null,
                deliveryTerms:
                  (poLine.supplierQuotationId
                    ? termsByQuotation.get(poLine.supplierQuotationId)?.delivery
                    : null) ?? null,
                receivedQuantity: '0',
              });
            });
            if (
              rows.length &&
              rows.reduce(
                (sum, row) => sum + quantityUnits(row.scheduledQuantity),
                0n,
              ) !== quantityUnits(poLine.quantity ?? '0')
            ) {
              throw new BadRequestException(
                'Delivery schedule quantity does not match awarded quantity',
              );
            }
            return rows;
          });
          if (schedules.length) await scheduleRepo.save(schedules);
        }
      });
    try {
      await persistPurchaseOrders();
    } catch (error) {
      const driverError = (error as { driverError?: { code?: string } })
        .driverError;
      if (driverError?.code !== '23505') throw error;
      const racedGeneration = await this.generations.findOne({
        where: { tenantId, sourcingEventId: eventId, awardId: award.id },
      });
      if (!racedGeneration) throw error;
      const racedOrders = await this.orders.find({
        where: { purchaseOrderGenerationId: racedGeneration.id, tenantId },
        order: { documentNumber: 'ASC' },
      });
      return {
        generationId: racedGeneration.id,
        purchaseOrders: await Promise.all(
          racedOrders.map((order) => this.mapOrderResponse(order)),
        ),
      };
    }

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
    const config = await this.procurementConfigs.findOne({
      where: { tenantId },
    });
    const baseCurrency =
      config?.settings?.defaultCurrency?.toUpperCase() ?? 'VND';
    if (currency === baseCurrency)
      return {
        baseCurrency,
        exchangeRate: '1',
        exchangeRateDate: new Date().toISOString().slice(0, 10),
        exchangeRateSource: 'same_currency',
      };
    const source = await this.currencies.findOne({
      where: { tenantId, code: currency, status: 'active' },
    });
    const base = await this.currencies.findOne({
      where: { tenantId, code: baseCurrency, status: 'active' },
    });
    if (!source || !base)
      throw new BadRequestException(
        'Active currencies are required to create a PO',
      );
    const direct = await this.currencyRates.findOne({
      where: { tenantId, fromCurrencyId: source.id, toCurrencyId: base.id },
    });
    const reverse =
      direct ??
      (await this.currencyRates.findOne({
        where: { tenantId, fromCurrencyId: base.id, toCurrencyId: source.id },
      }));
    if (!reverse)
      throw new BadRequestException(
        `No exchange rate available for ${currency} to ${baseCurrency}`,
      );
    return {
      baseCurrency,
      exchangeRate: direct
        ? direct.rate
        : (1 / Number(reverse.rate)).toFixed(10),
      exchangeRateDate: reverse.rateDate,
      exchangeRateSource: reverse.source,
    };
  }
}
