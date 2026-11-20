import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  addMoney,
  asMoney,
  compareMoney,
  parseMoney,
} from '../../common/money';
import { PaymentRequest } from '../../database/entities/payment-request.entity';
import { SupplierInvoice } from '../../database/entities/supplier-invoice.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { OutboxService } from '../common-services/outbox.service';
import { SequencesService } from '../common-services/sequences.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import type {
  CreatePaymentRequestDto,
  PostPaymentRequestDto,
} from './dto/create-payment-request.dto';

@Injectable()
export class PaymentRequestsService {
  constructor(
    @InjectRepository(PaymentRequest)
    private readonly payments: Repository<PaymentRequest>,
    @InjectRepository(SupplierInvoice)
    private readonly invoices: Repository<SupplierInvoice>,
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

  async get(id: string, user: RequestUser) {
    const tenantId = this.requireBuyer(user);
    const row = await this.payments.findOne({ where: { id, tenantId } });
    if (!row) throw new NotFoundException('Payment request not found');
    return this.mapPayment(row);
  }

  async listForInvoice(invoiceId: string, user: RequestUser) {
    const tenantId = this.requireBuyer(user);
    const invoice = await this.invoices.findOne({
      where: { id: invoiceId, tenantId },
    });
    if (!invoice) throw new NotFoundException('Supplier invoice not found');
    const rows = await this.payments.find({
      where: { supplierInvoiceId: invoiceId, tenantId },
      order: { createdAt: 'ASC' },
    });
    const mapped = rows.map((row) => this.mapPayment(row));
    const outstanding = await this.outstandingForInvoice(tenantId, invoice);
    return {
      payments: mapped,
      invoiceTotal: asMoney(invoice.totalAmount),
      outstanding,
    };
  }

  async createForInvoice(
    invoiceId: string,
    dto: CreatePaymentRequestDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireBuyer(user);

    const existing = await this.payments.findOne({
      where: { tenantId, createIdempotencyKey: dto.idempotencyKey },
    });
    if (existing) return this.mapPayment(existing);

    const invoice = await this.invoices.findOne({
      where: { id: invoiceId, tenantId },
    });
    if (!invoice) throw new NotFoundException('Supplier invoice not found');
    if (invoice.status !== 'submitted') {
      throw new BadRequestException('Invoice must be submitted');
    }

    const amount = parseMoney(dto.paymentAmount, 'paymentAmount');
    const outstanding = await this.outstandingForInvoice(tenantId, invoice);
    if (compareMoney(amount, outstanding) > 0) {
      throw new BadRequestException(
        'Payment exceeds invoice outstanding amount',
      );
    }
    if (compareMoney(amount, '0.00') <= 0) {
      throw new BadRequestException('Payment amount must be positive');
    }

    const seq = await this.sequences.next(user, 'payment_request');
    const documentNumber = `PAY-${String(seq.value).padStart(6, '0')}`;

    const row = this.payments.create({
      tenantId,
      supplierTenantId: invoice.supplierTenantId,
      supplierInvoiceId: invoice.id,
      documentNumber,
      paymentAmount: amount,
      currency: invoice.currency,
      status: 'draft',
      paymentReference: dto.paymentReference?.trim() ?? null,
      createIdempotencyKey: dto.idempotencyKey,
      createdByUserId: user.sub,
    });
    await this.payments.save(row);

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'payment_request.created',
      resourceType: 'payment_request',
      resourceId: row.id,
      metadata: { supplierInvoiceId: invoice.id, documentNumber, amount },
    });

    return this.mapPayment(row);
  }

  async post(id: string, dto: PostPaymentRequestDto, user: RequestUser) {
    const tenantId = this.requireBuyer(user);

    const byKey = await this.payments.findOne({
      where: { tenantId, postIdempotencyKey: dto.idempotencyKey },
    });
    if (byKey?.status === 'posted') {
      return this.mapPayment(byKey);
    }

    const row = await this.payments.findOne({ where: { id, tenantId } });
    if (!row) throw new NotFoundException('Payment request not found');
    if (row.status === 'posted') {
      if (row.postIdempotencyKey === dto.idempotencyKey) {
        return this.mapPayment(row);
      }
      throw new BadRequestException('Payment already posted');
    }
    if (row.status !== 'draft') {
      throw new BadRequestException('Invalid payment status');
    }

    const invoice = await this.invoices.findOne({
      where: { id: row.supplierInvoiceId, tenantId },
    });
    if (!invoice) throw new NotFoundException('Supplier invoice not found');

    const outstandingExcluding = await this.outstandingForInvoice(
      tenantId,
      invoice,
      row.id,
    );
    if (compareMoney(row.paymentAmount, outstandingExcluding) > 0) {
      throw new BadRequestException(
        'Posted payment would exceed invoice total',
      );
    }

    row.status = 'posted';
    row.postIdempotencyKey = dto.idempotencyKey;
    row.postedAt = new Date();
    await this.payments.save(row);

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'payment_request.posted',
      resourceType: 'payment_request',
      resourceId: row.id,
    });

    await this.outbox.enqueue({
      idempotencyKey: `payment-post:${row.id}:${dto.idempotencyKey}`,
      eventType: 'payment_request.posted',
      payload: {
        paymentRequestId: row.id,
        supplierInvoiceId: row.supplierInvoiceId,
        paymentAmount: row.paymentAmount,
      },
    });

    return this.mapPayment(row);
  }

  private mapPayment(row: PaymentRequest) {
    return {
      ...row,
      paymentAmount: asMoney(row.paymentAmount),
    };
  }

  private async outstandingForInvoice(
    tenantId: string,
    invoice: SupplierInvoice,
    excludePaymentId?: string,
  ): Promise<string> {
    const posted = await this.payments.find({
      where: { tenantId, supplierInvoiceId: invoice.id, status: 'posted' },
    });
    let paid = '0.00';
    for (const row of posted) {
      if (excludePaymentId && row.id === excludePaymentId) continue;
      paid = addMoney(paid, row.paymentAmount);
    }
    const total = asMoney(invoice.totalAmount);
    return compareMoney(paid, total) >= 0
      ? '0.00'
      : addMoney(total, `-${paid}`);
  }
}
