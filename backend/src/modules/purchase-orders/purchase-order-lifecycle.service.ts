import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { asMoney, multiplyMoneyByRate } from '../../common/money';
import { ApprovalInstance } from '../../database/entities/approval-instance.entity';
import { BudgetAccount } from '../../database/entities/budget-account.entity';
import { CostCenterOrgUnit } from '../../database/entities/cost-center-org-unit.entity';
import { PurchaseRequisition } from '../../database/entities/purchase-requisition.entity';
import { PurchaseRequisitionLine } from '../../database/entities/purchase-requisition-line.entity';
import { PurchaseOrderIssuedVersionLine } from '../../database/entities/purchase-order-issued-version-line.entity';
import { PurchaseOrderIssuedVersion } from '../../database/entities/purchase-order-issued-version.entity';
import { PurchaseOrderLine } from '../../database/entities/purchase-order-line.entity';
import { PurchaseOrder } from '../../database/entities/purchase-order.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { OutboxService } from '../common-services/outbox.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import { ApprovalInstancesService } from '../approval-instances/approval-instances.service';
import type { CreateApprovalInstanceDto } from '../approval-instances/dto/create-approval-instance.dto';
import type {
  IssuePurchaseOrderDto,
  SubmitPurchaseOrderDto,
} from './dto/submit-purchase-order.dto';
import { mapApprovalInstanceToPo } from './po-approval-sync';

@Injectable()
export class PurchaseOrderLifecycleService {
  constructor(
    @InjectRepository(PurchaseOrder)
    private readonly orders: Repository<PurchaseOrder>,
    @InjectRepository(PurchaseOrderLine)
    private readonly orderLines: Repository<PurchaseOrderLine>,
    @InjectRepository(PurchaseOrderIssuedVersion)
    private readonly issuedVersions: Repository<PurchaseOrderIssuedVersion>,
    @InjectRepository(ApprovalInstance)
    private readonly approvalInstances: Repository<ApprovalInstance>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly approval: ApprovalInstancesService,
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

  /**
   * Same scope PR approval uses: the source department, plus the first
   * line's cost center, so a workflow pinned to that pair can match.
   */
  private async approvalMatchContext(
    order: PurchaseOrder,
    tenantId: string,
  ): Promise<{ orgUnitId?: string; costCenterId?: string }> {
    const lines = await this.orderLines.find({
      where: { purchaseOrderId: order.id, tenantId },
      order: { lineNumber: 'ASC' },
    });
    const first = lines[0];
    if (!first) return {};
    const prLine = await this.dataSource
      .getRepository(PurchaseRequisitionLine)
      .findOne({
        where: { id: first.purchaseRequisitionLineId, tenantId },
      });
    if (!prLine) return {};
    const pr = await this.dataSource
      .getRepository(PurchaseRequisition)
      .findOne({
        where: { id: prLine.purchaseRequisitionId, tenantId },
      });
    const account = prLine.budgetAccountId
      ? await this.dataSource.getRepository(BudgetAccount).findOne({
          where: { id: prLine.budgetAccountId, tenantId },
        })
      : null;
    let orgUnitId = pr?.orgUnitId ?? null;
    const costCenterId = account?.costCenterId ?? null;
    if (!orgUnitId && costCenterId) {
      const link = await this.dataSource
        .getRepository(CostCenterOrgUnit)
        .findOne({ where: { costCenterId, tenantId } });
      orgUnitId = link?.orgUnitId ?? null;
    }
    return {
      ...(orgUnitId ? { orgUnitId } : {}),
      ...(costCenterId ? { costCenterId } : {}),
    };
  }

  private async loadOrder(
    id: string,
    tenantId: string,
  ): Promise<PurchaseOrder> {
    const order = await this.orders.findOne({ where: { id, tenantId } });
    if (!order) throw new NotFoundException('Purchase order not found');
    return order;
  }

  async refreshApprovalSync(
    purchaseOrderId: string,
    user: RequestUser,
  ): Promise<PurchaseOrder> {
    const tenantId = this.requireBuyer(user);
    const order = await this.loadOrder(purchaseOrderId, tenantId);
    if (!order.approvalInstanceId || order.approvalStatus !== 'pending') {
      return order;
    }
    const instance = await this.approvalInstances.findOne({
      where: { id: order.approvalInstanceId, tenantId },
    });
    if (!instance) return order;
    const target = mapApprovalInstanceToPo(order, instance);
    if (!target) return order;
    order.status = target.status;
    order.approvalStatus = target.approvalStatus;
    return this.orders.save(order);
  }

  async submit(
    id: string,
    dto: SubmitPurchaseOrderDto,
    user: RequestUser,
  ): Promise<PurchaseOrder> {
    const tenantId = this.requireBuyer(user);
    let order = await this.loadOrder(id, tenantId);

    if (
      order.submitIdempotencyKey === dto.idempotencyKey &&
      order.status === 'pending_approval'
    ) {
      return this.refreshApprovalSync(id, user);
    }

    if (order.status !== 'draft') {
      throw new BadRequestException(
        'Only draft purchase orders can be submitted',
      );
    }
    if (!order.budgetCommittedAt) {
      throw new BadRequestException('Budget must be committed before submit');
    }

    const matchContext = await this.approvalMatchContext(order, tenantId);
    const instancePayload: CreateApprovalInstanceDto = {
      documentType: 'purchase_order',
      documentId: order.id,
      amount: multiplyMoneyByRate(order.totalAmount, order.exchangeRate),
      idempotencyKey: `po:${order.id}:approval:${dto.idempotencyKey}`,
      ...matchContext,
    };
    const instance = await this.approval.create(instancePayload, user);

    order.status = 'pending_approval';
    order.approvalInstanceId = instance.id;
    order.approvalStatus = 'pending';
    order.submitIdempotencyKey = dto.idempotencyKey;
    order = await this.orders.save(order);

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'purchase_order.submitted',
      resourceType: 'purchase_order',
      resourceId: order.id,
    });

    return this.refreshApprovalSync(order.id, user);
  }

  async issue(id: string, dto: IssuePurchaseOrderDto, user: RequestUser) {
    const tenantId = this.requireBuyer(user);
    const order = await this.refreshApprovalSync(id, user);
    if (order.status !== 'approved') {
      throw new BadRequestException(
        'Only approved purchase orders can be issued',
      );
    }

    const priorVersion = await this.issuedVersions.findOne({
      where: { tenantId, issueIdempotencyKey: dto.idempotencyKey },
    });
    if (priorVersion) {
      return this.getIssuedSnapshot(order.id, user);
    }
    if (order.issuedVersionNumber != null) {
      throw new ConflictException('Purchase order already issued');
    }

    const lines = await this.orderLines.find({
      where: { purchaseOrderId: order.id, tenantId },
      order: { lineNumber: 'ASC' },
    });

    const issuedAt = new Date();
    const versionNumber = 1;

    const saved = await this.dataSource.transaction(async (manager) => {
      const verRepo = manager.getRepository(PurchaseOrderIssuedVersion);
      const lineRepo = manager.getRepository(PurchaseOrderIssuedVersionLine);
      const orderRepo = manager.getRepository(PurchaseOrder);

      const version = await verRepo.save(
        verRepo.create({
          tenantId,
          purchaseOrderId: order.id,
          versionNumber,
          documentNumber: order.documentNumber,
          currency: order.currency,
          totalAmount: asMoney(order.totalAmount),
          paymentTerms: order.paymentTerms,
          issuedByUserId: user.sub,
          issuedAt,
          issueIdempotencyKey: dto.idempotencyKey,
        }),
      );

      await lineRepo.save(
        lines.map((row) =>
          lineRepo.create({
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

      order.status = 'issued';
      order.issuedVersionNumber = versionNumber;
      order.issuedAt = issuedAt;
      order.supplierConfirmationStatus = 'pending';
      await orderRepo.save(order);

      return version;
    });

    await this.outbox.enqueue({
      idempotencyKey: `purchase-order-issued:${order.id}`,
      eventType: 'purchase_order.issued',
      payload: {
        purchaseOrderId: order.id,
        supplierTenantId: order.supplierTenantId,
        documentNumber: order.documentNumber,
        issuedVersionId: saved.id,
      },
    });

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'purchase_order.issued',
      resourceType: 'purchase_order',
      resourceId: order.id,
      metadata: { issuedVersionId: saved.id },
    });

    return this.getIssuedSnapshot(order.id, user);
  }

  async getIssuedSnapshot(id: string, user: RequestUser) {
    const tenantId = user.role === 'supplier' ? null : this.requireBuyer(user);
    const order =
      user.role === 'supplier'
        ? await this.orders.findOne({
            where: {
              id,
              supplierTenantId: user.tenantId ?? undefined,
            },
          })
        : await this.loadOrder(id, tenantId!);
    if (!order) throw new NotFoundException('Purchase order not found');
    if (order.status !== 'issued' || !order.issuedVersionNumber) {
      throw new BadRequestException('Purchase order is not issued');
    }

    const version = await this.issuedVersions.findOne({
      where: {
        purchaseOrderId: order.id,
        versionNumber: order.issuedVersionNumber,
      },
    });
    if (!version) throw new NotFoundException('Issued version not found');

    const lines = await this.dataSource
      .getRepository(PurchaseOrderIssuedVersionLine)
      .find({
        where: { issuedVersionId: version.id },
        order: { lineNumber: 'ASC' },
      });

    return {
      purchaseOrderId: order.id,
      versionNumber: version.versionNumber,
      documentNumber: version.documentNumber,
      currency: version.currency,
      totalAmount: asMoney(version.totalAmount),
      paymentTerms: version.paymentTerms,
      issuedAt: version.issuedAt,
      pdfSource: {
        header: {
          documentNumber: version.documentNumber,
          totalAmount: asMoney(version.totalAmount),
          currency: version.currency,
          paymentTerms: version.paymentTerms,
        },
        lines: lines.map((row) => ({
          lineNumber: row.lineNumber,
          purchaseRequisitionLineId: row.purchaseRequisitionLineId,
          unitPrice: asMoney(row.unitPrice),
          taxAmount: asMoney(row.taxAmount),
          lineTotal: asMoney(row.lineTotal),
          quantity: row.quantity,
        })),
      },
    };
  }
}
