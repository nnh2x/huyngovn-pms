import {
  BadRequestException,
  ConflictException,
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
import { addMoney, asMoney, parseMoney } from '../../common/money';
import { PurchaseOrderLine } from '../../database/entities/purchase-order-line.entity';
import { PurchaseOrder } from '../../database/entities/purchase-order.entity';
import { SupplierInvoiceLine } from '../../database/entities/supplier-invoice-line.entity';
import { SupplierInvoice } from '../../database/entities/supplier-invoice.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { OutboxService } from '../common-services/outbox.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import type {
  CreateSupplierInvoiceDto,
  SubmitSupplierInvoiceDto,
} from './dto/create-supplier-invoice.dto';

@Injectable()
export class SupplierInvoicesService {
  constructor(
    @InjectRepository(PurchaseOrder)
    private readonly orders: Repository<PurchaseOrder>,
    @InjectRepository(PurchaseOrderLine)
    private readonly orderLines: Repository<PurchaseOrderLine>,
    @InjectRepository(SupplierInvoice)
    private readonly invoices: Repository<SupplierInvoice>,
    @InjectRepository(SupplierInvoiceLine)
    private readonly invoiceLines: Repository<SupplierInvoiceLine>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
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

  private mapListItem(row: SupplierInvoice) {
    return {
      id: row.id,
      supplierInvoiceNumber: row.supplierInvoiceNumber,
      status: row.status,
      purchaseOrderId: row.purchaseOrderId,
      invoiceDate: row.invoiceDate,
      currency: row.currency,
      totalAmount: asMoney(row.totalAmount),
      submittedAt: row.submittedAt,
      createdAt: row.createdAt,
    };
  }

  async list(user: RequestUser, page = 1, limit = 20, search?: string) {
    const tenantId = this.requireBuyer(user);
    const q = search?.trim();
    let where:
      FindOptionsWhere<SupplierInvoice> | FindOptionsWhere<SupplierInvoice>[] =
      { tenantId };
    if (q) {
      const matchedOrders = await this.orders.find({
        where: { tenantId, documentNumber: ILike(`%${q}%`) },
        select: ['id'],
      });
      const purchaseOrderIds = matchedOrders.map((o) => o.id);
      where = [
        { tenantId, supplierInvoiceNumber: ILike(`%${q}%`) },
        ...(purchaseOrderIds.length
          ? [{ tenantId, purchaseOrderId: In(purchaseOrderIds) }]
          : []),
      ];
    }
    const [rows, total] = await this.invoices.findAndCount({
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

  private async mapInvoice(
    row: SupplierInvoice,
    lineRepo: Repository<SupplierInvoiceLine> = this.invoiceLines,
  ) {
    const lines = await lineRepo.find({
      where: { supplierInvoiceId: row.id },
      order: { lineNumber: 'ASC' },
    });
    return {
      ...row,
      subtotalAmount: asMoney(row.subtotalAmount),
      taxTotalAmount: asMoney(row.taxTotalAmount),
      totalAmount: asMoney(row.totalAmount),
      lines: lines.map((line) => ({
        ...line,
        unitPrice: asMoney(line.unitPrice),
        taxAmount: asMoney(line.taxAmount),
        lineTotal: asMoney(line.lineTotal),
      })),
    };
  }

  async listForPurchaseOrder(purchaseOrderId: string, user: RequestUser) {
    const tenantId = this.requireBuyer(user);
    const order = await this.orders.findOne({
      where: { id: purchaseOrderId, tenantId },
    });
    if (!order) throw new NotFoundException('Purchase order not found');
    const rows = await this.invoices.find({
      where: { purchaseOrderId, tenantId },
      order: { createdAt: 'ASC' },
    });
    return Promise.all(rows.map((row) => this.mapInvoice(row)));
  }

  async get(id: string, user: RequestUser) {
    if (user.role === 'supplier') {
      if (!user.tenantId) throw new ForbiddenException();
      const row = await this.invoices.findOne({
        where: { id, supplierTenantId: user.tenantId },
      });
      if (!row) throw new NotFoundException('Supplier invoice not found');
      return this.mapInvoice(row);
    }
    const tenantId = this.requireBuyer(user);
    const row = await this.invoices.findOne({ where: { id, tenantId } });
    if (!row) throw new NotFoundException('Supplier invoice not found');
    return this.mapInvoice(row);
  }

  async createForPurchaseOrder(
    purchaseOrderId: string,
    dto: CreateSupplierInvoiceDto,
    user: RequestUser,
  ) {
    if (user.role !== 'supplier' || !user.tenantId) {
      throw new ForbiddenException();
    }

    const supplierTenantId = user.tenantId;
    const order = await this.orders.findOne({
      where: { id: purchaseOrderId, supplierTenantId },
    });
    if (!order) throw new NotFoundException('Purchase order not found');
    if (order.status !== 'issued') {
      throw new BadRequestException('Purchase order must be issued');
    }

    const existingKey = await this.invoices.findOne({
      where: {
        tenantId: order.tenantId,
        createIdempotencyKey: dto.idempotencyKey,
      },
    });
    if (existingKey) return this.mapInvoice(existingKey);

    const dupNumber = await this.invoices.findOne({
      where: {
        supplierTenantId,
        supplierInvoiceNumber: dto.supplierInvoiceNumber.trim(),
      },
    });
    if (dupNumber) {
      throw new ConflictException('Supplier invoice number already exists');
    }

    const poLines = await this.orderLines.find({
      where: { purchaseOrderId: order.id, tenantId: order.tenantId },
    });
    const poLineById = new Map(poLines.map((line) => [line.id, line]));

    let subtotal = '0.00';
    let taxTotal = '0.00';
    const currency = dto.currency?.trim() ?? order.currency;

    for (const line of dto.lines) {
      parseMoney(line.unitPrice, 'unitPrice');
      parseMoney(line.lineTotal, 'lineTotal');
      const tax = parseMoney(line.taxAmount ?? '0', 'taxAmount');
      if (!poLineById.has(line.purchaseOrderLineId)) {
        throw new BadRequestException('Invalid purchase order line');
      }
      subtotal = addMoney(subtotal, line.lineTotal);
      taxTotal = addMoney(taxTotal, tax);
    }
    const total = addMoney(subtotal, taxTotal);

    try {
      return await this.dataSource.transaction(async (manager) => {
        const invoiceRepo = manager.getRepository(SupplierInvoice);
        const lineRepo = manager.getRepository(SupplierInvoiceLine);

        const invoice = invoiceRepo.create({
          tenantId: order.tenantId,
          supplierTenantId,
          purchaseOrderId: order.id,
          supplierInvoiceNumber: dto.supplierInvoiceNumber.trim(),
          invoiceDate: dto.invoiceDate,
          currency,
          subtotalAmount: subtotal,
          taxTotalAmount: taxTotal,
          totalAmount: total,
          status: 'draft',
          createIdempotencyKey: dto.idempotencyKey,
          storedDocumentId: dto.storedDocumentId ?? null,
          createdByUserId: user.sub,
        });
        await invoiceRepo.save(invoice);

        let lineNumber = 1;
        for (const line of dto.lines) {
          await lineRepo.save(
            lineRepo.create({
              tenantId: order.tenantId,
              supplierInvoiceId: invoice.id,
              purchaseOrderLineId: line.purchaseOrderLineId,
              lineNumber: lineNumber++,
              quantity: line.quantity?.trim() ?? null,
              unitPrice: parseMoney(line.unitPrice, 'unitPrice'),
              taxAmount: parseMoney(line.taxAmount ?? '0', 'taxAmount'),
              lineTotal: parseMoney(line.lineTotal, 'lineTotal'),
            }),
          );
        }

        await this.audit.log({
          tenantId: order.tenantId,
          actorUserId: user.sub,
          action: 'supplier_invoice.created',
          resourceType: 'supplier_invoice',
          resourceId: invoice.id,
          metadata: {
            purchaseOrderId: order.id,
            supplierInvoiceNumber: invoice.supplierInvoiceNumber,
          },
        });

        return this.mapInvoice(invoice, lineRepo);
      });
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      if (code === '23505') {
        throw new ConflictException('Supplier invoice number already exists');
      }
      throw err;
    }
  }

  async submit(id: string, dto: SubmitSupplierInvoiceDto, user: RequestUser) {
    if (user.role !== 'supplier' || !user.tenantId) {
      throw new ForbiddenException();
    }

    const byKey = await this.invoices.findOne({
      where: {
        supplierTenantId: user.tenantId,
        submitIdempotencyKey: dto.idempotencyKey,
      },
    });
    if (byKey?.status === 'submitted') {
      return this.mapInvoice(byKey);
    }

    const row = await this.invoices.findOne({
      where: { id, supplierTenantId: user.tenantId },
    });
    if (!row) throw new NotFoundException('Supplier invoice not found');
    if (row.status === 'submitted') {
      if (row.submitIdempotencyKey === dto.idempotencyKey) {
        return this.mapInvoice(row);
      }
      throw new BadRequestException('Invoice already submitted');
    }
    if (row.status !== 'draft') {
      throw new BadRequestException('Invalid invoice status');
    }

    row.status = 'submitted';
    row.submitIdempotencyKey = dto.idempotencyKey;
    row.submittedAt = new Date();
    await this.invoices.save(row);

    await this.audit.log({
      tenantId: row.tenantId,
      actorUserId: user.sub,
      action: 'supplier_invoice.submitted',
      resourceType: 'supplier_invoice',
      resourceId: row.id,
    });

    await this.outbox.enqueue({
      idempotencyKey: `supplier-invoice-submit:${row.id}:${dto.idempotencyKey}`,
      eventType: 'supplier_invoice.submitted',
      payload: {
        supplierInvoiceId: row.id,
        purchaseOrderId: row.purchaseOrderId,
        supplierInvoiceNumber: row.supplierInvoiceNumber,
      },
    });

    return this.mapInvoice(row);
  }
}
