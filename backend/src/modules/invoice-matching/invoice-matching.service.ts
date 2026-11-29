import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { asMoney, moneyToCents } from '../../common/money';
import { GoodsReceiptLine } from '../../database/entities/goods-receipt-line.entity';
import { GoodsReceipt } from '../../database/entities/goods-receipt.entity';
import { InvoiceMatchRunLine } from '../../database/entities/invoice-match-run-line.entity';
import { InvoiceMatchRun } from '../../database/entities/invoice-match-run.entity';
import { ProcurementConfig } from '../../database/entities/procurement-config.entity';
import { PurchaseOrderLine } from '../../database/entities/purchase-order-line.entity';
import { SupplierInvoiceLine } from '../../database/entities/supplier-invoice-line.entity';
import { SupplierInvoice } from '../../database/entities/supplier-invoice.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import {
  formatQuantity,
  maxReceivableQuantity,
  parseQuantity,
} from '../fulfillment/quantity';
import type { RunInvoiceMatchDto } from './dto/run-invoice-match.dto';

@Injectable()
export class InvoiceMatchingService {
  constructor(
    @InjectRepository(SupplierInvoice)
    private readonly invoices: Repository<SupplierInvoice>,
    @InjectRepository(SupplierInvoiceLine)
    private readonly invoiceLines: Repository<SupplierInvoiceLine>,
    @InjectRepository(PurchaseOrderLine)
    private readonly orderLines: Repository<PurchaseOrderLine>,
    @InjectRepository(GoodsReceipt)
    private readonly receipts: Repository<GoodsReceipt>,
    @InjectRepository(GoodsReceiptLine)
    private readonly receiptLines: Repository<GoodsReceiptLine>,
    @InjectRepository(InvoiceMatchRun)
    private readonly runs: Repository<InvoiceMatchRun>,
    @InjectRepository(InvoiceMatchRunLine)
    private readonly runLines: Repository<InvoiceMatchRunLine>,
    @InjectRepository(ProcurementConfig)
    private readonly procurementConfigs: Repository<ProcurementConfig>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  private requireBuyer(user: RequestUser): string {
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  private async mapRun(
    run: InvoiceMatchRun,
    lineRepo: Repository<InvoiceMatchRunLine> = this.runLines,
  ) {
    const lines = await lineRepo.find({
      where: { invoiceMatchRunId: run.id },
      order: { createdAt: 'ASC' },
    });
    return { ...run, lines };
  }

  async listForInvoice(invoiceId: string, user: RequestUser) {
    const tenantId = this.requireBuyer(user);
    const invoice = await this.invoices.findOne({
      where: { id: invoiceId, tenantId },
    });
    if (!invoice) throw new NotFoundException('Supplier invoice not found');
    const rows = await this.runs.find({
      where: { supplierInvoiceId: invoiceId, tenantId },
      order: { createdAt: 'DESC' },
    });
    return Promise.all(rows.map((row) => this.mapRun(row)));
  }

  async run(invoiceId: string, dto: RunInvoiceMatchDto, user: RequestUser) {
    const tenantId = this.requireBuyer(user);

    const existing = await this.runs.findOne({
      where: { tenantId, idempotencyKey: dto.idempotencyKey },
    });
    if (existing) return this.mapRun(existing);

    const invoice = await this.invoices.findOne({
      where: { id: invoiceId, tenantId },
    });
    if (!invoice) throw new NotFoundException('Supplier invoice not found');
    if (invoice.status !== 'submitted') {
      throw new BadRequestException(
        'Invoice must be submitted before matching',
      );
    }

    const tolerances = await this.loadTolerances(tenantId);
    const invLines = await this.invoiceLines.find({
      where: { supplierInvoiceId: invoice.id, tenantId },
    });
    const poLines = await this.orderLines.find({
      where: { purchaseOrderId: invoice.purchaseOrderId, tenantId },
    });
    const poById = new Map(poLines.map((line) => [line.id, line]));
    const grnQty = await this.grnAcceptedByPoLine(
      tenantId,
      invoice.purchaseOrderId,
    );

    const detailLines: Array<{
      purchaseOrderLineId: string;
      poQuantity: string;
      poUnitPrice: string;
      grnQuantityAccepted: string;
      invoiceQuantity: string | null;
      invoiceUnitPrice: string;
      quantityMatch: boolean;
      priceMatch: boolean;
      exceptionReason: string | null;
    }> = [];

    let hasException = false;

    for (const invLine of invLines) {
      const poLine = poById.get(invLine.purchaseOrderLineId);
      if (!poLine) {
        throw new BadRequestException('Invoice references unknown PO line');
      }
      const poQty = poLine.quantity ?? '0.0000';
      const grnQtyLine = grnQty.get(poLine.id) ?? '0.0000';
      const invQty = invLine.quantity;
      const qtyOk = this.matchQuantity(
        invQty,
        grnQtyLine,
        poQty,
        tolerances.qtyPercent,
      );
      const priceOk = this.matchPrice(
        invLine.unitPrice,
        poLine.unitPrice,
        tolerances.pricePercent,
      );
      let reason: string | null = null;
      if (!qtyOk || !priceOk) {
        hasException = true;
        const parts: string[] = [];
        if (!qtyOk) parts.push('quantity');
        if (!priceOk) parts.push('price');
        reason = `Mismatch: ${parts.join(', ')}`;
      }
      detailLines.push({
        purchaseOrderLineId: poLine.id,
        poQuantity: formatQuantity(parseQuantity(poQty)),
        poUnitPrice: asMoney(poLine.unitPrice),
        grnQuantityAccepted: grnQtyLine,
        invoiceQuantity: invQty,
        invoiceUnitPrice: asMoney(invLine.unitPrice),
        quantityMatch: qtyOk,
        priceMatch: priceOk,
        exceptionReason: reason,
      });
    }

    const status = hasException ? 'exception' : 'matched';

    return this.dataSource.transaction(async (manager) => {
      const runRepo = manager.getRepository(InvoiceMatchRun);
      const lineRepo = manager.getRepository(InvoiceMatchRunLine);

      const run = runRepo.create({
        tenantId,
        supplierInvoiceId: invoice.id,
        purchaseOrderId: invoice.purchaseOrderId,
        status,
        idempotencyKey: dto.idempotencyKey,
        runByUserId: user.sub,
      });
      await runRepo.save(run);

      for (const line of detailLines) {
        await lineRepo.save(
          lineRepo.create({ tenantId, invoiceMatchRunId: run.id, ...line }),
        );
      }

      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'invoice_match_run.completed',
        resourceType: 'invoice_match_run',
        resourceId: run.id,
        metadata: { status, supplierInvoiceId: invoice.id },
      });

      return this.mapRun(run, lineRepo);
    });
  }

  private matchQuantity(
    invoiceQty: string | null,
    grnAccepted: string,
    poQty: string,
    tolerancePercent: number,
  ): boolean {
    if (invoiceQty === null) return true;
    const inv = parseQuantity(invoiceQty);
    const grnCap = parseQuantity(
      maxReceivableQuantity(grnAccepted, tolerancePercent),
    );
    const poCap = parseQuantity(maxReceivableQuantity(poQty, tolerancePercent));
    return inv <= grnCap + 1e-9 && inv <= poCap + 1e-9;
  }

  private matchPrice(
    invoicePrice: string,
    poPrice: string,
    tolerancePercent: number,
  ): boolean {
    const inv = moneyToCents(asMoney(invoicePrice));
    const po = moneyToCents(asMoney(poPrice));
    if (po === 0n) return inv === 0n;
    const diff = inv > po ? inv - po : po - inv;
    const allowed = (po * BigInt(Math.round(tolerancePercent * 100))) / 10000n;
    return diff <= allowed;
  }

  private async loadTolerances(tenantId: string) {
    const config = await this.procurementConfigs.findOne({
      where: { tenantId },
    });
    const qty = config?.settings?.invoiceQtyTolerancePercent;
    const price = config?.settings?.invoicePriceTolerancePercent;
    return {
      qtyPercent: typeof qty === 'number' && qty >= 0 ? qty : 0,
      pricePercent: typeof price === 'number' && price >= 0 ? price : 0,
    };
  }

  private async grnAcceptedByPoLine(
    tenantId: string,
    purchaseOrderId: string,
  ): Promise<Map<string, string>> {
    const posted = await this.receipts.find({
      where: { tenantId, purchaseOrderId, status: 'posted' },
    });
    const ids = posted.map((r) => r.id);
    if (ids.length === 0) return new Map();

    const lines = await this.receiptLines
      .createQueryBuilder('line')
      .where('line.tenant_id = :tenantId', { tenantId })
      .andWhere('line.goods_receipt_id IN (:...ids)', { ids })
      .getMany();

    const totals = new Map<string, string>();
    for (const line of lines) {
      const prior = totals.get(line.purchaseOrderLineId) ?? '0.0000';
      totals.set(
        line.purchaseOrderLineId,
        formatQuantity(
          parseQuantity(prior) + parseQuantity(line.quantityAccepted),
        ),
      );
    }
    return totals;
  }
}
