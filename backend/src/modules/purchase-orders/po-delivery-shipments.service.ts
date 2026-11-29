import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Not, Repository } from 'typeorm';
import { PoDeliveryShipmentLine } from '../../database/entities/po-delivery-shipment-line.entity';
import { PoDeliveryShipment } from '../../database/entities/po-delivery-shipment.entity';
import { PurchaseOrderLine } from '../../database/entities/purchase-order-line.entity';
import { PurchaseOrder } from '../../database/entities/purchase-order.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import {
  addQuantities,
  formatQuantity,
  parseQuantity,
} from '../fulfillment/quantity';
import type { CreateDeliveryShipmentDto } from './dto/create-delivery-shipment.dto';
import type { UpdateDeliveryTrackingDto } from './dto/update-delivery-tracking.dto';

@Injectable()
export class PoDeliveryShipmentsService {
  constructor(
    @InjectRepository(PurchaseOrder)
    private readonly orders: Repository<PurchaseOrder>,
    @InjectRepository(PurchaseOrderLine)
    private readonly orderLines: Repository<PurchaseOrderLine>,
    @InjectRepository(PoDeliveryShipment)
    private readonly shipments: Repository<PoDeliveryShipment>,
    @InjectRepository(PoDeliveryShipmentLine)
    private readonly shipmentLines: Repository<PoDeliveryShipmentLine>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  private async loadOrderForFulfillment(
    purchaseOrderId: string,
    user: RequestUser,
  ): Promise<PurchaseOrder> {
    if (user.role === 'supplier') {
      if (!user.tenantId) throw new ForbiddenException();
      const order = await this.orders.findOne({
        where: { id: purchaseOrderId, supplierTenantId: user.tenantId },
      });
      if (!order) throw new NotFoundException('Purchase order not found');
      if (order.status !== 'issued') {
        throw new BadRequestException('Purchase order must be issued');
      }
      if (order.supplierConfirmationStatus !== 'acknowledged') {
        throw new BadRequestException(
          'Supplier must acknowledge PO before shipping',
        );
      }
      return order;
    }
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    const order = await this.orders.findOne({
      where: { id: purchaseOrderId, tenantId: user.tenantId },
    });
    if (!order) throw new NotFoundException('Purchase order not found');
    if (order.status !== 'issued') {
      throw new BadRequestException('Purchase order must be issued');
    }
    return order;
  }

  private async mapShipment(
    shipment: PoDeliveryShipment,
    lineRepo: Repository<PoDeliveryShipmentLine> = this.shipmentLines,
  ) {
    const lines = await lineRepo.find({
      where: { shipmentId: shipment.id },
      order: { createdAt: 'ASC' },
    });
    return { ...shipment, lines };
  }

  async listForPurchaseOrder(purchaseOrderId: string, user: RequestUser) {
    const order = await this.loadOrderForFulfillment(purchaseOrderId, user);
    const rows = await this.shipments.find({
      where: { purchaseOrderId: order.id, tenantId: order.tenantId },
      order: { shipmentNumber: 'ASC' },
    });
    return Promise.all(rows.map((row) => this.mapShipment(row)));
  }

  async create(
    purchaseOrderId: string,
    dto: CreateDeliveryShipmentDto,
    user: RequestUser,
  ) {
    const order = await this.loadOrderForFulfillment(purchaseOrderId, user);
    const tenantId = order.tenantId;

    const existing = await this.shipments.findOne({
      where: { tenantId, idempotencyKey: dto.idempotencyKey },
    });
    if (existing) {
      return this.mapShipment(existing);
    }

    const poLines = await this.orderLines.find({
      where: { purchaseOrderId: order.id, tenantId },
    });
    const poLineById = new Map(poLines.map((line) => [line.id, line]));

    for (const line of dto.lines) {
      parseQuantity(line.quantity);
      if (!poLineById.has(line.purchaseOrderLineId)) {
        throw new BadRequestException('Invalid purchase order line');
      }
    }

    const shippedByPoLine = await this.cumulativeShipped(tenantId, order.id);
    for (const line of dto.lines) {
      const poLine = poLineById.get(line.purchaseOrderLineId)!;
      const ordered = poLine.quantity ?? '0';
      const prior = shippedByPoLine.get(line.purchaseOrderLineId) ?? '0.0000';
      const next = addQuantities(prior, line.quantity);
      if (parseQuantity(next) > parseQuantity(ordered)) {
        throw new BadRequestException(
          'Shipment quantity exceeds remaining PO quantity',
        );
      }
    }

    return this.dataSource.transaction(async (manager) => {
      const shipmentRepo = manager.getRepository(PoDeliveryShipment);
      const lineRepo = manager.getRepository(PoDeliveryShipmentLine);

      const count = await shipmentRepo.count({
        where: { purchaseOrderId: order.id },
      });

      const shipment = shipmentRepo.create({
        tenantId,
        purchaseOrderId: order.id,
        shipmentNumber: count + 1,
        carrier: dto.carrier?.trim() ?? null,
        waybillNumber: dto.waybillNumber?.trim() ?? null,
        plannedShipDate: dto.plannedShipDate ?? null,
        idempotencyKey: dto.idempotencyKey,
        createdByUserId: user.sub,
      });
      await shipmentRepo.save(shipment);

      for (const line of dto.lines) {
        await lineRepo.save(
          lineRepo.create({
            tenantId,
            shipmentId: shipment.id,
            purchaseOrderLineId: line.purchaseOrderLineId,
            quantity: formatQuantity(parseQuantity(line.quantity)),
          }),
        );
      }

      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'po_delivery_shipment.created',
        resourceType: 'po_delivery_shipment',
        resourceId: shipment.id,
        metadata: { purchaseOrderId: order.id },
      });

      return this.mapShipment(shipment, lineRepo);
    });
  }

  async updateTracking(
    shipmentId: string,
    dto: UpdateDeliveryTrackingDto,
    user: RequestUser,
  ) {
    const shipment = await this.shipments.findOne({
      where: { id: shipmentId },
    });
    if (!shipment) throw new NotFoundException('Shipment not found');

    if (user.role === 'supplier') {
      if (!user.tenantId) throw new ForbiddenException();
      const order = await this.orders.findOne({
        where: {
          id: shipment.purchaseOrderId,
          supplierTenantId: user.tenantId,
        },
      });
      if (!order) throw new NotFoundException('Shipment not found');
    } else if (user.role === 'buyer' || user.role === 'platform_admin') {
      if (!user.tenantId) throw new ForbiddenException();
      assertTenantAccess(shipment.tenantId, user);
    } else {
      throw new ForbiddenException();
    }

    if (dto.trackingStatus !== undefined) {
      shipment.trackingStatus = dto.trackingStatus;
    }
    if (dto.trackingReference !== undefined) {
      shipment.trackingReference = dto.trackingReference?.trim() ?? null;
    }
    if (dto.status !== undefined) {
      shipment.status = dto.status;
    }
    await this.shipments.save(shipment);
    return this.mapShipment(shipment);
  }

  private async cumulativeShipped(
    tenantId: string,
    purchaseOrderId: string,
  ): Promise<Map<string, string>> {
    const shipments = await this.shipments.find({
      where: { tenantId, purchaseOrderId, status: Not('cancelled') },
    });
    const ids = shipments.map((s) => s.id);
    if (ids.length === 0) return new Map();

    const lines = await this.shipmentLines.find({
      where: { shipmentId: In(ids), tenantId },
    });

    const totals = new Map<string, string>();
    for (const line of lines) {
      const prior = totals.get(line.purchaseOrderLineId) ?? '0.0000';
      totals.set(line.purchaseOrderLineId, addQuantities(prior, line.quantity));
    }
    return totals;
  }
}
