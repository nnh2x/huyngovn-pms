import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { GoodsReceiptLine } from '../../database/entities/goods-receipt-line.entity';
import { GoodsReceipt } from '../../database/entities/goods-receipt.entity';
import { GoodsReturnEvent } from '../../database/entities/goods-return-event.entity';
import { GoodsReturnLine } from '../../database/entities/goods-return-line.entity';
import { GoodsReturn } from '../../database/entities/goods-return.entity';
import { PurchaseOrder } from '../../database/entities/purchase-order.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { OutboxService } from '../common-services/outbox.service';
import { SequencesService } from '../common-services/sequences.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import {
  addQuantities,
  formatQuantity,
  parseQuantity,
} from '../fulfillment/quantity';
import type {
  CreateGoodsReturnDto,
  SubmitGoodsReturnDto,
  SupplierGoodsReturnResponseDto,
} from './dto/create-goods-return.dto';

@Injectable()
export class GoodsReturnsService {
  constructor(
    @InjectRepository(GoodsReceipt)
    private readonly receipts: Repository<GoodsReceipt>,
    @InjectRepository(GoodsReceiptLine)
    private readonly receiptLines: Repository<GoodsReceiptLine>,
    @InjectRepository(GoodsReturn)
    private readonly returns: Repository<GoodsReturn>,
    @InjectRepository(GoodsReturnLine)
    private readonly returnLines: Repository<GoodsReturnLine>,
    @InjectRepository(GoodsReturnEvent)
    private readonly events: Repository<GoodsReturnEvent>,
    @InjectRepository(PurchaseOrder)
    private readonly orders: Repository<PurchaseOrder>,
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

  private async mapReturn(row: GoodsReturn) {
    const lines = await this.returnLines.find({
      where: { goodsReturnId: row.id },
      order: { createdAt: 'ASC' },
    });
    return { ...row, lines };
  }

  async listForPurchaseOrder(purchaseOrderId: string, user: RequestUser) {
    const tenantId = this.requireBuyer(user);
    const order = await this.orders.findOne({
      where: { id: purchaseOrderId, tenantId },
    });
    if (!order) throw new NotFoundException('Purchase order not found');
    const rows = await this.returns.find({
      where: { purchaseOrderId, tenantId },
      order: { createdAt: 'ASC' },
    });
    return Promise.all(rows.map((row) => this.mapReturn(row)));
  }

  async get(id: string, user: RequestUser) {
    if (user.role === 'supplier') {
      return this.getForSupplier(id, user);
    }
    const tenantId = this.requireBuyer(user);
    const row = await this.returns.findOne({ where: { id, tenantId } });
    if (!row) throw new NotFoundException('Goods return not found');
    return this.mapReturn(row);
  }

  private async getForSupplier(id: string, user: RequestUser) {
    if (!user.tenantId) throw new ForbiddenException();
    const row = await this.returns.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Goods return not found');
    const order = await this.orders.findOne({
      where: {
        id: row.purchaseOrderId,
        supplierTenantId: user.tenantId,
      },
    });
    if (!order) throw new NotFoundException('Goods return not found');
    if (row.status !== 'submitted') {
      throw new BadRequestException('Return not visible until submitted');
    }
    return this.mapReturn(row);
  }

  async listEvents(id: string, user: RequestUser) {
    await this.get(id, user);
    return this.events.find({
      where: { goodsReturnId: id },
      order: { createdAt: 'ASC' },
    });
  }

  async createFromReceipt(
    goodsReceiptId: string,
    dto: CreateGoodsReturnDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireBuyer(user);

    const existing = await this.returns.findOne({
      where: { tenantId, createIdempotencyKey: dto.idempotencyKey },
    });
    if (existing) return this.mapReturn(existing);

    const receipt = await this.receipts.findOne({
      where: { id: goodsReceiptId, tenantId },
    });
    if (!receipt) throw new NotFoundException('Goods receipt not found');
    if (receipt.status !== 'posted') {
      throw new BadRequestException('Goods receipt must be posted');
    }

    const grnLines = await this.receiptLines.find({
      where: { goodsReceiptId, tenantId },
    });
    const grnLineById = new Map(grnLines.map((line) => [line.id, line]));

    const returnedByGrnLine = await this.submittedReturnsByGrnLine(
      tenantId,
      goodsReceiptId,
    );

    for (const line of dto.lines) {
      parseQuantity(line.quantityReturned);
      const grnLine = grnLineById.get(line.goodsReceiptLineId);
      if (!grnLine) {
        throw new BadRequestException('Invalid goods receipt line');
      }
      const eligible = grnLine.quantityAccepted;
      const prior = returnedByGrnLine.get(line.goodsReceiptLineId) ?? '0.0000';
      const next = addQuantities(prior, line.quantityReturned);
      if (parseQuantity(next) > parseQuantity(eligible)) {
        throw new BadRequestException(
          'Return quantity exceeds eligible received quantity',
        );
      }
    }

    const seq = await this.sequences.next(user, 'goods_return');
    const documentNumber = `RTN-${String(seq.value).padStart(6, '0')}`;

    return this.dataSource.transaction(async (manager) => {
      const returnRepo = manager.getRepository(GoodsReturn);
      const lineRepo = manager.getRepository(GoodsReturnLine);

      const row = returnRepo.create({
        tenantId,
        purchaseOrderId: receipt.purchaseOrderId,
        goodsReceiptId: receipt.id,
        documentNumber,
        status: 'draft',
        reason: dto.reason?.trim() ?? null,
        createIdempotencyKey: dto.idempotencyKey,
        createdByUserId: user.sub,
      });
      await returnRepo.save(row);

      for (const line of dto.lines) {
        const grnLine = grnLineById.get(line.goodsReceiptLineId)!;
        await lineRepo.save(
          lineRepo.create({
            tenantId,
            goodsReturnId: row.id,
            purchaseOrderLineId: grnLine.purchaseOrderLineId,
            goodsReceiptLineId: line.goodsReceiptLineId,
            quantityReturned: formatQuantity(
              parseQuantity(line.quantityReturned),
            ),
            lineReason: line.lineReason?.trim() ?? null,
          }),
        );
      }

      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'goods_return.created',
        resourceType: 'goods_return',
        resourceId: row.id,
        metadata: { goodsReceiptId, documentNumber },
      });

      return this.mapReturn(row);
    });
  }

  async submit(id: string, dto: SubmitGoodsReturnDto, user: RequestUser) {
    const tenantId = this.requireBuyer(user);

    const byKey = await this.returns.findOne({
      where: { tenantId, submitIdempotencyKey: dto.idempotencyKey },
    });
    if (byKey?.status === 'submitted') {
      return this.mapReturn(byKey);
    }

    const row = await this.returns.findOne({ where: { id, tenantId } });
    if (!row) throw new NotFoundException('Goods return not found');
    if (row.status === 'submitted') {
      if (row.submitIdempotencyKey === dto.idempotencyKey) {
        return this.mapReturn(row);
      }
      throw new BadRequestException('Goods return already submitted');
    }
    if (row.status !== 'draft') {
      throw new BadRequestException('Invalid goods return status');
    }

    row.status = 'submitted';
    row.submitIdempotencyKey = dto.idempotencyKey;
    row.submittedAt = new Date();
    await this.returns.save(row);

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'goods_return.submitted',
      resourceType: 'goods_return',
      resourceId: row.id,
    });

    await this.outbox.enqueue({
      idempotencyKey: `goods-return-submit:${row.id}:${dto.idempotencyKey}`,
      eventType: 'goods_return.submitted',
      payload: {
        goodsReturnId: row.id,
        purchaseOrderId: row.purchaseOrderId,
        documentNumber: row.documentNumber,
      },
    });

    return this.mapReturn(row);
  }

  async supplierResponse(
    id: string,
    dto: SupplierGoodsReturnResponseDto,
    user: RequestUser,
  ) {
    if (user.role !== 'supplier' || !user.tenantId) {
      throw new ForbiddenException();
    }

    const prior = await this.events.findOne({
      where: { idempotencyKey: dto.idempotencyKey },
    });
    if (prior) return prior;

    const row = await this.returns.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Goods return not found');

    const order = await this.orders.findOne({
      where: { id: row.purchaseOrderId, supplierTenantId: user.tenantId },
    });
    if (!order) throw new NotFoundException('Goods return not found');
    if (row.status !== 'submitted') {
      throw new BadRequestException('Return is not submitted');
    }
    if (row.supplierResponseStatus !== 'pending') {
      throw new BadRequestException('Supplier already responded');
    }

    const eventType =
      dto.action === 'accept' ? 'supplier_accept' : 'supplier_reject';
    const nextStatus = dto.action === 'accept' ? 'accepted' : 'rejected';

    const event = await this.events.save(
      this.events.create({
        tenantId: row.tenantId,
        goodsReturnId: row.id,
        actorRole: 'supplier',
        actorUserId: user.sub,
        eventType,
        message: dto.message?.trim() ?? null,
        creditNoteReference: dto.creditNoteReference?.trim() ?? null,
        idempotencyKey: dto.idempotencyKey,
      }),
    );

    row.supplierResponseStatus = nextStatus;
    if (dto.creditNoteReference?.trim()) {
      row.creditNoteReference = dto.creditNoteReference.trim();
    }
    await this.returns.save(row);

    await this.outbox.enqueue({
      idempotencyKey: `goods-return-supplier:${event.id}`,
      eventType: 'goods_return.supplier_response',
      payload: {
        goodsReturnId: row.id,
        eventType,
        supplierTenantId: user.tenantId,
      },
    });

    return event;
  }

  private async submittedReturnsByGrnLine(
    tenantId: string,
    goodsReceiptId: string,
  ): Promise<Map<string, string>> {
    const submitted = await this.returns.find({
      where: { tenantId, goodsReceiptId, status: 'submitted' },
    });
    const returnIds = submitted.map((r) => r.id);
    if (returnIds.length === 0) return new Map();

    const lines = await this.returnLines.find({
      where: { tenantId, goodsReturnId: In(returnIds) },
    });
    const totals = new Map<string, string>();
    for (const line of lines) {
      const prior = totals.get(line.goodsReceiptLineId) ?? '0.0000';
      totals.set(
        line.goodsReceiptLineId,
        addQuantities(prior, line.quantityReturned),
      );
    }
    return totals;
  }
}
