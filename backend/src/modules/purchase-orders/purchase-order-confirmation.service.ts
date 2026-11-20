import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PurchaseOrderConfirmationEvent } from '../../database/entities/purchase-order-confirmation-event.entity';
import type { PurchaseOrderSupplierConfirmationStatus } from '../../database/entities/purchase-order.entity';
import { PurchaseOrder } from '../../database/entities/purchase-order.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { OutboxService } from '../common-services/outbox.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import type {
  BuyerPoConfirmationRespondDto,
  SupplierPoConfirmationDto,
} from './dto/supplier-po-confirmation.dto';

@Injectable()
export class PurchaseOrderConfirmationService {
  constructor(
    @InjectRepository(PurchaseOrder)
    private readonly orders: Repository<PurchaseOrder>,
    @InjectRepository(PurchaseOrderConfirmationEvent)
    private readonly events: Repository<PurchaseOrderConfirmationEvent>,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  private async loadForSupplier(
    id: string,
    user: RequestUser,
  ): Promise<PurchaseOrder> {
    if (user.role !== 'supplier' || !user.tenantId) {
      throw new ForbiddenException();
    }
    const order = await this.orders.findOne({
      where: { id, supplierTenantId: user.tenantId },
    });
    if (!order) throw new NotFoundException('Purchase order not found');
    if (order.status !== 'issued') {
      throw new BadRequestException('Only issued purchase orders are visible');
    }
    return order;
  }

  private async loadForBuyer(
    id: string,
    user: RequestUser,
  ): Promise<PurchaseOrder> {
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    const order = await this.orders.findOne({
      where: { id, tenantId: user.tenantId },
    });
    if (!order) throw new NotFoundException('Purchase order not found');
    return order;
  }

  async listEvents(purchaseOrderId: string, user: RequestUser) {
    if (user.role === 'supplier') {
      await this.loadForSupplier(purchaseOrderId, user);
    } else {
      await this.loadForBuyer(purchaseOrderId, user);
    }
    return this.events.find({
      where: { purchaseOrderId },
      order: { createdAt: 'ASC' },
    });
  }

  async supplierAction(
    purchaseOrderId: string,
    dto: SupplierPoConfirmationDto,
    user: RequestUser,
  ) {
    const prior = await this.events.findOne({
      where: { idempotencyKey: dto.idempotencyKey },
    });
    if (prior) {
      if (prior.purchaseOrderId !== purchaseOrderId) {
        throw new BadRequestException('Idempotency key reused');
      }
      return prior;
    }

    const order = await this.loadForSupplier(purchaseOrderId, user);
    if (order.supplierConfirmationStatus !== 'pending') {
      throw new BadRequestException('Confirmation already recorded');
    }

    let nextStatus: PurchaseOrderSupplierConfirmationStatus;
    if (dto.action === 'acknowledge') {
      nextStatus = 'acknowledged';
    } else if (dto.action === 'reject') {
      nextStatus = 'rejected';
    } else {
      if (!dto.proposedDeliveryDate?.trim()) {
        throw new BadRequestException('Proposed delivery date required');
      }
      nextStatus = 'change_requested';
    }

    const event = await this.events.save(
      this.events.create({
        tenantId: order.tenantId,
        purchaseOrderId: order.id,
        actorRole: 'supplier',
        actorUserId: user.sub,
        eventType: dto.action,
        message: dto.message?.trim() ?? null,
        proposedDeliveryDate: dto.proposedDeliveryDate?.trim() ?? null,
        idempotencyKey: dto.idempotencyKey,
      }),
    );

    order.supplierConfirmationStatus = nextStatus;
    await this.orders.save(order);

    await this.outbox.enqueue({
      idempotencyKey: `po-supplier-confirm:${event.id}`,
      eventType: 'purchase_order.supplier_confirmation',
      payload: {
        purchaseOrderId: order.id,
        buyerTenantId: order.tenantId,
        supplierTenantId: order.supplierTenantId,
        eventType: dto.action,
      },
    });

    await this.audit.log({
      tenantId: order.tenantId,
      actorUserId: user.sub,
      action: `purchase_order.supplier_${dto.action}`,
      resourceType: 'purchase_order',
      resourceId: order.id,
    });

    return event;
  }

  async buyerRespond(
    purchaseOrderId: string,
    dto: BuyerPoConfirmationRespondDto,
    user: RequestUser,
  ) {
    const prior = await this.events.findOne({
      where: { idempotencyKey: dto.idempotencyKey },
    });
    if (prior) return prior;

    const order = await this.loadForBuyer(purchaseOrderId, user);
    if (order.supplierConfirmationStatus !== 'change_requested') {
      throw new BadRequestException('No pending date change request');
    }

    const event = await this.events.save(
      this.events.create({
        tenantId: order.tenantId,
        purchaseOrderId: order.id,
        actorRole: 'buyer',
        actorUserId: user.sub,
        eventType: 'buyer_response',
        message: dto.message.trim(),
        proposedDeliveryDate: null,
        idempotencyKey: dto.idempotencyKey,
      }),
    );

    order.supplierConfirmationStatus = 'pending';
    await this.orders.save(order);

    return event;
  }
}
