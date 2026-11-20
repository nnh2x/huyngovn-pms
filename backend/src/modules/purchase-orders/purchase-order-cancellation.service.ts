import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import { GoodsReceipt } from '../../database/entities/goods-receipt.entity';
import { PaymentRequest } from '../../database/entities/payment-request.entity';
import { PurchaseOrder } from '../../database/entities/purchase-order.entity';
import { SupplierInvoice } from '../../database/entities/supplier-invoice.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { OutboxService } from '../common-services/outbox.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { CancelPurchaseOrderDto } from './dto/create-po-amendment.dto';

@Injectable()
export class PurchaseOrderCancellationService {
  constructor(
    @InjectRepository(PurchaseOrder)
    private readonly orders: Repository<PurchaseOrder>,
    @InjectRepository(GoodsReceipt)
    private readonly receipts: Repository<GoodsReceipt>,
    @InjectRepository(SupplierInvoice)
    private readonly invoices: Repository<SupplierInvoice>,
    @InjectRepository(PaymentRequest)
    private readonly payments: Repository<PaymentRequest>,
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

  async cancel(
    purchaseOrderId: string,
    dto: CancelPurchaseOrderDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireBuyer(user);
    const order = await this.orders.findOne({
      where: { id: purchaseOrderId, tenantId },
    });
    if (!order) throw new NotFoundException('Purchase order not found');

    if (
      order.cancelIdempotencyKey === dto.idempotencyKey &&
      order.status === 'cancelled'
    ) {
      return order;
    }

    if (order.status === 'cancelled') {
      throw new BadRequestException('Purchase order already cancelled');
    }
    if (order.status !== 'issued' && order.status !== 'approved') {
      throw new BadRequestException(
        'Only approved or issued purchase orders can be cancelled',
      );
    }

    const postedGrn = await this.receipts.findOne({
      where: { tenantId, purchaseOrderId, status: 'posted' },
    });
    if (postedGrn) {
      throw new BadRequestException(
        'Cannot cancel purchase order with posted goods receipts',
      );
    }

    const submittedInvoice = await this.invoices.findOne({
      where: {
        tenantId,
        purchaseOrderId,
        status: Not('draft'),
      },
    });
    if (submittedInvoice) {
      throw new BadRequestException(
        'Cannot cancel purchase order with submitted supplier invoices',
      );
    }

    const invoiceIds = (
      await this.invoices.find({
        where: { tenantId, purchaseOrderId },
        select: ['id'],
      })
    ).map((row) => row.id);
    if (invoiceIds.length > 0) {
      const postedPayment = await this.payments.findOne({
        where: {
          tenantId,
          supplierInvoiceId: In(invoiceIds),
          status: 'posted',
        },
      });
      if (postedPayment) {
        throw new BadRequestException(
          'Cannot cancel purchase order with posted payments',
        );
      }
    }

    order.status = 'cancelled';
    order.cancellationReason = dto.reason;
    order.cancelledAt = new Date();
    order.cancelIdempotencyKey = dto.idempotencyKey;
    const saved = await this.orders.save(order);

    await this.outbox.enqueue({
      idempotencyKey: `purchase-order-cancelled:${order.id}`,
      eventType: 'purchase_order.cancelled',
      payload: {
        purchaseOrderId: order.id,
        reason: dto.reason,
      },
    });

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'purchase_order.cancelled',
      resourceType: 'purchase_order',
      resourceId: order.id,
      metadata: { reason: dto.reason },
    });

    return saved;
  }
}