import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { addMoney, asMoney, compareMoney, subMoney } from '../../common/money';
import { ApprovalInstance } from '../../database/entities/approval-instance.entity';
import { GoodsReceiptLine } from '../../database/entities/goods-receipt-line.entity';
import { GoodsReceipt } from '../../database/entities/goods-receipt.entity';
import { PoAmendmentEvent } from '../../database/entities/po-amendment-event.entity';
import { PoAmendmentRequestLine } from '../../database/entities/po-amendment-request-line.entity';
import { PoAmendmentRequest } from '../../database/entities/po-amendment-request.entity';
import { PurchaseOrderIssuedVersionLine } from '../../database/entities/purchase-order-issued-version-line.entity';
import { PurchaseOrderIssuedVersion } from '../../database/entities/purchase-order-issued-version.entity';
import { PurchaseOrderLine } from '../../database/entities/purchase-order-line.entity';
import { PurchaseOrder } from '../../database/entities/purchase-order.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { ApprovalInstancesService } from '../approval-instances/approval-instances.service';
import { PoBudgetCommitmentsService } from '../po-budget-commitments/po-budget-commitments.service';
import type { CreateApprovalInstanceDto } from '../approval-instances/dto/create-approval-instance.dto';
import { AuditService } from '../common-services/audit.service';
import { OutboxService } from '../common-services/outbox.service';
import { computeQuoteLineTotal } from '../supplier-quotations/quote-line-total';
import {
  addQuantities,
  formatQuantity,
  parseQuantity,
} from '../fulfillment/quantity';
import { assertTenantAccess } from '../tenants/tenant-access';
import type {
  ApplyPoAmendmentDto,
  CreatePoAmendmentDto,
  SubmitPoAmendmentDto,
  SupplierPoAmendmentResponseDto,
} from './dto/create-po-amendment.dto';
import { mapApprovalInstanceToPoAmendment } from './po-amendment-approval-sync';

const IN_FLIGHT_AMENDMENT: PoAmendmentRequest['status'][] = [
  'draft',
  'pending_approval',
  'approved',
  'pending_supplier',
];

@Injectable()
export class PoAmendmentsService {
  constructor(
    @InjectRepository(PoAmendmentRequest)
    private readonly amendments: Repository<PoAmendmentRequest>,
    @InjectRepository(PoAmendmentRequestLine)
    private readonly amendmentLines: Repository<PoAmendmentRequestLine>,
    @InjectRepository(PoAmendmentEvent)
    private readonly events: Repository<PoAmendmentEvent>,
    @InjectRepository(PurchaseOrder)
    private readonly orders: Repository<PurchaseOrder>,
    @InjectRepository(PurchaseOrderLine)
    private readonly orderLines: Repository<PurchaseOrderLine>,
    @InjectRepository(GoodsReceipt)
    private readonly receipts: Repository<GoodsReceipt>,
    @InjectRepository(GoodsReceiptLine)
    private readonly receiptLines: Repository<GoodsReceiptLine>,
    @InjectRepository(ApprovalInstance)
    private readonly approvalInstances: Repository<ApprovalInstance>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly approval: ApprovalInstancesService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
    private readonly poBudget: PoBudgetCommitmentsService,
  ) {}

  private requireBuyer(user: RequestUser): string {
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  private async mapAmendment(row: PoAmendmentRequest) {
    const lines = await this.amendmentLines.find({
      where: { poAmendmentRequestId: row.id },
      order: { createdAt: 'ASC' },
    });
    return { ...row, lines };
  }

  private async loadOrderForBuyer(
    purchaseOrderId: string,
    tenantId: string,
  ): Promise<PurchaseOrder> {
    const order = await this.orders.findOne({
      where: { id: purchaseOrderId, tenantId },
    });
    if (!order) throw new NotFoundException('Purchase order not found');
    if (order.status !== 'issued') {
      throw new BadRequestException(
        'Amendments require an issued purchase order',
      );
    }
    if (order.supplierConfirmationStatus !== 'acknowledged') {
      throw new BadRequestException(
        'Supplier must acknowledge the PO before amendment',
      );
    }
    return order;
  }

  private async postedQtyByPoLine(
    tenantId: string,
    purchaseOrderId: string,
  ): Promise<Map<string, string>> {
    const posted = await this.receipts.find({
      where: { tenantId, purchaseOrderId, status: 'posted' },
    });
    if (posted.length === 0) return new Map();
    const ids = posted.map((row) => row.id);
    const lines = await this.receiptLines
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

  async listForPurchaseOrder(purchaseOrderId: string, user: RequestUser) {
    const tenantId = this.requireBuyer(user);
    await this.loadOrderForBuyer(purchaseOrderId, tenantId);
    const rows = await this.amendments.find({
      where: { purchaseOrderId, tenantId },
      order: { amendmentNumber: 'ASC' },
    });
    return Promise.all(rows.map((row) => this.mapAmendment(row)));
  }

  async get(amendmentId: string, user: RequestUser) {
    if (user.role === 'supplier') {
      return this.getForSupplier(amendmentId, user);
    }
    const tenantId = this.requireBuyer(user);
    const row = await this.amendments.findOne({
      where: { id: amendmentId, tenantId },
    });
    if (!row) throw new NotFoundException('PO amendment not found');
    return this.mapAmendment(row);
  }

  private async getForSupplier(amendmentId: string, user: RequestUser) {
    if (!user.tenantId) throw new ForbiddenException();
    const row = await this.amendments.findOne({ where: { id: amendmentId } });
    if (!row || row.status !== 'pending_supplier') {
      throw new NotFoundException('PO amendment not found');
    }
    const order = await this.orders.findOne({
      where: {
        id: row.purchaseOrderId,
        supplierTenantId: user.tenantId,
      },
    });
    if (!order) throw new NotFoundException('PO amendment not found');
    return this.mapAmendment(row);
  }

  async create(
    purchaseOrderId: string,
    dto: CreatePoAmendmentDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireBuyer(user);
    const order = await this.loadOrderForBuyer(purchaseOrderId, tenantId);

    const inflight = await this.amendments.findOne({
      where: {
        purchaseOrderId,
        tenantId,
        status: In(IN_FLIGHT_AMENDMENT),
      },
    });
    if (inflight) {
      throw new ConflictException(
        'Purchase order already has an open amendment',
      );
    }

    const poLines = await this.orderLines.find({
      where: { purchaseOrderId, tenantId },
    });
    const poLineById = new Map(poLines.map((row) => [row.id, row]));
    if (dto.lines.length === 0) {
      throw new BadRequestException('At least one line is required');
    }

    const postedTotals = await this.postedQtyByPoLine(
      tenantId,
      purchaseOrderId,
    );
    const allPoLines = await this.orderLines.find({
      where: { purchaseOrderId, tenantId },
    });
    if (dto.lines.length !== allPoLines.length) {
      throw new BadRequestException(
        'Amendment must include every purchase order line',
      );
    }

    let proposedTotal = '0.00';
    const lineRows: Partial<PoAmendmentRequestLine>[] = [];

    for (const line of dto.lines) {
      const poLine = poLineById.get(line.purchaseOrderLineId);
      if (!poLine) {
        throw new BadRequestException('Unknown purchase order line');
      }
      const baselineQty = formatQuantity(
        parseQuantity(poLine.quantity ?? '0.0000'),
      );
      const proposedQty = formatQuantity(parseQuantity(line.quantity));
      const posted = postedTotals.get(poLine.id) ?? '0.0000';
      if (parseQuantity(proposedQty) < parseQuantity(posted)) {
        throw new BadRequestException(
          'Proposed quantity cannot fall below posted receipt quantity',
        );
      }

      const proposedLineTotal = computeQuoteLineTotal({
        unitPrice: line.unitPrice,
        quantity: proposedQty,
        taxAmount: poLine.taxAmount,
      });
      proposedTotal = addMoney(proposedTotal, proposedLineTotal);

      lineRows.push({
        tenantId,
        purchaseOrderLineId: poLine.id,
        baselineQuantity: baselineQty,
        baselineUnitPrice: asMoney(poLine.unitPrice),
        baselineLineTotal: asMoney(poLine.lineTotal),
        proposedQuantity: proposedQty,
        proposedUnitPrice: asMoney(line.unitPrice),
        proposedLineTotal,
      });
    }

    const paymentChanged =
      dto.paymentTerms != null &&
      dto.paymentTerms !== (order.paymentTerms ?? '');
    if (
      !paymentChanged &&
      lineRows.every(
        (row) =>
          row.baselineQuantity === row.proposedQuantity &&
          row.baselineUnitPrice === row.proposedUnitPrice,
      )
    ) {
      throw new BadRequestException('No changes proposed');
    }

    const last = await this.amendments.findOne({
      where: { purchaseOrderId, tenantId },
      order: { amendmentNumber: 'DESC' },
    });
    const amendmentNumber = (last?.amendmentNumber ?? 0) + 1;

    const saved = await this.dataSource.transaction(async (manager) => {
      const reqRepo = manager.getRepository(PoAmendmentRequest);
      const lineRepo = manager.getRepository(PoAmendmentRequestLine);

      const amendment = await reqRepo.save(
        reqRepo.create({
          tenantId,
          purchaseOrderId,
          amendmentNumber,
          status: 'draft',
          reason: dto.reason,
          paymentTerms:
            dto.paymentTerms !== undefined
              ? dto.paymentTerms
              : order.paymentTerms,
          baselineTotalAmount: asMoney(order.totalAmount),
          proposedTotalAmount: asMoney(proposedTotal),
          approvalStatus: 'none',
          supplierStatus: 'none',
          createdByUserId: user.sub,
        }),
      );

      await lineRepo.save(
        lineRows.map((row) =>
          lineRepo.create({
            ...row,
            poAmendmentRequestId: amendment.id,
          }),
        ),
      );

      return amendment;
    });

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'po_amendment.created',
      resourceType: 'po_amendment_request',
      resourceId: saved.id,
      metadata: { purchaseOrderId },
    });

    return this.mapAmendment(saved);
  }

  private async refreshApprovalSync(amendment: PoAmendmentRequest) {
    if (
      !amendment.approvalInstanceId ||
      amendment.approvalStatus !== 'pending'
    ) {
      return amendment;
    }
    const instance = await this.approvalInstances.findOne({
      where: { id: amendment.approvalInstanceId, tenantId: amendment.tenantId },
    });
    if (!instance) return amendment;
    const target = mapApprovalInstanceToPoAmendment(amendment, instance);
    if (!target) return amendment;
    amendment.status = target.status;
    amendment.approvalStatus = target.approvalStatus;
    amendment.supplierStatus = target.supplierStatus;
    return this.amendments.save(amendment);
  }

  async submit(
    amendmentId: string,
    dto: SubmitPoAmendmentDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireBuyer(user);
    let amendment = await this.amendments.findOne({
      where: { id: amendmentId, tenantId },
    });
    if (!amendment) throw new NotFoundException('PO amendment not found');

    if (
      amendment.submitIdempotencyKey === dto.idempotencyKey &&
      amendment.status === 'pending_approval'
    ) {
      return this.mapAmendment(await this.refreshApprovalSync(amendment));
    }

    if (amendment.status !== 'draft') {
      throw new BadRequestException('Only draft amendments can be submitted');
    }

    const instancePayload: CreateApprovalInstanceDto = {
      documentType: 'purchase_order',
      documentId: amendment.id,
      amount: asMoney(amendment.proposedTotalAmount),
      idempotencyKey: `po-amend:${amendment.id}:approval:${dto.idempotencyKey}`,
    };
    const instance = await this.approval.create(instancePayload, user);

    amendment.status = 'pending_approval';
    amendment.approvalInstanceId = instance.id;
    amendment.approvalStatus = 'pending';
    amendment.submitIdempotencyKey = dto.idempotencyKey;
    amendment = await this.amendments.save(amendment);
    amendment = await this.refreshApprovalSync(amendment);

    await this.events.save(
      this.events.create({
        tenantId,
        poAmendmentRequestId: amendment.id,
        eventType: 'submitted',
        actorUserId: user.sub,
        idempotencyKey: `po-amend-submit:${amendment.id}:${dto.idempotencyKey}`,
      }),
    );

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'po_amendment.submitted',
      resourceType: 'po_amendment_request',
      resourceId: amendment.id,
    });

    return this.mapAmendment(amendment);
  }

  async supplierResponse(
    amendmentId: string,
    dto: SupplierPoAmendmentResponseDto,
    user: RequestUser,
  ) {
    if (user.role !== 'supplier' || !user.tenantId) {
      throw new ForbiddenException();
    }

    const prior = await this.events.findOne({
      where: { idempotencyKey: dto.idempotencyKey },
    });
    if (prior) {
      if (prior.poAmendmentRequestId !== amendmentId) {
        throw new BadRequestException('Idempotency key reused');
      }
      return this.getForSupplier(amendmentId, user);
    }

    const amendment = await this.amendments.findOne({
      where: { id: amendmentId },
    });
    if (!amendment || amendment.status !== 'pending_supplier') {
      throw new BadRequestException(
        'Amendment is not awaiting supplier response',
      );
    }

    const order = await this.orders.findOne({
      where: { id: amendment.purchaseOrderId, supplierTenantId: user.tenantId },
    });
    if (!order) throw new NotFoundException('PO amendment not found');

    if (dto.action === 'accept') {
      amendment.supplierStatus = 'accepted';
      amendment.status = 'approved';
    } else {
      amendment.supplierStatus = 'rejected';
      amendment.status = 'rejected';
    }
    await this.amendments.save(amendment);

    await this.events.save(
      this.events.create({
        tenantId: order.tenantId,
        poAmendmentRequestId: amendment.id,
        eventType:
          dto.action === 'accept' ? 'supplier_accept' : 'supplier_reject',
        actorUserId: user.sub,
        idempotencyKey: dto.idempotencyKey,
        note: dto.note ?? null,
      }),
    );

    await this.audit.log({
      tenantId: order.tenantId,
      actorUserId: user.sub,
      action:
        dto.action === 'accept'
          ? 'po_amendment.supplier_accepted'
          : 'po_amendment.supplier_rejected',
      resourceType: 'po_amendment_request',
      resourceId: amendment.id,
    });

    return this.mapAmendment(amendment);
  }

  async apply(
    amendmentId: string,
    dto: ApplyPoAmendmentDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireBuyer(user);
    const amendment = await this.amendments.findOne({
      where: { id: amendmentId, tenantId },
    });
    if (!amendment) throw new NotFoundException('PO amendment not found');

    if (
      amendment.applyIdempotencyKey === dto.idempotencyKey &&
      amendment.status === 'applied'
    ) {
      return this.mapAmendment(amendment);
    }

    if (
      amendment.status !== 'approved' ||
      amendment.supplierStatus !== 'accepted'
    ) {
      throw new BadRequestException(
        'Amendment must be approved and accepted by supplier before apply',
      );
    }

    const priorVersion = await this.dataSource
      .getRepository(PurchaseOrderIssuedVersion)
      .findOne({
        where: { tenantId, issueIdempotencyKey: dto.idempotencyKey },
      });
    if (priorVersion) {
      const existing = await this.amendments.findOne({
        where: {
          purchaseOrderId: amendment.purchaseOrderId,
          status: 'applied',
          applyIdempotencyKey: dto.idempotencyKey,
        },
      });
      if (existing) return this.mapAmendment(existing);
    }

    const lines = await this.amendmentLines.find({
      where: { poAmendmentRequestId: amendment.id },
    });

    const applied = await this.dataSource.transaction(async (manager) => {
      const orderRepo = manager.getRepository(PurchaseOrder);
      const poLineRepo = manager.getRepository(PurchaseOrderLine);
      const reqRepo = manager.getRepository(PoAmendmentRequest);
      const verRepo = manager.getRepository(PurchaseOrderIssuedVersion);
      const verLineRepo = manager.getRepository(PurchaseOrderIssuedVersionLine);

      const order = await orderRepo.findOne({
        where: { id: amendment.purchaseOrderId, tenantId },
      });
      if (!order || order.status !== 'issued') {
        throw new BadRequestException('Purchase order is not issued');
      }

      const nextVersion = (order.issuedVersionNumber ?? 0) + 1;
      const issuedAt = new Date();

      for (const line of lines) {
        const poLine = await poLineRepo.findOne({
          where: { id: line.purchaseOrderLineId, tenantId },
        });
        if (!poLine) continue;
        poLine.quantity = line.proposedQuantity;
        poLine.unitPrice = line.proposedUnitPrice;
        poLine.lineTotal = line.proposedLineTotal;
        await poLineRepo.save(poLine);
      }

      if (amendment.paymentTerms != null) {
        order.paymentTerms = amendment.paymentTerms;
      }
      order.totalAmount = asMoney(amendment.proposedTotalAmount);
      order.issuedVersionNumber = nextVersion;
      order.issuedAt = issuedAt;
      await orderRepo.save(order);

      const allPoLines = await poLineRepo.find({
        where: { purchaseOrderId: order.id, tenantId },
        order: { lineNumber: 'ASC' },
      });

      const version = await verRepo.save(
        verRepo.create({
          tenantId,
          purchaseOrderId: order.id,
          versionNumber: nextVersion,
          documentNumber: order.documentNumber,
          currency: order.currency,
          totalAmount: asMoney(order.totalAmount),
          paymentTerms: order.paymentTerms,
          issuedByUserId: user.sub,
          issuedAt,
          issueIdempotencyKey: dto.idempotencyKey,
        }),
      );

      await verLineRepo.save(
        allPoLines.map((row) =>
          verLineRepo.create({
            tenantId,
            issuedVersionId: version.id,
            lineNumber: row.lineNumber,
            purchaseRequisitionLineId: row.purchaseRequisitionLineId,
            unitPrice: asMoney(row.unitPrice),
            taxAmount: asMoney(row.taxAmount),
            lineTotal: asMoney(row.lineTotal),
            quantity: row.quantity,
          }),
        ),
      );

      amendment.status = 'applied';
      amendment.applyIdempotencyKey = dto.idempotencyKey;
      amendment.appliedAt = issuedAt;
      const savedAmendment = await reqRepo.save(amendment);

      const reduction = subMoney(
        asMoney(amendment.baselineTotalAmount),
        asMoney(amendment.proposedTotalAmount),
      );
      if (compareMoney(reduction, '0.00') > 0) {
        await this.poBudget.releaseReductionForPurchaseOrder(
          amendment.purchaseOrderId,
          {
            reductionAmount: reduction,
            reason: `PO amendment ${amendment.amendmentNumber}: ${amendment.reason}`,
            idempotencyKey: `po-amend-release:${dto.idempotencyKey}`,
          },
          user,
          manager,
        );
      }

      return savedAmendment;
    });

    await this.outbox.enqueue({
      idempotencyKey: `po-amendment-applied:${amendment.id}`,
      eventType: 'purchase_order.amended',
      payload: {
        purchaseOrderId: amendment.purchaseOrderId,
        poAmendmentRequestId: amendment.id,
        proposedTotalAmount: amendment.proposedTotalAmount,
      },
    });

    await this.events.save(
      this.events.create({
        tenantId,
        poAmendmentRequestId: amendment.id,
        eventType: 'applied',
        actorUserId: user.sub,
        idempotencyKey: `po-amend-apply:${amendment.id}:${dto.idempotencyKey}`,
      }),
    );

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'po_amendment.applied',
      resourceType: 'po_amendment_request',
      resourceId: amendment.id,
    });

    return this.mapAmendment(applied);
  }
}
