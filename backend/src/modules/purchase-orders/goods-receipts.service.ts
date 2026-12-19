import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import {
  DataSource,
  ILike,
  In,
  Repository,
  type FindOptionsWhere,
} from 'typeorm';
import { DeliveryLocation } from '../../database/entities/delivery-location.entity';
import { GoodsReceiptLine } from '../../database/entities/goods-receipt-line.entity';
import { GoodsReceipt } from '../../database/entities/goods-receipt.entity';
import { PoDeliveryShipment } from '../../database/entities/po-delivery-shipment.entity';
import { ProcurementConfig } from '../../database/entities/procurement-config.entity';
import { PurchaseOrderLine } from '../../database/entities/purchase-order-line.entity';
import { PurchaseOrder } from '../../database/entities/purchase-order.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { OutboxService } from '../common-services/outbox.service';
import { SequencesService } from '../common-services/sequences.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import {
  addQuantities,
  formatQuantity,
  maxReceivableQuantity,
  parseQuantity,
} from '../fulfillment/quantity';
import type {
  CreateGoodsReceiptDto,
  PostGoodsReceiptDto,
} from './dto/create-goods-receipt.dto';

@Injectable()
export class GoodsReceiptsService {
  constructor(
    @InjectRepository(PurchaseOrder)
    private readonly orders: Repository<PurchaseOrder>,
    @InjectRepository(PurchaseOrderLine)
    private readonly orderLines: Repository<PurchaseOrderLine>,
    @InjectRepository(GoodsReceipt)
    private readonly receipts: Repository<GoodsReceipt>,
    @InjectRepository(GoodsReceiptLine)
    private readonly receiptLines: Repository<GoodsReceiptLine>,
    @InjectRepository(DeliveryLocation)
    private readonly locations: Repository<DeliveryLocation>,
    @InjectRepository(PoDeliveryShipment)
    private readonly shipments: Repository<PoDeliveryShipment>,
    @InjectRepository(ProcurementConfig)
    private readonly procurementConfigs: Repository<ProcurementConfig>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly sequences: SequencesService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  private requireBuyer(user: RequestUser): string {
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  private mapListItem(receipt: GoodsReceipt) {
    return {
      id: receipt.id,
      documentNumber: receipt.documentNumber,
      status: receipt.status,
      purchaseOrderId: receipt.purchaseOrderId,
      deliveryShipmentId: receipt.deliveryShipmentId,
      postedAt: receipt.postedAt,
      createdAt: receipt.createdAt,
      updatedAt: receipt.updatedAt,
    };
  }

  async list(user: RequestUser, page = 1, limit = 20, search?: string) {
    const tenantId = this.requireBuyer(user);
    const q = search?.trim();
    let where:
      FindOptionsWhere<GoodsReceipt> | FindOptionsWhere<GoodsReceipt>[] = {
      tenantId,
    };
    if (q) {
      const matchedOrders = await this.orders.find({
        where: { tenantId, documentNumber: ILike(`%${q}%`) },
        select: ['id'],
      });
      const purchaseOrderIds = matchedOrders.map((o) => o.id);
      where = [
        { tenantId, documentNumber: ILike(`%${q}%`) },
        ...(purchaseOrderIds.length
          ? [{ tenantId, purchaseOrderId: In(purchaseOrderIds) }]
          : []),
      ];
    }
    const [rows, total] = await this.receipts.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return {
      data: rows.map((row) => this.mapListItem(row)),
      meta: { total, page, limit },
    };
  }

  private async mapReceipt(receipt: GoodsReceipt) {
    const lines = await this.receiptLines.find({
      where: { goodsReceiptId: receipt.id },
      order: { createdAt: 'ASC' },
    });
    return { ...receipt, lines };
  }

  async listForPurchaseOrder(purchaseOrderId: string, user: RequestUser) {
    const tenantId = this.requireBuyer(user);
    const order = await this.orders.findOne({
      where: { id: purchaseOrderId, tenantId },
    });
    if (!order) throw new NotFoundException('Purchase order not found');
    const rows = await this.receipts.find({
      where: { purchaseOrderId, tenantId },
      order: { createdAt: 'ASC' },
    });
    return Promise.all(rows.map((row) => this.mapReceipt(row)));
  }

  async get(id: string, user: RequestUser) {
    const tenantId = this.requireBuyer(user);
    const receipt = await this.receipts.findOne({ where: { id, tenantId } });
    if (!receipt) throw new NotFoundException('Goods receipt not found');
    return this.mapReceipt(receipt);
  }

  async create(
    purchaseOrderId: string,
    dto: CreateGoodsReceiptDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireBuyer(user);
    const order = await this.orders.findOne({
      where: { id: purchaseOrderId, tenantId },
    });
    if (!order) throw new NotFoundException('Purchase order not found');
    if (order.status !== 'issued') {
      throw new BadRequestException('Purchase order must be issued');
    }

    const existing = await this.receipts.findOne({
      where: { tenantId, createIdempotencyKey: dto.idempotencyKey },
    });
    if (existing) {
      return this.mapReceipt(existing);
    }

    const location = await this.locations.findOne({
      where: { id: dto.deliveryLocationId, tenantId },
    });
    if (!location) {
      throw new BadRequestException('Invalid delivery location');
    }

    if (dto.deliveryShipmentId) {
      const shipment = await this.shipments.findOne({
        where: {
          id: dto.deliveryShipmentId,
          tenantId,
          purchaseOrderId: order.id,
        },
      });
      if (!shipment) {
        throw new BadRequestException('Invalid delivery shipment');
      }
    }

    const poLines = await this.orderLines.find({
      where: { purchaseOrderId: order.id, tenantId },
    });
    const poLineById = new Map(poLines.map((line) => [line.id, line]));

    for (const line of dto.lines) {
      const accepted = line.quantityAccepted ?? '0';
      const rejected = line.quantityRejected ?? '0';
      parseQuantity(accepted);
      parseQuantity(rejected);
      if (parseQuantity(accepted) === 0 && parseQuantity(rejected) === 0) {
        throw new BadRequestException(
          'Line must have accepted or rejected qty',
        );
      }
      if (!poLineById.has(line.purchaseOrderLineId)) {
        throw new BadRequestException('Invalid purchase order line');
      }
    }

    const seq = await this.sequences.next(user, 'goods_receipt');
    const documentNumber = `GRN-${String(seq.value).padStart(6, '0')}`;

    return this.dataSource.transaction(async (manager) => {
      const receiptRepo = manager.getRepository(GoodsReceipt);
      const lineRepo = manager.getRepository(GoodsReceiptLine);

      const receipt = receiptRepo.create({
        tenantId,
        purchaseOrderId: order.id,
        deliveryShipmentId: dto.deliveryShipmentId ?? null,
        deliveryLocationId: dto.deliveryLocationId,
        documentNumber,
        status: 'draft',
        createIdempotencyKey: dto.idempotencyKey,
        createdByUserId: user.sub,
      });
      await receiptRepo.save(receipt);

      for (const line of dto.lines) {
        await lineRepo.save(
          lineRepo.create({
            tenantId,
            goodsReceiptId: receipt.id,
            purchaseOrderLineId: line.purchaseOrderLineId,
            quantityAccepted: formatQuantity(
              parseQuantity(line.quantityAccepted),
            ),
            quantityRejected: formatQuantity(
              parseQuantity(line.quantityRejected ?? '0'),
            ),
            rejectionReason: line.rejectionReason?.trim() ?? null,
          }),
        );
      }

      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'goods_receipt.created',
        resourceType: 'goods_receipt',
        resourceId: receipt.id,
        metadata: { purchaseOrderId: order.id, documentNumber },
      });

      return this.mapReceipt(receipt);
    });
  }

  async post(id: string, dto: PostGoodsReceiptDto, user: RequestUser) {
    const tenantId = this.requireBuyer(user);

    const postedByKey = await this.receipts.findOne({
      where: { tenantId, postIdempotencyKey: dto.idempotencyKey },
    });
    if (postedByKey?.status === 'posted') {
      return this.mapReceipt(postedByKey);
    }

    const tolerance = await this.receivingTolerancePercent(tenantId);

    return this.dataSource.transaction(async (manager) => {
      const receiptRepo = manager.getRepository(GoodsReceipt);
      const lineRepo = manager.getRepository(GoodsReceiptLine);
      const orderLineRepo = manager.getRepository(PurchaseOrderLine);

      const receipt = await receiptRepo.findOne({
        where: { id, tenantId },
      });
      if (!receipt) throw new NotFoundException('Goods receipt not found');
      if (receipt.status === 'posted') {
        if (receipt.postIdempotencyKey === dto.idempotencyKey) {
          return this.mapReceipt(receipt);
        }
        throw new BadRequestException('Goods receipt already posted');
      }
      if (receipt.status !== 'draft') {
        throw new BadRequestException('Invalid goods receipt status');
      }

      const draftLines = await lineRepo.find({
        where: { goodsReceiptId: receipt.id },
      });
      const poLines = await orderLineRepo.find({
        where: { purchaseOrderId: receipt.purchaseOrderId, tenantId },
      });
      const poLineById = new Map(poLines.map((line) => [line.id, line]));

      const postedTotals = await this.postedQuantitiesByPoLine(
        tenantId,
        receipt.purchaseOrderId,
        manager,
      );

      for (const line of draftLines) {
        const poLine = poLineById.get(line.purchaseOrderLineId);
        if (!poLine) throw new BadRequestException('Invalid PO line on GRN');
        const ordered = poLine.quantity ?? '0.0000';
        const cap = maxReceivableQuantity(ordered, tolerance);
        const prior = postedTotals.get(line.purchaseOrderLineId) ?? '0.0000';
        const thisQty = addQuantities(
          line.quantityAccepted,
          line.quantityRejected,
        );
        const next = addQuantities(prior, thisQty);
        if (parseQuantity(next) > parseQuantity(cap)) {
          throw new BadRequestException(
            'Received quantity exceeds PO line with tolerance',
          );
        }
      }

      receipt.status = 'posted';
      receipt.postIdempotencyKey = dto.idempotencyKey;
      receipt.postedAt = new Date();
      receipt.postedByUserId = user.sub;
      await receiptRepo.save(receipt);

      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'goods_receipt.posted',
        resourceType: 'goods_receipt',
        resourceId: receipt.id,
        metadata: {
          purchaseOrderId: receipt.purchaseOrderId,
          documentNumber: receipt.documentNumber,
        },
      });

      await this.outbox.enqueue({
        idempotencyKey: `grn-post:${receipt.id}:${dto.idempotencyKey}`,
        eventType: 'goods_receipt.posted',
        payload: {
          goodsReceiptId: receipt.id,
          purchaseOrderId: receipt.purchaseOrderId,
          documentNumber: receipt.documentNumber,
        },
      });

      return this.mapReceipt(receipt);
    });
  }

  private async receivingTolerancePercent(tenantId: string): Promise<number> {
    const config = await this.procurementConfigs.findOne({
      where: { tenantId },
    });
    const pct = config?.settings?.receivingTolerancePercent;
    return typeof pct === 'number' && pct >= 0 ? pct : 0;
  }

  private async postedQuantitiesByPoLine(
    tenantId: string,
    purchaseOrderId: string,
    manager: DataSource['manager'],
  ): Promise<Map<string, string>> {
    const receiptRepo = manager.getRepository(GoodsReceipt);
    const lineRepo = manager.getRepository(GoodsReceiptLine);

    const posted = await receiptRepo.find({
      where: { tenantId, purchaseOrderId, status: 'posted' },
    });
    const ids = posted.map((row) => row.id);
    if (ids.length === 0) return new Map();

    const lines = await lineRepo
      .createQueryBuilder('line')
      .where('line.tenant_id = :tenantId', { tenantId })
      .andWhere('line.goods_receipt_id IN (:...ids)', { ids })
      .getMany();

    const totals = new Map<string, string>();
    for (const line of lines) {
      const prior = totals.get(line.purchaseOrderLineId) ?? '0.0000';
      const qty = addQuantities(line.quantityAccepted, line.quantityRejected);
      totals.set(line.purchaseOrderLineId, addQuantities(prior, qty));
    }
    return totals;
  }
}
