import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import {
  addMoney,
  asMoney,
  compareMoney,
  isPositiveMoney,
  multiplyMoneyByRate,
  parseMoney,
  parseSignedMoney,
  subMoney,
} from '../../common/money';
import {
  paginationSkipTake,
  toPaginatedResult,
  type PaginatedResult,
} from '../../common/dto/pagination-query.dto';
import { BudgetAccount } from '../../database/entities/budget-account.entity';
import { CostCenterOrgUnit } from '../../database/entities/cost-center-org-unit.entity';
import { FiscalPeriod } from '../../database/entities/fiscal-period.entity';
import { PrBudgetReservation } from '../../database/entities/pr-budget-reservation.entity';
import { PurchaseRequisitionLine } from '../../database/entities/purchase-requisition-line.entity';
import {
  PurchaseRequisition,
  type PrCancellationScope,
  type PrCancellationSelection,
  type PurchaseRequisitionStatus,
} from '../../database/entities/purchase-requisition.entity';
import { ApprovalInstanceEvent } from '../../database/entities/approval-instance-event.entity';
import { ApprovalInstanceTask } from '../../database/entities/approval-instance-task.entity';
import { SourcingEvent } from '../../database/entities/sourcing-event.entity';
import { SourcingEventLine } from '../../database/entities/sourcing-event-line.entity';
import { SourcingEventAward } from '../../database/entities/sourcing-event-award.entity';
import { SourcingEventAwardLine } from '../../database/entities/sourcing-event-award-line.entity';
import { SourcingEventSupplierInvitation } from '../../database/entities/sourcing-event-supplier-invitation.entity';
import { SupplierQuotation } from '../../database/entities/supplier-quotation.entity';
import { Tenant } from '../../database/entities/tenant.entity';
import { PurchaseOrder } from '../../database/entities/purchase-order.entity';
import { PurchaseOrderLine } from '../../database/entities/purchase-order-line.entity';
import { InAppNotification } from '../../database/entities/in-app-notification.entity';
import { AuditEvent } from '../../database/entities/audit-event.entity';
import { OutboxMessage } from '../../database/entities/outbox-message.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { SequencesService } from '../common-services/sequences.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import { appendBudgetLedger } from '../budget-ledger/budget-ledger';
import { ApprovalInstance } from '../../database/entities/approval-instance.entity';
import { ItemMaster } from '../../database/entities/item-master.entity';
import { OrgUnit } from '../../database/entities/org-unit.entity';
import { DeliveryLocation } from '../../database/entities/delivery-location.entity';
import { User } from '../../database/entities/user.entity';
import { PurchaseRequisitionLineDeliveryAllocation } from '../../database/entities/purchase-requisition-line-delivery-allocation.entity';
import { EmployeeOrgMembership } from '../../database/entities/employee-org-membership.entity';
import { PurchaseRequisitionAttachment } from '../../database/entities/purchase-requisition-attachment.entity';
import { StoredDocument } from '../../database/entities/stored-document.entity';
import { Currency } from '../../database/entities/currency.entity';
import { CurrencyExchangeRate } from '../../database/entities/currency-exchange-rate.entity';
import { ProcurementConfig } from '../../database/entities/procurement-config.entity';
import { ApprovalInstancesService } from '../approval-instances/approval-instances.service';
import { ApprovalWorkflowsService } from '../approval-workflows/approval-workflows.service';
import type { CancelPurchaseRequisitionDto } from './dto/cancel-purchase-requisition.dto';
import type { CopyPurchaseRequisitionDto } from './dto/copy-purchase-requisition.dto';
import type { CreateApprovalInstanceDto } from '../approval-instances/dto/create-approval-instance.dto';
import type { CreatePurchaseRequisitionDto } from './dto/create-purchase-requisition.dto';
import type { LinkPrAttachmentDto } from './dto/link-pr-attachment.dto';
import type { UpdatePurchaseRequisitionDto } from './dto/update-purchase-requisition.dto';
import { resolveLineAmount, sumLineAmounts } from './line-amount';
import { mapApprovalInstanceToPr } from './pr-approval-sync';
import type { ReplacePurchaseRequisitionLinesDto } from './dto/replace-purchase-requisition-lines.dto';
import type { ListPurchaseRequisitionsQueryDto } from './dto/list-purchase-requisitions-query.dto';
import type { SubmitPurchaseRequisitionDto } from './dto/submit-purchase-requisition.dto';
import {
  derivePrListBudgetStatus,
  type PrListBudgetStatus,
} from './pr-budget-status';
import {
  canReserveAmount,
  releaseReserveAmount,
  snapshotFromBalances,
} from './pr-budget-reserve';
import {
  activeAmountOf,
  derivePrItemLifecycleStatus,
  derivePrLifecycleStatus,
  derivePrProcurementStatus,
  derivePrWorkspaceActions,
  moneyPercent,
  sumMoneyStrings,
} from './pr-workspace';
import { GoodsReceipt } from '../../database/entities/goods-receipt.entity';
import { GoodsReceiptLine } from '../../database/entities/goods-receipt-line.entity';
import { PurchaseRequisitionLineRequirement } from '../../database/entities/purchase-requisition-line-requirement.entity';
import { BudgetLedgerEntry } from '../../database/entities/budget-ledger-entry.entity';

type PrCancellationExecuteOptions = {
  tenantId: string;
  auditActorUserId: string;
  cancelledByUserId: string;
  approvedByUserId?: string | null;
  approvedAt?: Date | null;
  approvalInstanceId?: string | null;
  reasonCode: string;
  remark?: string | null;
  supplierMessage?: string | null;
  scope: PrCancellationScope;
  selections: PrCancellationSelection[];
  cancellationRequestId: string;
  requestedByUserId?: string | null;
  requestedAt?: Date | null;
};

const TERMINAL: PurchaseRequisitionStatus[] = [
  'cancelled',
  'recalled',
  'rejected',
  'closed',
];

const BUDGET_ACTIVE_STATUSES: PurchaseRequisitionStatus[] = [
  'submitted',
  'pending_approval',
  'approved',
];

type LineInput = CreatePurchaseRequisitionDto['lines'][number];

export type PurchaseRequisitionListItem = {
  id: string;
  documentNumber: string;
  status: PurchaseRequisitionStatus;
  fiscalPeriodId: string;
  orgUnitId: string | null;
  requestedByUserId: string;
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
  totalAmount: string;
  budgetStatus: PrListBudgetStatus;
  cancellationApprovalStatus: string;
  /** Distinct catalog items on the PR lines, in line order (code + name). */
  items: { itemCode: string; name: string }[];
};

@Injectable()
export class PurchaseRequisitionsService {
  constructor(
    @InjectRepository(PurchaseRequisition)
    private readonly prs: Repository<PurchaseRequisition>,
    @InjectRepository(PurchaseRequisitionLine)
    private readonly lines: Repository<PurchaseRequisitionLine>,
    @InjectRepository(PrBudgetReservation)
    private readonly reservations: Repository<PrBudgetReservation>,
    @InjectRepository(BudgetAccount)
    private readonly accounts: Repository<BudgetAccount>,
    @InjectRepository(FiscalPeriod)
    private readonly fiscalPeriods: Repository<FiscalPeriod>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly sequences: SequencesService,
    private readonly audit: AuditService,
    private readonly approvalInstances: ApprovalInstancesService,
    @InjectRepository(ApprovalInstance)
    private readonly approvalInstanceRows: Repository<ApprovalInstance>,
    @InjectRepository(PurchaseRequisitionAttachment)
    private readonly attachments: Repository<PurchaseRequisitionAttachment>,
    @InjectRepository(StoredDocument)
    private readonly storedDocuments: Repository<StoredDocument>,
    @InjectRepository(OrgUnit)
    private readonly orgUnits: Repository<OrgUnit>,
    @InjectRepository(ItemMaster)
    private readonly items: Repository<ItemMaster>,
    @InjectRepository(Currency)
    private readonly currencies: Repository<Currency>,
    @InjectRepository(CurrencyExchangeRate)
    private readonly currencyRates: Repository<CurrencyExchangeRate>,
    @InjectRepository(ProcurementConfig)
    private readonly procurementConfigs: Repository<ProcurementConfig>,
    @InjectRepository(ApprovalInstanceEvent)
    private readonly approvalInstanceEvents: Repository<ApprovalInstanceEvent>,
    private readonly approvalWorkflows: ApprovalWorkflowsService,
  ) {}

  /**
   * PR freeze rule: a cancelled PR accepts no mutation, and while a
   * cancellation approval is pending the PR is locked (no line
   * edits, submit or close) until the request is decided.
   */
  private assertPrMutable(pr: PurchaseRequisition): void {
    if (pr.status === 'cancelled') {
      throw new BadRequestException('Purchase requisition has been cancelled');
    }
    if (pr.cancellationApprovalStatus === 'pending') {
      throw new BadRequestException(
        'PR cancellation is pending approval — operations are locked until the request is decided',
      );
    }
  }

  private writeLockOption():
    { lock: { mode: 'pessimistic_write' } } | Record<string, never> {
    return this.dataSource.options.type === 'postgres'
      ? { lock: { mode: 'pessimistic_write' } }
      : {};
  }

  private requireTenant(user: RequestUser): string {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  async create(dto: CreatePurchaseRequisitionDto, user: RequestUser) {
    const tenantId = this.requireTenant(user);
    await this.assertFiscalPeriodOpen(dto.fiscalPeriodId, tenantId);
    await this.validateLineInputs(dto.lines, tenantId);

    // Requester defaults to the signed-in user; when explicitly given,
    // they must be a tenant user and — if they have a department
    // membership — belong to the requesting department.
    const requestedByUserId = dto.requestedByUserId ?? user.sub;
    if (dto.requestedByUserId && dto.requestedByUserId !== user.sub) {
      const requester = await this.dataSource
        .getRepository(User)
        .findOne({ where: { id: dto.requestedByUserId, tenantId } });
      if (!requester) {
        throw new BadRequestException('Requester not found in tenant');
      }
      if (dto.orgUnitId) {
        const membership = await this.dataSource
          .getRepository(EmployeeOrgMembership)
          .findOne({
            where: { tenantId, userId: dto.requestedByUserId },
          });
        if (membership && membership.orgUnitId !== dto.orgUnitId) {
          throw new BadRequestException(
            'Requester does not belong to the selected department',
          );
        }
      }
    }

    if (dto.deliveryLocationId) {
      const location = await this.dataSource
        .getRepository(DeliveryLocation)
        .findOne({
          where: { id: dto.deliveryLocationId, tenantId },
        });
      if (!location || location.status !== 'active') {
        throw new BadRequestException(
          'Delivery location not found or inactive',
        );
      }
    }

    if (
      dto.requisitionType !== 'goods' &&
      (dto.requireDelivery ||
        dto.lines.some((l) => l.deliveryAllocations?.length))
    ) {
      throw new BadRequestException(
        'Delivery allocations apply only to goods requisitions',
      );
    }
    const requireDelivery =
      dto.requireDelivery ??
      dto.lines.some((l) => l.deliveryAllocations?.length);

    await this.assertLineBudgetAccounts(
      dto.lines,
      tenantId,
      dto.fiscalPeriodId,
      dto.orgUnitId,
    );

    const quotationCurrencies = [
      ...new Set(
        (dto.quotationCurrencies?.length
          ? dto.quotationCurrencies
          : [dto.currency ?? 'VND']
        ).map((code) => code.toUpperCase()),
      ),
    ];

    // Snapshot the directory rate for every accepted quotation currency
    // at creation time. Missing rates stay null (shown as "no rate yet")
    // instead of blocking PR creation; the primary currency snapshot is
    // refreshed again at submit time via resolvePrRate.
    const snapshotConfig = await this.procurementConfigs.findOne({
      where: { tenantId },
    });
    const snapshotBaseCurrency =
      snapshotConfig?.settings?.defaultCurrency?.toUpperCase() ?? 'VND';
    const quotationExchangeRates = await Promise.all(
      quotationCurrencies.map(async (code) => {
        try {
          const resolved = await this.resolvePrRate(code, tenantId);
          return {
            currency: code,
            baseCurrency: resolved.baseCurrency,
            rate: resolved.rate,
            rateDate: resolved.rateDate,
            source: resolved.rateSource,
          };
        } catch {
          return {
            currency: code,
            baseCurrency: snapshotBaseCurrency,
            rate: null,
            rateDate: null,
            source: null,
          };
        }
      }),
    );

    const seq = await this.sequences.next(user, 'purchase_requisition');
    const documentNumber = `PR-${String(seq.value).padStart(6, '0')}`;

    const pr = await this.prs.save(
      this.prs.create({
        tenantId,
        documentNumber,
        status: 'draft',
        requisitionType: dto.requisitionType,
        currency: quotationCurrencies[0],
        quotationCurrencies,
        quotationExchangeRates,
        baseCurrency: 'VND',
        fiscalPeriodId: dto.fiscalPeriodId,
        submitIdempotencyKey: null,
        lineVersion: 1,
        createdByUserId: user.sub,
        requestedByUserId,
        title: dto.title?.trim() ?? null,
        orgUnitId: dto.orgUnitId ?? null,
        deliveryLocationId: dto.deliveryLocationId ?? null,
        requireDelivery,
        neededByDate: dto.neededByDate ?? null,
        expiresAt: dto.expiresAt ?? null,
        notes: dto.notes?.trim() ?? null,
        approvalStatus: 'none',
        revisionNumber: 1,
      }),
    );
    if (dto.orgUnitId) {
      await this.assertOrgUnit(dto.orgUnitId, tenantId);
    }

    await this.insertLines(this.dataSource.manager, pr, tenantId, dto.lines);

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'purchase_requisition.created',
      resourceType: 'purchase_requisition',
      resourceId: pr.id,
      metadata: { requestedByUserId },
    });

    return this.get(pr.id, user);
  }

  async list(
    query: ListPurchaseRequisitionsQueryDto,
    user: RequestUser,
  ): Promise<PaginatedResult<PurchaseRequisitionListItem>> {
    // Platform admins have no tenant in their token: they may either
    // narrow the list to one tenant (?tenantId=...) or list across all
    // tenants. Everyone else is locked to their token tenant.
    let tenantId: string | null;
    if (user.role === 'platform_admin') {
      tenantId = query.tenantId ?? user.tenantId ?? null;
      if (tenantId) assertTenantAccess(tenantId, user);
    } else {
      tenantId = this.requireTenant(user);
      if (query.tenantId && query.tenantId !== tenantId) {
        throw new ForbiddenException('Cross-tenant access denied');
      }
    }
    const { skip, take, page, limit } = paginationSkipTake(query);

    const qb = this.prs.createQueryBuilder('pr');
    if (tenantId) {
      qb.where('pr.tenantId = :tenantId', { tenantId });
    }

    // Visibility: the whole tenant lists PRs by department / requester /
    // creator filters below — no per-user ownership restriction.
    if (query.status) {
      qb.andWhere('pr.status = :status', { status: query.status });
    }
    if (query.requesterUserId) {
      qb.andWhere(
        '(pr.requestedByUserId = :requesterUserId OR (pr.requestedByUserId IS NULL AND pr.createdByUserId = :requesterUserId))',
        { requesterUserId: query.requesterUserId },
      );
    }
    if (query.createdByUserId) {
      qb.andWhere('pr.createdByUserId = :createdByUserId', {
        createdByUserId: query.createdByUserId,
      });
    }
    if (query.createdFrom) {
      qb.andWhere('pr.createdAt >= :createdFrom', {
        createdFrom: new Date(query.createdFrom),
      });
    }
    if (query.createdTo) {
      qb.andWhere('pr.createdAt <= :createdTo', {
        createdTo: new Date(query.createdTo),
      });
    }
    if (query.q) {
      const pattern = `%${query.q}%`;
      if (this.dataSource.options.type === 'postgres') {
        qb.andWhere('pr.documentNumber ILIKE :q', { q: pattern });
      } else {
        qb.andWhere('LOWER(pr.documentNumber) LIKE LOWER(:q)', { q: pattern });
      }
    }
    if (query.orgUnitId) {
      // Header department (shown in the list's Department column) or any
      // line whose budget cost center belongs to the department.
      qb.andWhere(
        (existsQb) => {
          const sub = existsQb
            .subQuery()
            .select('1')
            .from(PurchaseRequisitionLine, 'line')
            .innerJoin(BudgetAccount, 'ba', 'ba.id = line.budgetAccountId')
            .innerJoin(
              CostCenterOrgUnit,
              'ccou',
              'ccou.costCenterId = ba.costCenterId',
            )
            .where('line.purchaseRequisitionId = pr.id')
            .andWhere('ccou.orgUnitId = :orgUnitId', {
              orgUnitId: query.orgUnitId,
            })
            .getQuery();
          return `(pr.orgUnitId = :orgUnitId OR EXISTS ${sub})`;
        },
        { orgUnitId: query.orgUnitId },
      );
    }

    qb.orderBy('pr.createdAt', 'DESC').skip(skip).take(take);

    const [rows, total] = await qb.getManyAndCount();
    if (rows.length === 0) {
      return toPaginatedResult([], total, page, limit);
    }

    const ids = rows.map((row) => row.id);
    const lineTotals = await this.lines
      .createQueryBuilder('line')
      .select('line.purchaseRequisitionId', 'prId')
      .addSelect('SUM(line.amount)', 'totalAmount')
      .where('line.purchaseRequisitionId IN (:...ids)', { ids })
      .groupBy('line.purchaseRequisitionId')
      .getRawMany<{ prId: string; totalAmount: string }>();

    const reservationStats = await this.reservations
      .createQueryBuilder('res')
      .select('res.purchaseRequisitionId', 'prId')
      .addSelect(
        `SUM(CASE WHEN res.status = 'active' THEN 1 ELSE 0 END)`,
        'activeCount',
      )
      .addSelect('COUNT(*)', 'totalCount')
      .where('res.purchaseRequisitionId IN (:...ids)', { ids })
      .groupBy('res.purchaseRequisitionId')
      .getRawMany<{ prId: string; activeCount: string; totalCount: string }>();

    const itemRows = await this.lines
      .createQueryBuilder('line')
      .innerJoin(
        ItemMaster,
        'item',
        'item.id = line.itemMasterId AND item.tenantId = line.tenantId',
      )
      .select('line.purchaseRequisitionId', 'prId')
      .addSelect('line.itemMasterId', 'itemMasterId')
      .addSelect('item.itemCode', 'itemCode')
      .addSelect('item.name', 'itemName')
      .where('line.purchaseRequisitionId IN (:...ids)', { ids })
      .orderBy('line.lineNumber', 'ASC')
      .getRawMany<{
        prId: string;
        itemMasterId: string;
        itemCode: string;
        itemName: string;
      }>();

    const itemsByPr = new Map<string, { itemCode: string; name: string }[]>();
    const seenItemByPr = new Map<string, Set<string>>();
    for (const row of itemRows) {
      let seen = seenItemByPr.get(row.prId);
      if (!seen) {
        seen = new Set();
        seenItemByPr.set(row.prId, seen);
      }
      if (seen.has(row.itemMasterId)) continue;
      seen.add(row.itemMasterId);
      const items = itemsByPr.get(row.prId) ?? [];
      items.push({ itemCode: row.itemCode, name: row.itemName });
      itemsByPr.set(row.prId, items);
    }

    const totalByPr = new Map(
      lineTotals.map((row) => [row.prId, asMoney(row.totalAmount ?? '0')]),
    );
    const resByPr = new Map(
      reservationStats.map((row) => [
        row.prId,
        {
          active: Number(row.activeCount ?? 0),
          total: Number(row.totalCount ?? 0),
        },
      ]),
    );

    for (let i = 0; i < rows.length; i += 1) {
      if (rows[i].cancellationApprovalStatus === 'pending') {
        rows[i] = await this.syncCancellationIfNeeded(rows[i], user);
      }
    }
    const data: PurchaseRequisitionListItem[] = rows.map((pr) => {
      const stats = resByPr.get(pr.id) ?? { active: 0, total: 0 };
      return {
        id: pr.id,
        documentNumber: pr.documentNumber,
        status: pr.status,
        fiscalPeriodId: pr.fiscalPeriodId,
        orgUnitId: pr.orgUnitId,
        requestedByUserId: pr.requestedByUserId ?? pr.createdByUserId,
        createdByUserId: pr.createdByUserId,
        createdAt: pr.createdAt,
        updatedAt: pr.updatedAt,
        totalAmount: totalByPr.get(pr.id) ?? '0.00',
        budgetStatus: derivePrListBudgetStatus(
          pr.status,
          stats.active,
          stats.total,
        ),
        cancellationApprovalStatus: pr.cancellationApprovalStatus ?? 'none',
        items: itemsByPr.get(pr.id) ?? [],
      };
    });

    return toPaginatedResult(data, total, page, limit);
  }

  /** Sync PR header from linked approval instance (e.g. after inbox actions). */
  async refreshApprovalSync(prId: string, user: RequestUser): Promise<void> {
    const tenantId = this.requireTenant(user);
    const pr = await this.prs.findOne({ where: { id: prId, tenantId } });
    if (!pr) throw new NotFoundException('Purchase requisition not found');
    await this.syncApprovalIfNeeded(pr, user);
    await this.syncCancellationIfNeeded(pr, user);
  }

  async get(id: string, user: RequestUser) {
    // Platform admins carry no tenant in their token, so resolve the PR
    // by id alone; tenant buyers stay scoped to their token tenant.
    const tenantId =
      user.role === 'platform_admin' && !user.tenantId
        ? null
        : this.requireTenant(user);
    let pr = tenantId
      ? await this.prs.findOne({ where: { id, tenantId } })
      : await this.prs.findOne({ where: { id } });
    if (!pr) throw new NotFoundException('Purchase requisition not found');
    pr = await this.syncApprovalIfNeeded(pr, user);
    pr = await this.syncCancellationIfNeeded(pr, user);
    const lineRows = await this.lines.find({
      where: { purchaseRequisitionId: pr.id },
      relations: { deliveryAllocations: true },
      order: { lineNumber: 'ASC' },
    });
    const lines = lineRows.map((line) => ({
      ...line,
      deliveryAllocations:
        line.deliveryAllocations?.map((a) => ({
          deliveryLocationId: a.deliveryLocationId,
          quantity: String(a.quantity),
          deliveryFeeAmount: String(a.deliveryFeeAmount ?? '0.00'),
          deliveryLocationCode: a.deliveryLocationCode ?? null,
          deliveryLocationName: a.deliveryLocationName ?? null,
          deliveryAddress: a.deliveryAddress ?? null,
        })) ?? null,
    }));
    const reservations = await this.reservations.find({
      where: { purchaseRequisitionId: pr.id, status: 'active' },
      order: { createdAt: 'ASC' },
    });
    const attachmentRows = await this.attachments.find({
      where: { purchaseRequisitionId: pr.id, tenantId: pr.tenantId },
      order: { createdAt: 'ASC' },
    });
    return { ...pr, lines, reservations, attachments: attachmentRows };
  }

  async updateHeader(
    id: string,
    dto: UpdatePurchaseRequisitionDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireTenant(user);
    const pr = await this.prs.findOne({ where: { id, tenantId } });
    if (!pr) throw new NotFoundException('Purchase requisition not found');
    if (pr.status !== 'draft') {
      throw new BadRequestException('Only draft PRs can update header');
    }
    this.assertPrMutable(pr);
    if (dto.orgUnitId) {
      await this.assertOrgUnit(dto.orgUnitId, tenantId);
    }
    if (dto.title !== undefined) pr.title = dto.title?.trim() ?? null;
    if (dto.requireDelivery !== undefined)
      pr.requireDelivery = dto.requireDelivery;
    if (dto.orgUnitId !== undefined) pr.orgUnitId = dto.orgUnitId;
    if (dto.neededByDate !== undefined) pr.neededByDate = dto.neededByDate;
    if (dto.expiresAt !== undefined) pr.expiresAt = dto.expiresAt;
    if (dto.notes !== undefined) pr.notes = dto.notes?.trim() ?? null;
    if (dto.currency !== undefined) pr.currency = dto.currency.toUpperCase();
    await this.prs.save(pr);
    return this.get(id, user);
  }

  async listAttachments(prId: string, user: RequestUser) {
    const tenantId = this.requireTenant(user);
    const pr = await this.prs.findOne({ where: { id: prId, tenantId } });
    if (!pr) throw new NotFoundException('Purchase requisition not found');
    return this.attachments.find({
      where: { purchaseRequisitionId: pr.id, tenantId },
      order: { createdAt: 'ASC' },
    });
  }

  async linkAttachment(
    prId: string,
    dto: LinkPrAttachmentDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireTenant(user);
    const pr = await this.prs.findOne({ where: { id: prId, tenantId } });
    if (!pr) throw new NotFoundException('Purchase requisition not found');
    if (pr.status !== 'draft') {
      throw new BadRequestException('Attachments only on draft PRs');
    }
    const doc = await this.storedDocuments.findOne({
      where: { id: dto.storedDocumentId, tenantId },
    });
    if (!doc) throw new NotFoundException('Stored document not found');
    await this.attachments.save(
      this.attachments.create({
        tenantId,
        purchaseRequisitionId: pr.id,
        storedDocumentId: doc.id,
        label: dto.label?.trim() ?? null,
      }),
    );
    return this.listAttachments(prId, user);
  }

  async revise(id: string, user: RequestUser) {
    const tenantId = this.requireTenant(user);
    const pr = await this.prs.findOne({ where: { id, tenantId } });
    if (!pr) throw new NotFoundException('Purchase requisition not found');
    if (pr.status !== 'returned') {
      throw new BadRequestException(
        'Only returned PRs can be revised to draft',
      );
    }
    this.assertPrMutable(pr);
    pr.status = 'draft';
    pr.approvalStatus = 'none';
    pr.approvalInstanceId = null;
    pr.revisionNumber += 1;
    await this.prs.save(pr);
    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'purchase_requisition.revised',
      resourceType: 'purchase_requisition',
      resourceId: pr.id,
      metadata: { revisionNumber: pr.revisionNumber },
    });
    return this.get(id, user);
  }

  /**
   * Copy an existing PR into a brand-new draft (new document number,
   * status draft, revision 1). Reuses create() so every business rule
   * (open fiscal period, active budget accounts for the period and
   * department, delivery locations, requester membership) is
   * re-validated for the copy instead of trusting the source snapshot.
   * The source PR is never mutated; attachments are not copied. An
   * already-past expiresAt is dropped so the draft is not born expired.
   */
  async copy(
    id: string,
    user: RequestUser,
    dto: CopyPurchaseRequisitionDto = {},
  ) {
    const tenantId = this.requireTenant(user);
    const source = await this.prs.findOne({ where: { id, tenantId } });
    if (!source) throw new NotFoundException('Purchase requisition not found');

    const sourceLines = await this.lines.find({
      where: { purchaseRequisitionId: source.id, tenantId },
      order: { lineNumber: 'ASC' },
    });
    if (sourceLines.length === 0) {
      throw new BadRequestException(
        'Source purchase requisition has no lines to copy',
      );
    }

    const allocations = await this.dataSource
      .getRepository(PurchaseRequisitionLineDeliveryAllocation)
      .find({
        where: {
          purchaseRequisitionLineId: In(sourceLines.map((l) => l.id)),
        },
        order: { createdAt: 'ASC' },
      });
    const allocationsByLine = new Map<
      string,
      Array<{
        deliveryLocationId: string;
        quantity: string;
        deliveryFeeAmount: string;
      }>
    >();
    for (const a of allocations) {
      const bucket = allocationsByLine.get(a.purchaseRequisitionLineId) ?? [];
      bucket.push({
        deliveryLocationId: a.deliveryLocationId,
        quantity: a.quantity,
        deliveryFeeAmount: a.deliveryFeeAmount,
      });
      allocationsByLine.set(a.purchaseRequisitionLineId, bucket);
    }

    const lines: LineInput[] = sourceLines.map((l) => ({
      lineNumber: l.lineNumber,
      lineType: l.lineType,
      deliveryLocationId: l.deliveryLocationId ?? undefined,
      budgetAccountId: l.budgetAccountId,
      amount: l.amount,
      quantity: l.quantity ?? undefined,
      unitPrice: l.unitPrice ?? undefined,
      description: l.description ?? undefined,
      itemMasterId: l.itemMasterId ?? undefined,
      neededByDate: l.neededByDate ?? source.neededByDate ?? undefined,
      deliveryAllocations: allocationsByLine.get(l.id),
    }));
    const missingDate = lines.find(
      (l) => l.lineType !== 'delivery' && !l.neededByDate,
    );
    if (missingDate) {
      throw new BadRequestException(
        `Source PR line ${missingDate.lineNumber} has no needed-by date — set it on the source PR before copying`,
      );
    }

    const today = new Date().toISOString().slice(0, 10);
    const title =
      dto.title?.trim() ||
      (source.title ? `${source.title} (copy)`.slice(0, 255) : undefined);

    const created = await this.create(
      {
        requisitionType: source.requisitionType,
        currency: source.currency,
        quotationCurrencies: source.quotationCurrencies ?? undefined,
        fiscalPeriodId: source.fiscalPeriodId,
        title,
        orgUnitId: source.orgUnitId ?? undefined,
        requestedByUserId: source.requestedByUserId ?? undefined,
        requireDelivery: source.requireDelivery,
        deliveryLocationId: source.deliveryLocationId ?? undefined,
        neededByDate: source.neededByDate ?? undefined,
        expiresAt:
          source.expiresAt && source.expiresAt > today
            ? source.expiresAt
            : undefined,
        notes: source.notes ?? undefined,
        lines,
      } as CreatePurchaseRequisitionDto,
      user,
    );

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'purchase_requisition.copied',
      resourceType: 'purchase_requisition',
      resourceId: created.id,
      metadata: {
        sourcePrId: source.id,
        sourceDocumentNumber: source.documentNumber,
        sourceStatus: source.status,
      },
    });

    return created;
  }

  async close(id: string, user: RequestUser) {
    const tenantId = this.requireTenant(user);
    return this.dataSource.transaction(async (manager) => {
      const prRepo = manager.getRepository(PurchaseRequisition);
      const pr = await prRepo.findOne({
        where: { id, tenantId },
        ...this.writeLockOption(),
      });
      if (!pr) throw new NotFoundException('Purchase requisition not found');
      if (pr.status !== 'approved') {
        throw new BadRequestException('Only approved PRs can be closed');
      }
      this.assertPrMutable(pr);
      const active = await manager.getRepository(PrBudgetReservation).count({
        where: { purchaseRequisitionId: pr.id, status: 'active' },
      });
      if (active > 0) {
        throw new ConflictException(
          'Cannot close PR while budget reservations remain active',
        );
      }
      pr.status = 'closed';
      await prRepo.save(pr);
      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'purchase_requisition.closed',
        resourceType: 'purchase_requisition',
        resourceId: pr.id,
      });
      return this.get(id, user);
    });
  }

  async listReservations(
    prId: string,
    user: RequestUser,
  ): Promise<PrBudgetReservation[]> {
    const tenantId = this.requireTenant(user);
    const pr = await this.prs.findOne({ where: { id: prId, tenantId } });
    if (!pr) throw new NotFoundException('Purchase requisition not found');
    return this.reservations.find({
      where: { purchaseRequisitionId: pr.id },
      order: { createdAt: 'ASC' },
    });
  }

  async replaceLines(
    id: string,
    dto: ReplacePurchaseRequisitionLinesDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireTenant(user);
    await this.validateLineInputs(dto.lines, tenantId);

    await this.dataSource.transaction(async (manager) => {
      const prRepo = manager.getRepository(PurchaseRequisition);
      const pr = await prRepo.findOne({
        where: { id, tenantId },
        ...this.writeLockOption(),
      });
      if (!pr) throw new NotFoundException('Purchase requisition not found');
      if (TERMINAL.includes(pr.status)) {
        throw new BadRequestException('Purchase requisition is closed');
      }
      if (pr.status !== 'draft') {
        throw new BadRequestException('Only draft PR lines can be edited');
      }
      this.assertPrMutable(pr);
      const existingLines = await manager
        .getRepository(PurchaseRequisitionLine)
        .find({ where: { purchaseRequisitionId: pr.id } });
      if (
        existingLines.some(
          (l) =>
            Number(l.cancelledQuantity ?? 0) > 0 ||
            Number(l.cancelledAmount ?? 0) > 0,
        )
      ) {
        throw new BadRequestException(
          'PR has cancelled items — lines can no longer be replaced',
        );
      }
      if (Number(pr.lineVersion) !== Number(dto.lineVersion)) {
        throw new ConflictException('Stale line version');
      }
      if (
        pr.requisitionType !== 'goods' &&
        dto.lines.some((l) => l.deliveryAllocations?.length)
      ) {
        throw new BadRequestException(
          'Delivery allocations apply only to goods requisitions',
        );
      }
      await this.assertLineBudgetAccounts(
        dto.lines,
        tenantId,
        pr.fiscalPeriodId,
        pr.orgUnitId,
      );

      await manager
        .getRepository(PurchaseRequisitionLine)
        .delete({ purchaseRequisitionId: pr.id });
      await this.insertLines(manager, pr, tenantId, dto.lines);

      pr.lineVersion += 1;
      await prRepo.save(pr);

      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'purchase_requisition.lines_updated',
        resourceType: 'purchase_requisition',
        resourceId: pr.id,
      });
    });
    return this.get(id, user);
  }

  async submit(
    id: string,
    dto: SubmitPurchaseRequisitionDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireTenant(user);

    if (dto.idempotencyKey) {
      const prior = await this.prs.findOne({
        where: {
          tenantId,
          submitIdempotencyKey: dto.idempotencyKey,
        },
      });
      if (
        prior &&
        (prior.status === 'pending_approval' ||
          prior.status === 'submitted' ||
          prior.status === 'approved')
      ) {
        return this.get(prior.id, user);
      }
    }

    await this.dataSource.transaction(async (manager) => {
      const prRepo = manager.getRepository(PurchaseRequisition);
      const pr = await prRepo.findOne({
        where: { id, tenantId },
        ...this.writeLockOption(),
      });
      if (!pr) throw new NotFoundException('Purchase requisition not found');
      if (
        pr.status === 'pending_approval' ||
        pr.status === 'submitted' ||
        pr.status === 'approved'
      ) {
        if (
          dto.idempotencyKey &&
          pr.submitIdempotencyKey === dto.idempotencyKey
        ) {
          return;
        }
        throw new ConflictException('Purchase requisition already submitted');
      }
      if (pr.status !== 'draft') {
        throw new BadRequestException('Only draft PRs can be submitted');
      }
      if (
        pr.expiresAt &&
        pr.expiresAt < new Date().toISOString().slice(0, 10)
      ) {
        throw new BadRequestException('Purchase requisition has expired');
      }
      this.assertPrMutable(pr);

      const lineRows = await manager
        .getRepository(PurchaseRequisitionLine)
        .find({
          where: { purchaseRequisitionId: pr.id },
          order: { lineNumber: 'ASC' },
        });
      if (lineRows.length === 0) {
        throw new BadRequestException('Purchase requisition has no lines');
      }

      const { baseCurrency, rate, rateDate, rateSource } =
        await this.resolvePrRate(pr.currency, tenantId);
      pr.baseCurrency = baseCurrency;
      // Single budget exchange-rate fields were removed: the resolved
      // primary rate now lives in the quotation snapshot list (first
      // entry = primary currency), refreshed at submit time.
      const snapshot = pr.quotationExchangeRates ?? [];
      const primaryIndex = snapshot.findIndex(
        (e) => e.currency === pr.currency,
      );
      const primaryEntry = {
        currency: pr.currency,
        baseCurrency,
        rate,
        rateDate,
        source: rateSource,
      };
      if (primaryIndex >= 0) snapshot[primaryIndex] = primaryEntry;
      else snapshot.unshift(primaryEntry);
      pr.quotationExchangeRates = snapshot;
      const deltas = this.reserveDeltasFromLines(lineRows, rate);
      await this.applyReserveDeltas(
        manager,
        tenantId,
        deltas,
        user,
        `pr:${pr.id}:submit:${dto.idempotencyKey ?? pr.lineVersion}`,
        pr.id,
      );
      await this.createActiveReservations(
        manager,
        pr,
        lineRows,
        tenantId,
        rate,
      );

      pr.status = 'pending_approval';
      pr.submitIdempotencyKey = dto.idempotencyKey ?? null;
      await prRepo.save(pr);

      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'purchase_requisition.submitted',
        resourceType: 'purchase_requisition',
        resourceId: pr.id,
        metadata: { idempotencyKey: dto.idempotencyKey ?? null },
      });
    });

    const prAfter = await this.prs.findOne({ where: { id, tenantId } });
    if (!prAfter) throw new NotFoundException('Purchase requisition not found');
    const lineRows = await this.lines.find({
      where: { purchaseRequisitionId: prAfter.id },
      order: { lineNumber: 'ASC' },
    });
    if (!prAfter.approvalInstanceId) {
      await this.launchApprovalInstance(
        prAfter,
        lineRows,
        user,
        dto.idempotencyKey ?? String(prAfter.lineVersion),
      );
      await this.prs.save(prAfter);
    }
    return this.get(id, user);
  }

  private formatPrQty(value: number): string {
    return parseFloat(value.toFixed(6)).toString();
  }

  /**
   * Centralized PR cancellation analysis (single source of truth for
   * the preview endpoint, the cancel endpoint and the approval sync).
   * Read-only. Quantities are derived from the amount-based model:
   * allocated from live RFQ lines, ordered from active PO lines, and
   * previously cancelled from the line counters.
   */
  private async buildPrCancellationImpact(
    pr: PurchaseRequisition,
    manager: EntityManager,
    options?: {
      user?: RequestUser;
      scope?: PrCancellationScope;
      items?: Array<{ lineId: string; quantity?: string | null }>;
    },
  ) {
    const tenantId = pr.tenantId;
    const scope: PrCancellationScope = options?.scope ?? 'full';
    const lines = await manager.find(PurchaseRequisitionLine, {
      where: { purchaseRequisitionId: pr.id, tenantId },
      order: { lineNumber: 'ASC' },
    });
    const lineById = new Map(lines.map((l) => [l.id, l]));
    const lineIds = lines.map((l) => l.id);
    for (const item of options?.items ?? []) {
      if (!lineById.has(item.lineId)) {
        throw new BadRequestException(
          'Cancellation item does not belong to this purchase requisition',
        );
      }
    }
    const selectionByLine = new Map(
      (options?.items ?? []).map((i) => [i.lineId, i.quantity ?? null]),
    );

    const itemIds = [
      ...new Set(
        lines.map((l) => l.itemMasterId).filter((v): v is string => Boolean(v)),
      ),
    ];
    const itemMasters = itemIds.length
      ? await manager.find(ItemMaster, {
          where: { id: In(itemIds), tenantId },
        })
      : [];
    const itemById = new Map(itemMasters.map((i) => [i.id, i]));

    const reservations = lineIds.length
      ? await manager.find(PrBudgetReservation, {
          where: {
            purchaseRequisitionId: pr.id,
            tenantId,
            status: 'active',
          },
        })
      : [];
    const reservationByLine = new Map(
      reservations.map((r) => [r.purchaseRequisitionLineId, r]),
    );

    const sourcedByLine = new Map<string, string>();
    if (lineIds.length) {
      const sourcedRows = await manager
        .createQueryBuilder(SourcingEventLine, 'sel')
        .innerJoin(SourcingEvent, 'se', 'se.id = sel.sourcing_event_id')
        .select('sel.purchase_requisition_line_id', 'purchaseRequisitionLineId')
        .addSelect('SUM(sel.amount)', 'total')
        .where('sel.tenant_id = :tenantId', { tenantId })
        .andWhere('se.status IN (:...statuses)', {
          statuses: ['draft', 'sent'],
        })
        .andWhere('sel.purchase_requisition_line_id IN (:...lineIds)', {
          lineIds,
        })
        .groupBy('sel.purchase_requisition_line_id')
        .getRawMany<{
          purchaseRequisitionLineId: string;
          total: string | null;
        }>();
      for (const row of sourcedRows) {
        sourcedByLine.set(
          row.purchaseRequisitionLineId,
          asMoney(parseMoney(row.total ?? '0')),
        );
      }
    }

    const eventLines = lineIds.length
      ? await manager.find(SourcingEventLine, {
          where: { tenantId, purchaseRequisitionLineId: In(lineIds) },
        })
      : [];
    const approvedAwards = eventLines.length
      ? await manager.find(SourcingEventAward, {
          where: {
            tenantId,
            status: 'approved',
            sourcingEventId: In(eventLines.map((row) => row.sourcingEventId)),
          },
        })
      : [];
    const awardLines = approvedAwards.length
      ? await manager.find(SourcingEventAwardLine, {
          where: { tenantId, awardId: In(approvedAwards.map((row) => row.id)) },
        })
      : [];
    const awardPoLines = awardLines.length
      ? await manager.find(PurchaseOrderLine, {
          where: {
            tenantId,
            sourcingEventAwardLineId: In(awardLines.map((row) => row.id)),
          },
        })
      : [];
    const awardPoIds = [
      ...new Set(awardPoLines.map((row) => row.purchaseOrderId)),
    ];
    const awardPos = awardPoIds.length
      ? await manager.find(PurchaseOrder, {
          where: { tenantId, id: In(awardPoIds) },
        })
      : [];
    const liveAwardPoIds = new Set(
      awardPos.filter((row) => row.status !== 'cancelled').map((row) => row.id),
    );
    for (const allocation of awardLines) {
      const source = lineById.get(allocation.purchaseRequisitionLineId);
      if (!source?.quantity || !allocation.awardedQuantity) continue;
      const converted = awardPoLines
        .filter(
          (row) =>
            row.sourcingEventAwardLineId === allocation.id &&
            liveAwardPoIds.has(row.purchaseOrderId),
        )
        .reduce((sum, row) => sum + Number(row.quantity ?? 0), 0);
      const remaining = Math.max(
        0,
        Number(allocation.awardedQuantity) - converted,
      );
      const heldAmount =
        (Number(source.amount) * remaining) / Number(source.quantity);
      sourcedByLine.set(
        source.id,
        asMoney(Number(sourcedByLine.get(source.id) ?? 0) + heldAmount),
      );
    }

    const sourcingLines = lineIds.length
      ? await manager.find(SourcingEventLine, {
          where: { tenantId, purchaseRequisitionLineId: In(lineIds) },
        })
      : [];
    const eventIds = [...new Set(sourcingLines.map((s) => s.sourcingEventId))];
    const events = eventIds.length
      ? await manager.find(SourcingEvent, {
          where: { id: In(eventIds), tenantId },
        })
      : [];
    const eventById = new Map(events.map((e) => [e.id, e]));
    const quotations = eventIds.length
      ? await manager.find(SupplierQuotation, {
          where: { sourcingEventId: In(eventIds) },
        })
      : [];
    const quotationCountByEvent = new Map<string, number>();
    for (const q of quotations) {
      quotationCountByEvent.set(
        q.sourcingEventId,
        (quotationCountByEvent.get(q.sourcingEventId) ?? 0) + 1,
      );
    }
    const awards = eventIds.length
      ? await manager.find(SourcingEventAward, {
          where: { sourcingEventId: In(eventIds), tenantId },
        })
      : [];
    const awardByEvent = new Map(awards.map((a) => [a.sourcingEventId, a]));
    const invitations = eventIds.length
      ? await manager.find(SourcingEventSupplierInvitation, {
          where: { sourcingEventId: In(eventIds), tenantId },
        })
      : [];

    const poLines = lineIds.length
      ? await manager.find(PurchaseOrderLine, {
          where: { purchaseRequisitionLineId: In(lineIds) },
        })
      : [];
    const poIds = [...new Set(poLines.map((p) => p.purchaseOrderId))];
    const purchaseOrders = poIds.length
      ? await manager.find(PurchaseOrder, {
          where: { id: In(poIds), tenantId },
        })
      : [];
    const poById = new Map(purchaseOrders.map((p) => [p.id, p]));
    const orderedQtyByLine = new Map<string, number>();
    const activePoLineIds = new Set<string>();
    for (const poLine of poLines) {
      const po = poById.get(poLine.purchaseOrderId);
      if (!po || po.status === 'cancelled') continue;
      activePoLineIds.add(poLine.purchaseRequisitionLineId);
      if (poLine.quantity != null) {
        orderedQtyByLine.set(
          poLine.purchaseRequisitionLineId,
          (orderedQtyByLine.get(poLine.purchaseRequisitionLineId) ?? 0) +
            Number(poLine.quantity),
        );
      }
    }

    const EPS = 1e-9;
    const blockingReasons: string[] = [];
    const addBlocking = (code: string) => {
      if (!blockingReasons.includes(code)) blockingReasons.push(code);
    };

    const computedItems = lines.map((line) => {
      const item = line.itemMasterId
        ? itemById.get(line.itemMasterId)
        : undefined;
      const reqQty = line.quantity != null ? Number(line.quantity) : null;
      const qtyForAmount = (amount: string): number | null => {
        if (reqQty == null || !Number(line.amount)) return null;
        return (reqQty * Number(amount)) / Number(line.amount);
      };
      const sourcedAmount = sourcedByLine.get(line.id) ?? '0.00';
      const allocatedQty = qtyForAmount(sourcedAmount);
      const orderedQty = orderedQtyByLine.get(line.id) ?? 0;
      const alreadyCancelledQty = Number(line.cancelledQuantity ?? 0);
      const alreadyCancelledAmount = asMoney(line.cancelledAmount ?? '0');
      const cancellableQty =
        reqQty == null
          ? null
          : Math.max(0, reqQty - alreadyCancelledQty - orderedQty);
      const unallocatedQty =
        cancellableQty == null
          ? null
          : Math.max(0, cancellableQty - (allocatedQty ?? 0));

      const isSelected = scope === 'full' || selectionByLine.has(line.id);
      const requestedQtyInput = selectionByLine.get(line.id);
      const wholeLine = requestedQtyInput == null;
      let quantityToCancel: number | null = null;
      let cancelAmount = '0.00';
      let invalidQuantity = false;
      if (isSelected) {
        if (reqQty == null) {
          cancelAmount = subMoney(asMoney(line.amount), alreadyCancelledAmount);
          if (compareMoney(parseMoney(cancelAmount), '0.00') < 0) {
            cancelAmount = '0.00';
          }
        } else if (wholeLine) {
          quantityToCancel = cancellableQty ?? 0;
        } else {
          const parsed = Number(requestedQtyInput);
          if (!Number.isFinite(parsed) || parsed <= 0) {
            invalidQuantity = true;
            quantityToCancel = 0;
          } else {
            quantityToCancel = parsed;
            if (quantityToCancel > (cancellableQty ?? 0) + EPS) {
              addBlocking('QUANTITY_EXCEEDS_REMAINING');
            }
            if (quantityToCancel > (unallocatedQty ?? 0) + EPS) {
              addBlocking('QUANTITY_EXCEEDS_UNALLOCATED');
            }
          }
        }
        if (reqQty != null && quantityToCancel != null) {
          const clamped = Math.max(
            0,
            Math.min(quantityToCancel, cancellableQty ?? 0),
          );
          const fraction = reqQty > 0 ? (clamped / reqQty).toFixed(10) : '0';
          cancelAmount = multiplyMoneyByRate(line.amount, fraction);
          quantityToCancel = clamped;
        }
      }
      if (invalidQuantity) addBlocking('INVALID_QUANTITY');

      const reservation = reservationByLine.get(line.id);
      const releasable = reservation
        ? subMoney(
            asMoney(reservation.amount),
            asMoney(reservation.committedAmount),
          )
        : '0.00';
      let releaseAmount = '0.00';
      if (isSelected && reservation) {
        const denomQty = reqQty == null ? null : reqQty - alreadyCancelledQty;
        const fullRemaining =
          reqQty == null
            ? compareMoney(parseMoney(cancelAmount), '0.00') > 0
            : quantityToCancel != null &&
              quantityToCancel >= (cancellableQty ?? 0) - EPS &&
              (cancellableQty ?? 0) > 0;
        if (fullRemaining) {
          releaseAmount = releasable;
        } else if (
          denomQty != null &&
          denomQty > 0 &&
          quantityToCancel != null &&
          quantityToCancel > 0
        ) {
          releaseAmount = multiplyMoneyByRate(
            releasable,
            (quantityToCancel / denomQty).toFixed(10),
          );
          if (
            compareMoney(parseMoney(releaseAmount), parseMoney(releasable)) > 0
          ) {
            releaseAmount = releasable;
          }
        }
      }

      return {
        lineId: line.id,
        lineNumber: line.lineNumber,
        itemCode: item?.itemCode ?? null,
        itemName: item?.name ?? null,
        requestedQuantity: reqQty == null ? null : this.formatPrQty(reqQty),
        allocatedQuantity:
          allocatedQty == null ? null : this.formatPrQty(allocatedQty),
        orderedQuantity: this.formatPrQty(orderedQty),
        alreadyCancelledQuantity: this.formatPrQty(alreadyCancelledQty),
        alreadyCancelledAmount,
        cancellableQuantity:
          cancellableQty == null ? null : this.formatPrQty(cancellableQty),
        unallocatedQuantity:
          unallocatedQty == null ? null : this.formatPrQty(unallocatedQty),
        selected: isSelected,
        wholeLine,
        quantityToCancel:
          quantityToCancel == null ? null : this.formatPrQty(quantityToCancel),
        remainingQuantityAfter:
          reqQty == null
            ? null
            : this.formatPrQty(
                Math.max(
                  0,
                  reqQty - alreadyCancelledQty - (quantityToCancel ?? 0),
                ),
              ),
        amount: asMoney(line.amount),
        cancelAmount,
        reservedAmount: reservation ? asMoney(reservation.amount) : '0.00',
        releaseAmount,
        reservationId: reservation?.id ?? null,
        _cancellableQty: cancellableQty,
        _unallocatedQty: unallocatedQty,
        _reqQty: reqQty,
        _orderedQty: orderedQty,
        _alreadyCancelledQty: alreadyCancelledQty,
        _alreadyCancelledAmount: alreadyCancelledAmount,
      };
    });

    const selectedItems = computedItems.filter((i) => i.selected);
    const selectedLineIds = new Set(selectedItems.map((i) => i.lineId));
    // Related RFQ handling per selected line allocation.
    const rfqHandling = new Map<
      string,
      { handling: string; prLineIds: string[] }
    >();
    for (const sLine of sourcingLines) {
      if (!selectedLineIds.has(sLine.purchaseRequisitionLineId)) continue;
      const sourceEvent = eventById.get(sLine.sourcingEventId);
      if (!sourceEvent || sourceEvent.status === 'cancelled') continue;
      const item = computedItems.find(
        (i) => i.lineId === sLine.purchaseRequisitionLineId,
      );
      if (!item) continue;
      const qtyPartial =
        !item.wholeLine &&
        item._unallocatedQty != null &&
        item.quantityToCancel != null &&
        Number(item.quantityToCancel) <= item._unallocatedQty + EPS;
      if (qtyPartial) continue;
      const entry = rfqHandling.get(sLine.sourcingEventId) ?? {
        handling: 'reduce_scope',
        prLineIds: [],
      };
      if (!entry.prLineIds.includes(sLine.purchaseRequisitionLineId)) {
        entry.prLineIds.push(sLine.purchaseRequisitionLineId);
      }
      rfqHandling.set(sLine.sourcingEventId, entry);
    }
    const totalLinesByEvent = new Map<string, number>();
    for (const sLine of sourcingLines) {
      totalLinesByEvent.set(
        sLine.sourcingEventId,
        (totalLinesByEvent.get(sLine.sourcingEventId) ?? 0) + 1,
      );
    }
    for (const [eventId, entry] of rfqHandling) {
      const remaining =
        (totalLinesByEvent.get(eventId) ?? 0) - entry.prLineIds.length;
      entry.handling = remaining <= 0 ? 'cancel_rfq' : 'reduce_scope';
    }

    const requiredActions: Array<Record<string, unknown>> = [];
    for (const [eventId, entry] of rfqHandling) {
      const event = eventById.get(eventId);
      if (!event) continue;
      const award = awardByEvent.get(eventId);
      if (event.status === 'sent') {
        entry.handling = 'blocked';
        addBlocking('REQUIRE_CANCEL_RFQ_FIRST');
        requiredActions.push({
          type: 'cancel_rfq',
          sourcingEventId: event.id,
          documentNumber: event.documentNumber,
        });
      } else if ((quotationCountByEvent.get(eventId) ?? 0) > 0) {
        entry.handling = 'blocked';
        addBlocking('REQUIRE_CANCEL_RFQ_FIRST');
        requiredActions.push({
          type: 'cancel_rfq',
          sourcingEventId: event.id,
          documentNumber: event.documentNumber,
        });
      }
      if (award?.status === 'approved' && entry.handling !== 'none') {
        addBlocking('AWARD_APPROVED');
        requiredActions.push({
          type: 'handle_award',
          sourcingEventId: event.id,
          documentNumber: event.documentNumber,
          awardId: award.id,
          awardDocumentNumber: award.documentNumber,
        });
      }
    }

    const relatedPOs = purchaseOrders.map((po) => ({
      id: po.id,
      documentNumber: po.documentNumber,
      status: po.status,
      totalAmount: asMoney(po.totalAmount),
    }));
    const activePOs = purchaseOrders.filter((po) => po.status !== 'cancelled');
    if (scope === 'full' && activePOs.length > 0) {
      addBlocking('PURCHASE_ORDERS_EXIST');
      for (const po of activePOs) {
        requiredActions.push({
          type: 'handle_po',
          purchaseOrderId: po.id,
          documentNumber: po.documentNumber,
        });
      }
    }
    if (pr.status === 'cancelled') addBlocking('ALREADY_CANCELLED');
    if (pr.status === 'closed') addBlocking('PR_CLOSED');

    const warnings: string[] = [];
    if (pr.status === 'pending_approval' || pr.status === 'submitted') {
      warnings.push('PR_PENDING_APPROVAL');
    }
    if (rfqHandling.size > 0) warnings.push('HAS_RELATED_RFQS');
    if (
      [...rfqHandling.values()].some(
        (e) => e.handling === 'cancel_rfq' || e.handling === 'reduce_scope',
      )
    ) {
      warnings.push('DRAFT_RFQS_WILL_BE_UPDATED');
    }
    if (activePOs.length > 0 && scope === 'partial') {
      warnings.push('ACTIVE_POS_REMAIN');
    }

    const supplierTenantIds = [
      ...new Set(invitations.map((i) => i.supplierTenantId)),
    ];
    const supplierTenants = supplierTenantIds.length
      ? await manager.find(Tenant, { where: { id: In(supplierTenantIds) } })
      : [];
    const supplierNameByTenant = new Map(
      supplierTenants.map((t) => [t.id, t.name]),
    );
    const affectedSuppliers = supplierTenantIds.map((tenantId) => ({
      supplierTenantId: tenantId,
      supplierName: supplierNameByTenant.get(tenantId) ?? null,
      invitationCount: invitations.filter(
        (i) => i.supplierTenantId === tenantId,
      ).length,
    }));

    const quantityToCancelAmount = selectedItems.reduce(
      (acc, i) => addMoney(acc, i.cancelAmount),
      '0.00',
    );
    const budgetToReleaseAmount = selectedItems.reduce(
      (acc, i) => addMoney(acc, i.releaseAmount),
      '0.00',
    );
    const currentReservedAmount = reservations.reduce(
      (acc, r) => addMoney(acc, asMoney(r.amount)),
      '0.00',
    );
    const releasableAmount = reservations.reduce(
      (acc, r) =>
        addMoney(acc, subMoney(asMoney(r.amount), asMoney(r.committedAmount))),
      '0.00',
    );

    let approvalRequirement: {
      required: boolean;
      workflowId: string | null;
      workflowName: string | null;
    } = { required: false, workflowId: null, workflowName: null };
    if (options?.user) {
      try {
        const workflow = await this.approvalWorkflows.match(
          {
            documentType: 'cancellation',
            amount: quantityToCancelAmount,
            orgUnitId: pr.orgUnitId ?? undefined,
          },
          options.user,
        );
        if (workflow) {
          approvalRequirement = {
            required: true,
            workflowId: workflow.id,
            workflowName: workflow.name,
          };
        }
      } catch {
        approvalRequirement = {
          required: false,
          workflowId: null,
          workflowName: null,
        };
      }
    }

    /* eslint-disable @typescript-eslint/no-unused-vars */
    const publicItems = computedItems.map(
      ({
        _cancellableQty,
        _unallocatedQty,
        _reqQty,
        _orderedQty,
        _alreadyCancelledQty,
        _alreadyCancelledAmount,
        ...rest
      }) => rest,
    );
    /* eslint-enable @typescript-eslint/no-unused-vars */

    return {
      purchaseRequisitionId: pr.id,
      documentNumber: pr.documentNumber,
      title: pr.title,
      status: pr.status,
      eligible: blockingReasons.length === 0,
      blockingReasons,
      warnings,
      requiredActions,
      scope,
      items: publicItems,
      quantityToCancelAmount,
      relatedRfqs: events.map((event) => {
        const handling = rfqHandling.get(event.id);
        return {
          id: event.id,
          documentNumber: event.documentNumber,
          status: event.status,
          handling: handling?.handling ?? 'none',
          prLineIds: handling?.prLineIds ?? [],
        };
      }),
      relatedAwards: awards.map((a) => ({
        id: a.id,
        documentNumber: a.documentNumber,
        status: a.status,
        sourcingEventId: a.sourcingEventId,
        totalAwardedAmount: asMoney(a.totalAwardedAmount),
      })),
      relatedPOs,
      affectedSuppliers,
      budget: {
        currency: pr.baseCurrency ?? pr.currency,
        currentReservedAmount,
        releasableAmount,
        budgetToReleaseAmount,
        remainingReservedAmount: subMoney(
          releasableAmount,
          budgetToReleaseAmount,
        ),
      },
      currency: pr.currency,
      approvalRequirement,
      counts: {
        items: lines.length,
        selectedItems: selectedItems.length,
        relatedRfqs: events.length,
        relatedPOs: relatedPOs.length,
        activePOs: activePOs.length,
        affectedSuppliers: affectedSuppliers.length,
      },
      _selectedItems: selectedItems,
    };
  }

  /** GET /purchase-requisitions/:id/cancellation-impact — read-only preview. */
  async getCancellationImpact(id: string, user: RequestUser) {
    const tenantId = this.requireTenant(user);
    const loaded = await this.prs.findOne({ where: { id, tenantId } });
    if (!loaded) throw new NotFoundException('Purchase requisition not found');
    let pr = await this.syncApprovalIfNeeded(loaded, user);
    pr = await this.syncCancellationIfNeeded(pr, user);
    const impact = await this.buildPrCancellationImpact(
      pr,
      this.dataSource.manager,
      {
        user,
      },
    );
    const publicImpact: Record<string, unknown> = { ...impact };
    delete publicImpact['_selectedItems'];
    return {
      ...publicImpact,
      cancellationApprovalStatus: pr.cancellationApprovalStatus,
      cancellationPending: pr.cancellationApprovalStatus === 'pending',
      alreadyCancelled: pr.status === 'cancelled',
    };
  }

  /**
   * POST /purchase-requisitions/:id/cancel — enterprise PR
   * cancellation with full/partial scope. Goes through the
   * `cancellation` approval workflow when one matches; otherwise
   * executes immediately. Idempotent on retry.
   */
  async cancel(
    id: string,
    dto: CancelPurchaseRequisitionDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireTenant(user);
    const reasonCode = dto.reasonCode?.trim();
    if (!reasonCode) {
      throw new BadRequestException('Cancellation reason code is required');
    }
    const scope: PrCancellationScope = dto.scope ?? 'full';
    if (scope === 'partial' && !dto.items?.length) {
      throw new BadRequestException(
        'Partial cancellation requires at least one selected item',
      );
    }
    const remark = dto.remark?.trim() || null;
    const supplierMessage = dto.supplierMessage?.trim() || null;

    const loaded = await this.prs.findOne({ where: { id, tenantId } });
    if (!loaded) throw new NotFoundException('Purchase requisition not found');
    let pr = await this.syncApprovalIfNeeded(loaded, user);
    pr = await this.syncCancellationIfNeeded(pr, user);

    if (pr.status === 'cancelled') {
      return {
        purchaseRequisitionId: id,
        status: pr.status,
        cancellationStatus: 'cancelled' as const,
        scope: pr.cancellationScope,
        cancellationRequestId: pr.cancellationRequestId,
        cancelledAt: pr.cancelledAt,
        reasonCode: pr.cancellationReasonCode,
        alreadyCancelled: true,
        alreadyPending: false,
      };
    }
    if (pr.cancellationApprovalStatus === 'pending') {
      return {
        purchaseRequisitionId: id,
        status: pr.status,
        cancellationStatus: 'pending_approval' as const,
        scope: pr.cancellationScope,
        cancellationRequestId: pr.cancellationRequestId,
        approvalInstanceId: pr.cancellationApprovalInstanceId,
        cancelledAt: null,
        reasonCode: pr.cancellationReasonCode,
        alreadyCancelled: false,
        alreadyPending: true,
      };
    }

    const impact = await this.buildPrCancellationImpact(
      pr,
      this.dataSource.manager,
      {
        user,
        scope,
        items: dto.items,
      },
    );
    if (!impact.eligible) {
      throw new BadRequestException(
        `Cannot cancel PR: ${impact.blockingReasons.join(', ')}`,
      );
    }

    if (impact.approvalRequirement.required) {
      const selections: PrCancellationSelection[] = impact._selectedItems.map(
        (i) => ({
          lineId: i.lineId,
          quantity: i.quantityToCancel,
        }),
      );
      const idempotencyKey = dto.idempotencyKey
        ? `pr-cancel:${id}:${dto.idempotencyKey}`
        : `pr-cancel:${id}:${user.sub}:${Date.now()}`;
      let instance;
      try {
        instance = await this.approvalInstances.create(
          {
            documentType: 'cancellation',
            documentId: id,
            amount: impact.quantityToCancelAmount,
            idempotencyKey,
            ...(pr.orgUnitId ? { orgUnitId: pr.orgUnitId } : {}),
          },
          user,
        );
      } catch (err) {
        if (err instanceof ConflictException) {
          const fresh = await this.prs.findOne({ where: { id, tenantId } });
          if (fresh?.cancellationApprovalStatus === 'pending') {
            return {
              purchaseRequisitionId: id,
              status: fresh.status,
              cancellationStatus: 'pending_approval' as const,
              scope: fresh.cancellationScope,
              cancellationRequestId: fresh.cancellationRequestId,
              approvalInstanceId: fresh.cancellationApprovalInstanceId,
              cancelledAt: null,
              reasonCode: fresh.cancellationReasonCode,
              alreadyCancelled: false,
              alreadyPending: true,
            };
          }
        }
        throw err;
      }
      const requestedAt = new Date();
      pr.cancellationApprovalStatus = 'pending';
      pr.cancellationApprovalInstanceId = instance.id;
      pr.cancellationRequestId = instance.id;
      pr.cancellationRequestedByUserId = user.sub;
      pr.cancellationRequestedAt = requestedAt;
      pr.cancellationReasonCode = reasonCode;
      pr.cancellationRemark = remark;
      pr.cancellationSupplierMessage = supplierMessage;
      pr.cancellationScope = scope;
      pr.cancellationSelections = selections;
      await this.prs.save(pr);
      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'purchase_requisition.cancellation_requested',
        resourceType: 'purchase_requisition',
        resourceId: id,
        metadata: {
          reasonCode,
          remark,
          hasSupplierMessage: supplierMessage != null,
          approvalInstanceId: instance.id,
          workflowName: impact.approvalRequirement.workflowName,
          scope,
          selections,
          budgetToReleaseAmount: impact.budget.budgetToReleaseAmount,
        },
      });
      return {
        purchaseRequisitionId: id,
        status: pr.status,
        cancellationStatus: 'pending_approval' as const,
        scope,
        cancellationRequestId: instance.id,
        approvalInstanceId: instance.id,
        cancelledAt: null,
        reasonCode,
        alreadyCancelled: false,
        alreadyPending: false,
      };
    }

    return this.executePrCancellation(id, {
      tenantId,
      auditActorUserId: user.sub,
      cancelledByUserId: user.sub,
      reasonCode,
      remark,
      supplierMessage,
      scope,
      selections: (dto.items ?? []).map((i) => ({
        lineId: i.lineId,
        quantity: i.quantity ?? null,
      })),
      cancellationRequestId: randomUUID(),
      requestedByUserId: user.sub,
      requestedAt: new Date(),
    });
  }

  /**
   * Executes a PR cancellation in one transaction: line counters,
   * proportional budget release through the immutable ledger, draft
   * RFQ scope updates (cancelling RFQs left without lines), approval
   * instance termination, internal notifications, one outbox event
   * and the audit trail commit or roll back together.
   */
  private async executePrCancellation(
    prId: string,
    opts: PrCancellationExecuteOptions,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const prRepo = manager.getRepository(PurchaseRequisition);
      const pr = await prRepo.findOne({
        where: { id: prId, tenantId: opts.tenantId },
        ...this.writeLockOption(),
      });
      if (!pr) throw new NotFoundException('Purchase requisition not found');
      if (pr.status === 'cancelled') {
        return {
          purchaseRequisitionId: prId,
          status: pr.status,
          cancellationStatus: 'cancelled' as const,
          scope: pr.cancellationScope,
          cancellationRequestId: pr.cancellationRequestId,
          cancelledAt: pr.cancelledAt,
          reasonCode: pr.cancellationReasonCode,
          alreadyCancelled: true,
          alreadyPending: false,
        };
      }

      const impact = await this.buildPrCancellationImpact(pr, manager, {
        scope: opts.scope,
        items: opts.selections,
      });
      if (!impact.eligible) {
        throw new BadRequestException(
          `Cannot cancel PR: ${impact.blockingReasons.join(', ')}`,
        );
      }

      // Terminate a still-running PR approval instance.
      let terminatedApprovalInstanceId: string | null = null;
      if (pr.approvalStatus === 'pending' && pr.approvalInstanceId) {
        const instanceRepo = manager.getRepository(ApprovalInstance);
        const instance = await instanceRepo.findOne({
          where: { id: pr.approvalInstanceId, tenantId: opts.tenantId },
        });
        if (instance && instance.status === 'in_progress') {
          const taskRepo = manager.getRepository(ApprovalInstanceTask);
          const tasks = await taskRepo.find({
            where: { instanceId: instance.id },
          });
          for (const task of tasks) {
            if (task.status === 'pending' || task.status === 'waiting') {
              task.status = 'skipped';
            }
          }
          await taskRepo.save(tasks);
          instance.status = 'cancelled';
          instance.completedAt = new Date();
          await instanceRepo.save(instance);
          const eventRepo = manager.getRepository(ApprovalInstanceEvent);
          const existingEvent = await eventRepo.findOne({
            where: {
              tenantId: opts.tenantId,
              idempotencyKey: `pr-cancel-terminate:${instance.id}`,
            },
          });
          if (!existingEvent) {
            await eventRepo.save(
              eventRepo.create({
                tenantId: opts.tenantId,
                instanceId: instance.id,
                taskId: null,
                actionType: 'recall',
                actorUserId: opts.auditActorUserId,
                comment: 'Purchase requisition cancelled',
                idempotencyKey: `pr-cancel-terminate:${instance.id}`,
                metadata: { purchaseRequisitionId: pr.id },
              }),
            );
          }
          terminatedApprovalInstanceId = instance.id;
          pr.approvalStatus = 'rejected';
        }
      }

      const previousStatus = pr.status;
      const cancelledAt = new Date();

      // Per-line counters + proportional budget release.
      const lineRepo = manager.getRepository(PurchaseRequisitionLine);
      const resRepo = manager.getRepository(PrBudgetReservation);
      const deltas: Array<{ budgetAccountId: string; delta: string }> = [];
      let budgetReleasedAmount = '0.00';
      for (const item of impact._selectedItems) {
        const line = await lineRepo.findOne({
          where: { id: item.lineId, tenantId: opts.tenantId },
        });
        if (!line) continue;
        if (item.quantityToCancel != null) {
          line.cancelledQuantity = this.formatPrQty(
            Number(line.cancelledQuantity ?? 0) + Number(item.quantityToCancel),
          );
        }
        line.cancelledAmount = addMoney(
          asMoney(line.cancelledAmount ?? '0'),
          item.cancelAmount,
        );
        await lineRepo.save(line);

        if (
          item.reservationId &&
          compareMoney(parseMoney(item.releaseAmount), '0.00') > 0
        ) {
          const reservation = await resRepo.findOne({
            where: { id: item.reservationId },
          });
          if (reservation && reservation.status === 'active') {
            deltas.push({
              budgetAccountId: reservation.budgetAccountId,
              delta: subMoney('0.00', item.releaseAmount),
            });
            budgetReleasedAmount = addMoney(
              budgetReleasedAmount,
              item.releaseAmount,
            );
            const remaining = subMoney(
              asMoney(reservation.amount),
              item.releaseAmount,
            );
            if (
              compareMoney(
                parseMoney(remaining),
                parseMoney(reservation.committedAmount),
              ) <= 0
            ) {
              reservation.status = 'released';
              reservation.releaseReason = 'cancel';
              reservation.releasedAt = cancelledAt;
            } else {
              reservation.amount = remaining;
            }
            await resRepo.save(reservation);
          }
        }
      }
      if (deltas.length > 0) {
        await this.applyReserveDeltas(
          manager,
          opts.tenantId,
          deltas,
          { sub: opts.auditActorUserId } as RequestUser,
          `pr:${pr.id}:cancel:${opts.cancellationRequestId}`,
          pr.id,
        );
      }

      // Draft RFQ scope updates: drop fully-cancelled lines; cancel
      // RFQs that are left without any line.
      const cancelledRfqIds: string[] = [];
      const eventLineRepo = manager.getRepository(SourcingEventLine);
      for (const rfq of impact.relatedRfqs) {
        if (rfq.handling !== 'cancel_rfq' && rfq.handling !== 'reduce_scope') {
          continue;
        }
        await eventLineRepo.delete({
          sourcingEventId: rfq.id,
          purchaseRequisitionLineId: In(rfq.prLineIds),
        });
        if (rfq.handling === 'cancel_rfq') {
          const eventRepo = manager.getRepository(SourcingEvent);
          const rfqEvent = await eventRepo.findOne({
            where: { id: rfq.id, tenantId: opts.tenantId },
          });
          if (rfqEvent && rfqEvent.status !== 'cancelled') {
            const rfqPreviousStatus = rfqEvent.status;
            rfqEvent.status = 'cancelled';
            rfqEvent.previousStatus = rfqPreviousStatus;
            rfqEvent.cancelledByUserId = opts.cancelledByUserId;
            rfqEvent.cancelledAt = cancelledAt;
            rfqEvent.cancellationReasonCode = 'pr_cancelled';
            rfqEvent.cancellationRequestId = opts.cancellationRequestId;
            await eventRepo.save(rfqEvent);
            cancelledRfqIds.push(rfq.id);
            const auditRepo = manager.getRepository(AuditEvent);
            await auditRepo.save(
              auditRepo.create({
                tenantId: opts.tenantId,
                actorUserId: opts.auditActorUserId,
                action: 'sourcing_event.cancelled',
                resourceType: 'sourcing_event',
                resourceId: rfq.id,
                metadata: {
                  via: 'pr_cancellation',
                  purchaseRequisitionId: pr.id,
                  purchaseRequisitionDocumentNumber: pr.documentNumber,
                  previousStatus: rfqPreviousStatus,
                },
              }),
            );
          }
        }
      }

      // Header status: cancelled only when no live demand remains.
      const allLinesCancelled = impact.items.every((item) => {
        const req = item.requestedQuantity
          ? Number(item.requestedQuantity)
          : null;
        if (req == null) {
          const cancelledTotal = addMoney(
            item.alreadyCancelledAmount ?? '0.00',
            item.cancelAmount,
          );
          return (
            compareMoney(parseMoney(cancelledTotal), parseMoney(item.amount)) >=
            0
          );
        }
        const remaining =
          req -
          Number(item.alreadyCancelledQuantity ?? 0) -
          Number(item.quantityToCancel ?? 0) -
          Number(item.orderedQuantity ?? 0);
        return remaining <= 1e-9;
      });
      pr.status =
        opts.scope === 'full' || allLinesCancelled
          ? 'cancelled'
          : previousStatus;
      pr.previousStatus = previousStatus;
      pr.cancelledByUserId = opts.cancelledByUserId;
      pr.cancelledAt = cancelledAt;
      pr.cancellationReasonCode = opts.reasonCode;
      pr.cancellationRemark = opts.remark?.trim() || null;
      pr.cancellationSupplierMessage = opts.supplierMessage?.trim() || null;
      pr.cancellationScope = opts.scope;
      pr.cancellationRequestId = opts.cancellationRequestId;
      pr.cancellationSelections = opts.selections;
      if (opts.requestedByUserId) {
        pr.cancellationRequestedByUserId = opts.requestedByUserId;
      }
      if (opts.requestedAt) {
        pr.cancellationRequestedAt = opts.requestedAt;
      }
      if (opts.approvalInstanceId) {
        pr.cancellationApprovalInstanceId = opts.approvalInstanceId;
        pr.cancellationApprovalStatus = 'approved';
        pr.cancellationApprovedByUserId = opts.approvedByUserId ?? null;
        pr.cancellationApprovedAt = opts.approvedAt ?? cancelledAt;
      }
      await prRepo.save(pr);

      // Internal notifications.
      const recipients = new Set<string>();
      const addRecipient = (id: string | null | undefined) => {
        if (id) recipients.add(id);
      };
      addRecipient(pr.requestedByUserId);
      addRecipient(pr.createdByUserId);
      addRecipient(opts.requestedByUserId ?? pr.cancellationRequestedByUserId);
      addRecipient(opts.approvedByUserId);
      addRecipient(opts.cancelledByUserId);
      const effectiveItems = impact._selectedItems.filter(
        (i) =>
          i.selected &&
          (Number(i.quantityToCancel ?? 0) > 0 ||
            compareMoney(parseMoney(i.cancelAmount), '0.00') > 0),
      );
      const cancelledSummary = effectiveItems
        .map(
          (i) =>
            `${pr.documentNumber} line ${i.lineNumber ?? '?'}: ${
              i.quantityToCancel ?? 'full'
            } cancelled (${i.cancelAmount} ${pr.currency})`,
        )
        .join('; ');
      const notificationRepo = manager.getRepository(InAppNotification);
      for (const uid of recipients) {
        await notificationRepo.save(
          notificationRepo.create({
            tenantId: opts.tenantId,
            recipientUserId: uid,
            eventType: 'purchase_requisition.cancelled',
            title: `${pr.documentNumber} ${opts.scope === 'full' ? 'cancelled' : 'partially cancelled'}`,
            body:
              `${pr.documentNumber} (${pr.title ?? ''}) was ` +
              `${opts.scope === 'full' ? 'cancelled' : 'partially cancelled'}. Reason: ${opts.reasonCode}. ` +
              (cancelledSummary ? `Cancelled: ${cancelledSummary}. ` : '') +
              `Budget released: ${budgetReleasedAmount} ${impact.budget.currency}.` +
              (cancelledRfqIds.length
                ? ` Related RFQs cancelled: ${cancelledRfqIds.length}.`
                : '') +
              (opts.remark?.trim() ? ` Remark: ${opts.remark.trim()}` : ''),
            payload: {
              purchaseRequisitionId: pr.id,
              documentNumber: pr.documentNumber,
              scope: opts.scope,
              cancellationRequestId: opts.cancellationRequestId,
              budgetReleasedAmount,
              relatedRfqIds: cancelledRfqIds,
            },
            sourceOutboxId: null,
            readAt: null,
          }),
        );
      }

      const outboxRepo = manager.getRepository(OutboxMessage);
      const outboxKey = `pr-cancelled:${pr.id}:${opts.cancellationRequestId}`;
      const existingOutbox = await outboxRepo.findOne({
        where: { idempotencyKey: outboxKey },
      });
      if (!existingOutbox) {
        await outboxRepo.save(
          outboxRepo.create({
            idempotencyKey: outboxKey,
            eventType: 'purchase_requisition.cancelled',
            payload: {
              purchaseRequisitionId: pr.id,
              documentNumber: pr.documentNumber,
              tenantId: opts.tenantId,
              scope: opts.scope,
              cancelledByUserId: opts.cancelledByUserId,
              cancelledAt: cancelledAt.toISOString(),
              budgetReleasedAmount,
              relatedRfqIds: cancelledRfqIds,
            },
            status: 'pending',
            attempts: 0,
          }),
        );
      }

      const auditRepo = manager.getRepository(AuditEvent);
      await auditRepo.save(
        auditRepo.create({
          tenantId: opts.tenantId,
          actorUserId: opts.auditActorUserId,
          action: 'purchase_requisition.cancelled',
          resourceType: 'purchase_requisition',
          resourceId: pr.id,
          metadata: {
            previousStatus,
            newStatus: pr.status,
            scope: opts.scope,
            reasonCode: opts.reasonCode,
            remark: opts.remark?.trim() || null,
            supplierMessage: opts.supplierMessage?.trim() || null,
            cancelledByUserId: opts.cancelledByUserId,
            approvedByUserId: opts.approvedByUserId ?? null,
            cancellationRequestId: opts.cancellationRequestId,
            terminatedApprovalInstanceId,
            cancelledItems: effectiveItems.map((i) => ({
              lineId: i.lineId,
              lineNumber: i.lineNumber,
              itemCode: i.itemCode,
              quantity: i.quantityToCancel,
              amount: i.cancelAmount,
              releaseAmount: i.releaseAmount,
            })),
            budgetReleasedAmount,
            budgetReversalReferences: [
              `pr:${pr.id}:cancel:${opts.cancellationRequestId}`,
            ],
            relatedRfqs: impact.relatedRfqs.map((r) => ({
              id: r.id,
              documentNumber: r.documentNumber,
              handling: r.handling,
            })),
            relatedPos: impact.relatedPOs.map((p) => ({
              id: p.id,
              documentNumber: p.documentNumber,
              status: p.status,
            })),
          },
        }),
      );

      return {
        purchaseRequisitionId: pr.id,
        status: pr.status,
        cancellationStatus: 'cancelled' as const,
        scope: opts.scope,
        cancellationRequestId: opts.cancellationRequestId,
        cancelledAt,
        reasonCode: opts.reasonCode,
        cancelledItems: effectiveItems.map((i) => ({
          lineId: i.lineId,
          quantity: i.quantityToCancel,
          amount: i.cancelAmount,
        })),
        budgetReleasedAmount,
        cancelledRfqIds,
        notifiedInternalUsers: recipients.size,
        alreadyCancelled: false,
        alreadyPending: false,
      };
    });
  }

  /**
   * Lazy cancellation-approval sync (mirrors syncApprovalIfNeeded):
   * approved → execute; rejected/returned/recalled → release the
   * lock and restore operability.
   */
  private async syncCancellationIfNeeded(
    pr: PurchaseRequisition,
    user: RequestUser,
  ): Promise<PurchaseRequisition> {
    if (
      pr.cancellationApprovalStatus !== 'pending' ||
      !pr.cancellationApprovalInstanceId
    ) {
      return pr;
    }
    const instance = await this.approvalInstanceRows.findOne({
      where: {
        id: pr.cancellationApprovalInstanceId,
        tenantId: pr.tenantId,
      },
    });
    if (!instance || instance.status === 'in_progress') return pr;

    if (instance.status === 'approved') {
      const lastApprove = await this.approvalInstanceEvents.findOne({
        where: {
          tenantId: pr.tenantId,
          instanceId: instance.id,
          actionType: 'approve',
        },
        order: { createdAt: 'DESC' },
      });
      try {
        await this.executePrCancellation(pr.id, {
          tenantId: pr.tenantId,
          auditActorUserId: user.sub,
          cancelledByUserId:
            lastApprove?.actorUserId ??
            pr.cancellationRequestedByUserId ??
            user.sub,
          approvedByUserId: lastApprove?.actorUserId ?? null,
          approvedAt: instance.completedAt ?? new Date(),
          approvalInstanceId: instance.id,
          reasonCode: pr.cancellationReasonCode ?? 'other',
          remark: pr.cancellationRemark,
          supplierMessage: pr.cancellationSupplierMessage,
          scope: pr.cancellationScope ?? 'full',
          selections: pr.cancellationSelections ?? [],
          cancellationRequestId: pr.cancellationRequestId ?? instance.id,
        });
      } catch (err) {
        await this.audit.log({
          tenantId: pr.tenantId,
          actorUserId: user.sub,
          action: 'purchase_requisition.cancellation_execution_failed',
          resourceType: 'purchase_requisition',
          resourceId: pr.id,
          metadata: {
            approvalInstanceId: instance.id,
            error: err instanceof Error ? err.message : 'Execution failed',
          },
        });
        return pr;
      }
      const fresh = await this.prs.findOne({
        where: { id: pr.id, tenantId: pr.tenantId },
      });
      return fresh ?? pr;
    }

    const terminalStatus =
      instance.status === 'rejected' ? 'rejected' : 'withdrawn';
    await this.dataSource.transaction(async (manager) => {
      const prRepo = manager.getRepository(PurchaseRequisition);
      const locked = await prRepo.findOne({
        where: { id: pr.id, tenantId: pr.tenantId },
        ...this.writeLockOption(),
      });
      if (!locked || locked.cancellationApprovalStatus !== 'pending') {
        return;
      }
      locked.cancellationApprovalStatus = terminalStatus;
      await prRepo.save(locked);
      const auditRepo = manager.getRepository(AuditEvent);
      await auditRepo.save(
        auditRepo.create({
          tenantId: pr.tenantId,
          actorUserId: user.sub,
          action:
            terminalStatus === 'rejected'
              ? 'purchase_requisition.cancellation_rejected'
              : 'purchase_requisition.cancellation_withdrawn',
          resourceType: 'purchase_requisition',
          resourceId: pr.id,
          metadata: {
            approvalInstanceId: instance.id,
            instanceStatus: instance.status,
            requestedByUserId: pr.cancellationRequestedByUserId,
          },
        }),
      );
      if (terminalStatus === 'rejected' && pr.cancellationRequestedByUserId) {
        const notificationRepo = manager.getRepository(InAppNotification);
        await notificationRepo.save(
          notificationRepo.create({
            tenantId: pr.tenantId,
            recipientUserId: pr.cancellationRequestedByUserId,
            eventType: 'purchase_requisition.cancellation_rejected',
            title: `${pr.documentNumber} cancellation rejected`,
            body: `The cancellation request for ${pr.documentNumber} was rejected. The purchase requisition remains active and fully operable.`,
            payload: {
              purchaseRequisitionId: pr.id,
              documentNumber: pr.documentNumber,
              approvalInstanceId: instance.id,
            },
            sourceOutboxId: null,
            readAt: null,
          }),
        );
      }
    });
    const fresh = await this.prs.findOne({
      where: { id: pr.id, tenantId: pr.tenantId },
    });
    return fresh ?? pr;
  }

  /** GET /purchase-requisitions/:id/cancellation-history — stored cancellation trail. */
  async getCancellationHistory(id: string, user: RequestUser) {
    const tenantId =
      user.role === 'platform_admin' && !user.tenantId
        ? null
        : this.requireTenant(user);
    const loaded = tenantId
      ? await this.prs.findOne({ where: { id, tenantId } })
      : await this.prs.findOne({ where: { id } });
    if (!loaded) throw new NotFoundException('Purchase requisition not found');
    let pr = await this.syncApprovalIfNeeded(loaded, user);
    pr = await this.syncCancellationIfNeeded(pr, user);
    const actions = [
      'purchase_requisition.cancelled',
      'purchase_requisition.cancellation_requested',
      'purchase_requisition.cancellation_rejected',
      'purchase_requisition.cancellation_withdrawn',
      'purchase_requisition.cancellation_execution_failed',
    ];
    const history = await this.audit.documentHistory(
      user,
      'purchase_requisition',
      id,
    );
    return {
      purchaseRequisitionId: id,
      cancellation: {
        status: pr.status,
        previousStatus: pr.previousStatus,
        scope: pr.cancellationScope,
        reasonCode: pr.cancellationReasonCode,
        remark: pr.cancellationRemark,
        supplierMessage: pr.cancellationSupplierMessage,
        requestedByUserId: pr.cancellationRequestedByUserId,
        requestedAt: pr.cancellationRequestedAt,
        approvedByUserId: pr.cancellationApprovedByUserId,
        approvedAt: pr.cancellationApprovedAt,
        cancelledByUserId: pr.cancelledByUserId,
        cancelledAt: pr.cancelledAt,
        approvalStatus: pr.cancellationApprovalStatus,
        approvalInstanceId: pr.cancellationApprovalInstanceId,
        requestId: pr.cancellationRequestId,
        selections: pr.cancellationSelections,
      },
      history: history
        .filter((row) => actions.includes(row.action))
        .map((row) => ({
          id: row.id,
          action: row.action,
          actorUserId: row.actorUserId,
          metadata: row.metadata,
          createdAt: row.createdAt,
        })),
    };
  }

  /**
   * Per-line quantity/amount tracking for the PR Detail workspace.
   * Allocated = live sourcing allocations (draft/sent events; awarded
   * events stay 'sent', so ordered quantity is a subset and is never
   * double-counted). Ordered = non-cancelled PO lines. Received =
   * accepted quantity on posted goods receipts.
   */
  private async computePrLineTracking(
    pr: PurchaseRequisition,
    rawLines: Array<
      PurchaseRequisitionLine & {
        deliveryAllocations?: Array<Record<string, unknown>> | null;
      }
    >,
  ) {
    const manager = this.dataSource.manager;
    const tenantId = pr.tenantId;
    const lineIds = rawLines.map((l) => l.id);

    const itemIds = [
      ...new Set(
        rawLines
          .map((l) => l.itemMasterId)
          .filter((v): v is string => Boolean(v)),
      ),
    ];
    const itemMasters = itemIds.length
      ? await manager.find(ItemMaster, { where: { id: In(itemIds), tenantId } })
      : [];
    const itemById = new Map(itemMasters.map((i) => [i.id, i]));

    const sourcedByLine = new Map<string, string>();
    if (lineIds.length) {
      const sourcedRows = await manager
        .createQueryBuilder(SourcingEventLine, 'sel')
        .innerJoin(SourcingEvent, 'se', 'se.id = sel.sourcing_event_id')
        .select('sel.purchase_requisition_line_id', 'purchaseRequisitionLineId')
        .addSelect('SUM(sel.amount)', 'total')
        .where('sel.tenant_id = :tenantId', { tenantId })
        .andWhere('se.status IN (:...statuses)', {
          statuses: ['draft', 'sent'],
        })
        .andWhere('sel.purchase_requisition_line_id IN (:...lineIds)', {
          lineIds,
        })
        .groupBy('sel.purchase_requisition_line_id')
        .getRawMany<{
          purchaseRequisitionLineId: string;
          total: string | null;
        }>();
      for (const row of sourcedRows) {
        sourcedByLine.set(
          row.purchaseRequisitionLineId,
          asMoney(parseMoney(row.total ?? '0')),
        );
      }
    }

    const eventLines = lineIds.length
      ? await manager.find(SourcingEventLine, {
          where: { tenantId, purchaseRequisitionLineId: In(lineIds) },
        })
      : [];
    const approvedAwards = eventLines.length
      ? await manager.find(SourcingEventAward, {
          where: {
            tenantId,
            status: 'approved',
            sourcingEventId: In(eventLines.map((row) => row.sourcingEventId)),
          },
        })
      : [];
    const awardLines = approvedAwards.length
      ? await manager.find(SourcingEventAwardLine, {
          where: { tenantId, awardId: In(approvedAwards.map((row) => row.id)) },
        })
      : [];
    const awardPoLines = awardLines.length
      ? await manager.find(PurchaseOrderLine, {
          where: {
            tenantId,
            sourcingEventAwardLineId: In(awardLines.map((row) => row.id)),
          },
        })
      : [];
    const awardPoIds = [
      ...new Set(awardPoLines.map((row) => row.purchaseOrderId)),
    ];
    const awardPos = awardPoIds.length
      ? await manager.find(PurchaseOrder, {
          where: { tenantId, id: In(awardPoIds) },
        })
      : [];
    const liveAwardPoIds = new Set(
      awardPos.filter((row) => row.status !== 'cancelled').map((row) => row.id),
    );
    const sourceLineById = new Map(rawLines.map((line) => [line.id, line]));
    for (const allocation of awardLines) {
      const source = sourceLineById.get(allocation.purchaseRequisitionLineId);
      if (!source?.quantity || !allocation.awardedQuantity) continue;
      const converted = awardPoLines
        .filter(
          (row) =>
            row.sourcingEventAwardLineId === allocation.id &&
            liveAwardPoIds.has(row.purchaseOrderId),
        )
        .reduce((sum, row) => sum + Number(row.quantity ?? 0), 0);
      const remaining = Math.max(
        0,
        Number(allocation.awardedQuantity) - converted,
      );
      const heldAmount =
        (Number(source.amount) * remaining) / Number(source.quantity);
      sourcedByLine.set(
        source.id,
        asMoney(Number(sourcedByLine.get(source.id) ?? 0) + heldAmount),
      );
    }

    const poLines = lineIds.length
      ? await manager.find(PurchaseOrderLine, {
          where: { tenantId, purchaseRequisitionLineId: In(lineIds) },
        })
      : [];
    const poIds = [...new Set(poLines.map((p) => p.purchaseOrderId))];
    const purchaseOrders = poIds.length
      ? await manager.find(PurchaseOrder, {
          where: { id: In(poIds), tenantId },
        })
      : [];
    const poById = new Map(purchaseOrders.map((p) => [p.id, p]));

    const activePoLineIds = poLines
      .filter((p) => poById.get(p.purchaseOrderId)?.status !== 'cancelled')
      .map((p) => p.id);
    const grnLines = activePoLineIds.length
      ? await manager.find(GoodsReceiptLine, {
          where: { tenantId, purchaseOrderLineId: In(activePoLineIds) },
        })
      : [];
    const grnIds = [...new Set(grnLines.map((g) => g.goodsReceiptId))];
    const goodsReceipts = grnIds.length
      ? await manager.find(GoodsReceipt, {
          where: { id: In(grnIds), tenantId },
        })
      : [];
    const postedGrnIds = new Set(
      goodsReceipts.filter((g) => g.status === 'posted').map((g) => g.id),
    );
    const poLineById = new Map(poLines.map((p) => [p.id, p]));
    const receivedQtyByPrLine = new Map<string, number>();
    for (const grnLine of grnLines) {
      if (!postedGrnIds.has(grnLine.goodsReceiptId)) continue;
      const poLine = poLineById.get(grnLine.purchaseOrderLineId);
      if (!poLine) continue;
      receivedQtyByPrLine.set(
        poLine.purchaseRequisitionLineId,
        (receivedQtyByPrLine.get(poLine.purchaseRequisitionLineId) ?? 0) +
          Number(grnLine.quantityAccepted ?? 0),
      );
    }

    const orderedQtyByLine = new Map<string, number>();
    const orderedAmountByLine = new Map<string, string>();
    for (const poLine of poLines) {
      const po = poById.get(poLine.purchaseOrderId);
      if (!po || po.status === 'cancelled') continue;
      if (poLine.quantity != null) {
        orderedQtyByLine.set(
          poLine.purchaseRequisitionLineId,
          (orderedQtyByLine.get(poLine.purchaseRequisitionLineId) ?? 0) +
            Number(poLine.quantity),
        );
      }
      orderedAmountByLine.set(
        poLine.purchaseRequisitionLineId,
        addMoney(
          orderedAmountByLine.get(poLine.purchaseRequisitionLineId) ?? '0.00',
          asMoney(poLine.lineTotal ?? '0'),
        ),
      );
    }

    return rawLines.map((line) => {
      const item = line.itemMasterId
        ? itemById.get(line.itemMasterId)
        : undefined;
      const reqQty = line.quantity != null ? Number(line.quantity) : null;
      const cancelledQty = Number(line.cancelledQuantity ?? 0);
      const qtyForAmount = (amount: string): string | null => {
        if (reqQty == null || !Number(line.amount)) return null;
        return this.formatPrQty(
          (reqQty * Number(amount)) / Number(line.amount),
        );
      };
      const originalAmount = asMoney(line.amount);
      const cancelledAmount = asMoney(line.cancelledAmount ?? '0');
      const activeAmount = activeAmountOf(originalAmount, cancelledAmount);
      const allocatedAmount = sourcedByLine.get(line.id) ?? '0.00';
      const orderedAmount = orderedAmountByLine.get(line.id) ?? '0.00';
      const effectiveAllocatedAmount =
        compareMoney(parseMoney(allocatedAmount), parseMoney(orderedAmount)) >=
        0
          ? allocatedAmount
          : orderedAmount;
      const availableAmount = (() => {
        const remaining = subMoney(activeAmount, effectiveAllocatedAmount);
        return compareMoney(parseMoney(remaining), '0.00') < 0
          ? '0.00'
          : remaining;
      })();
      const orderedQty = orderedQtyByLine.get(line.id) ?? 0;
      const receivedQty = receivedQtyByPrLine.get(line.id) ?? 0;
      const receivedAmount =
        reqQty != null && reqQty > 0
          ? this.formatPrQty((Number(line.amount) * receivedQty) / reqQty)
          : '0.00';
      const lifecycleStatus = derivePrItemLifecycleStatus({
        cancelledQuantity: line.cancelledQuantity ?? null,
        cancelledAmount,
        activeAmount,
      });
      const procurementStatus = derivePrProcurementStatus({
        activeAmount,
        allocatedAmount,
        orderedAmount,
        receivedAmount: Number.isFinite(Number(receivedAmount))
          ? asMoney(receivedAmount)
          : '0.00',
      });
      return {
        ...line,
        itemCode: item?.itemCode ?? null,
        itemName: item?.name ?? null,
        uomCode: item?.defaultUomCode ?? null,
        originalQuantity: reqQty == null ? null : this.formatPrQty(reqQty),
        cancelledQuantityValue: this.formatPrQty(cancelledQty),
        activeQuantity:
          reqQty == null
            ? null
            : this.formatPrQty(Math.max(0, reqQty - cancelledQty)),
        allocatedQuantity: qtyForAmount(allocatedAmount),
        orderedQuantity: this.formatPrQty(orderedQty),
        receivedQuantity: this.formatPrQty(receivedQty),
        availableQuantity: qtyForAmount(availableAmount),
        originalAmount,
        activeAmount,
        allocatedAmount,
        orderedAmount,
        availableAmount,
        lifecycleStatus,
        procurementStatus,
      };
    });
  }

  private async loadPrForWorkspace(id: string, user: RequestUser) {
    const tenantId =
      user.role === 'platform_admin' && !user.tenantId
        ? null
        : this.requireTenant(user);
    const loaded = tenantId
      ? await this.prs.findOne({ where: { id, tenantId } })
      : await this.prs.findOne({ where: { id } });
    if (!loaded) throw new NotFoundException('Purchase requisition not found');
    const pr = await this.syncCancellationIfNeeded(
      await this.syncApprovalIfNeeded(loaded, user),
      user,
    );
    return pr;
  }

  /** Released budget for this PR from the immutable ledger (never derived from cancelled demand). */
  private async releasedBudgetForPr(
    prId: string,
    tenantId: string,
  ): Promise<string> {
    const entries = await this.dataSource.manager.find(BudgetLedgerEntry, {
      where: { tenantId, sourceType: 'purchase_requisition', sourceId: prId },
      select: { eventType: true, reservedDelta: true },
    });
    let released = '0.00';
    for (const entry of entries) {
      if (entry.eventType !== 'release') continue;
      const delta = parseSignedMoney(entry.reservedDelta);
      if (compareMoney(delta, '0.00') < 0) {
        released = addMoney(released, asMoney(subMoney('0.00', delta)));
      }
    }
    return released;
  }

  /** GET /purchase-requisitions/:id/workspace — header, derived statuses, summary and item tracking. */
  async getWorkspace(id: string, user: RequestUser) {
    const detail = await this.get(id, user);
    const pr = detail as unknown as PurchaseRequisition & {
      lines: Array<
        PurchaseRequisitionLine & {
          deliveryAllocations?: Array<Record<string, unknown>> | null;
        }
      >;
    };
    const trackedLines = await this.computePrLineTracking(pr, pr.lines);

    const originalAmount = sumMoneyStrings(
      trackedLines.map((l) => l.originalAmount),
    );
    const cancelledAmount = sumMoneyStrings(
      trackedLines.map((l) => asMoney(l.cancelledAmount ?? '0')),
    );
    const activeAmount = activeAmountOf(originalAmount, cancelledAmount);
    const allocatedAmount = sumMoneyStrings(
      trackedLines.map((l) => l.allocatedAmount),
    );
    const orderedAmount = sumMoneyStrings(
      trackedLines.map((l) => l.orderedAmount),
    );

    const allReservations = await this.reservations.find({
      where: { purchaseRequisitionId: pr.id },
      order: { createdAt: 'ASC' },
    });
    const reservedBudget = sumMoneyStrings(
      allReservations
        .filter((r) => r.status === 'active')
        .map((r) => asMoney(r.amount)),
    );
    const committedBudget = sumMoneyStrings(
      allReservations.map((r) => asMoney(r.committedAmount ?? '0')),
    );
    const releasedBudget = await this.releasedBudgetForPr(pr.id, pr.tenantId);

    const fiscalPeriod = pr.fiscalPeriodId
      ? await this.fiscalPeriods.findOne({
          where: { id: pr.fiscalPeriodId },
        })
      : null;

    const lifecycleStatus = derivePrLifecycleStatus({
      status: pr.status,
      cancellationApprovalStatus: pr.cancellationApprovalStatus,
      cancelledAmount,
      activeAmount,
    });
    const procurementStatus = derivePrProcurementStatus({
      activeAmount,
      allocatedAmount,
      orderedAmount,
      receivedAmount: sumMoneyStrings(
        trackedLines.map((l) =>
          asMoney(
            l.originalQuantity && Number(l.originalQuantity) > 0
              ? (Number(l.originalAmount) * Number(l.receivedQuantity ?? 0)) /
                  Number(l.originalQuantity)
              : '0',
          ),
        ),
      ),
    });

    const availableActions = derivePrWorkspaceActions({
      status: pr.status,
      cancellationApprovalStatus: pr.cancellationApprovalStatus,
      hasAvailableAmount: trackedLines.some(
        (l) => compareMoney(parseMoney(l.availableAmount), '0.00') > 0,
      ),
      hasRelatedRfqs: trackedLines.some(
        (l) => compareMoney(parseMoney(l.allocatedAmount), '0.00') > 0,
      ),
      hasCancellableRemaining:
        compareMoney(parseMoney(activeAmount), '0.00') > 0,
    });

    return {
      ...pr,
      lines: trackedLines,
      lifecycleStatus,
      procurementStatus,
      approvalStatus: pr.approvalStatus,
      fiscalPeriod: fiscalPeriod
        ? {
            id: fiscalPeriod.id,
            code: fiscalPeriod.code,
            startsOn: fiscalPeriod.startsOn,
            endsOn: fiscalPeriod.endsOn,
          }
        : null,
      summary: {
        originalAmount,
        cancelledAmount,
        activeAmount,
        reservedBudget,
        committedBudget,
        releasedBudget,
        allocatedAmount,
        orderedAmount,
        procurementProgressPercent: moneyPercent(orderedAmount, activeAmount),
        allocationProgressPercent: moneyPercent(allocatedAmount, activeAmount),
        currency: pr.currency,
      },
      availableActions,
    };
  }

  /** GET /purchase-requisitions/:id/budget — reservations + immutable ledger transactions. */
  async getBudget(id: string, user: RequestUser, page = 1, limit = 20) {
    const pr = await this.loadPrForWorkspace(id, user);
    const tenantId = pr.tenantId;
    const manager = this.dataSource.manager;

    const reservationRows = await this.reservations.find({
      where: { purchaseRequisitionId: pr.id, tenantId },
      order: { createdAt: 'ASC' },
    });
    const accountIds = [
      ...new Set(reservationRows.map((r) => r.budgetAccountId)),
    ];
    const accounts = accountIds.length
      ? await manager.find(BudgetAccount, {
          where: { id: In(accountIds), tenantId },
        })
      : [];
    const accountById = new Map(accounts.map((a) => [a.id, a]));
    const fiscalPeriodIds = [
      ...new Set(
        accounts
          .map((a) => a.fiscalPeriodId)
          .filter((v): v is string => Boolean(v)),
      ),
    ];
    const fiscalPeriods = fiscalPeriodIds.length
      ? await manager.find(FiscalPeriod, {
          where: { id: In(fiscalPeriodIds) },
        })
      : [];
    const fiscalById = new Map(fiscalPeriods.map((f) => [f.id, f]));
    const costCenterIds = [
      ...new Set(
        accounts
          .map((a) => a.costCenterId)
          .filter((v): v is string => Boolean(v)),
      ),
    ];
    const costCenters = costCenterIds.length
      ? await manager.find(OrgUnit, {
          where: { id: In(costCenterIds), tenantId },
        })
      : [];
    const costCenterById = new Map(costCenters.map((c) => [c.id, c]));

    const reservations = reservationRows.map((r) => {
      const account = accountById.get(r.budgetAccountId);
      const fiscal = account?.fiscalPeriodId
        ? fiscalById.get(account.fiscalPeriodId)
        : undefined;
      const costCenter = account?.costCenterId
        ? costCenterById.get(account.costCenterId)
        : undefined;
      return {
        id: r.id,
        purchaseRequisitionLineId: r.purchaseRequisitionLineId,
        budgetAccountId: r.budgetAccountId,
        budgetLineCode: account?.code ?? null,
        budgetLineName: account?.name ?? null,
        costCenterId: account?.costCenterId ?? null,
        costCenterName: costCenter?.name ?? null,
        fiscalPeriodId: account?.fiscalPeriodId ?? null,
        fiscalPeriodCode: fiscal?.code ?? null,
        amount: asMoney(r.amount),
        committedAmount: asMoney(r.committedAmount ?? '0'),
        status: r.status,
        releaseReason: r.releaseReason,
        releasedAt: r.releasedAt,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      };
    });

    const safePage = Math.max(1, Math.floor(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Math.floor(limit) || 20));
    const [transactions, total] = await manager.findAndCount(
      BudgetLedgerEntry,
      {
        where: {
          tenantId,
          sourceType: 'purchase_requisition',
          sourceId: pr.id,
        },
        order: { createdAt: 'DESC' },
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
      },
    );

    return {
      purchaseRequisitionId: pr.id,
      documentNumber: pr.documentNumber,
      currency: pr.currency,
      summary: {
        reservedBudget: sumMoneyStrings(
          reservationRows
            .filter((r) => r.status === 'active')
            .map((r) => asMoney(r.amount)),
        ),
        committedBudget: sumMoneyStrings(
          reservationRows.map((r) => asMoney(r.committedAmount ?? '0')),
        ),
        releasedBudget: await this.releasedBudgetForPr(pr.id, tenantId),
      },
      reservations,
      transactions: {
        data: transactions.map((t) => ({
          id: t.id,
          eventKey: t.eventKey,
          eventType: t.eventType,
          amount: parseSignedMoney(t.reservedDelta),
          allocatedDelta: parseSignedMoney(t.allocatedDelta),
          committedDelta: parseSignedMoney(t.committedDelta),
          consumedDelta: parseSignedMoney(t.consumedDelta),
          budgetAccountId: t.budgetAccountId,
          budgetLineCode: accountById.get(t.budgetAccountId)?.code ?? null,
          sourceType: t.sourceType,
          sourceId: t.sourceId,
          relatedDocumentNumber: pr.documentNumber,
          createdByUserId: t.createdByUserId,
          createdAt: t.createdAt,
        })),
        meta: {
          page: safePage,
          limit: safeLimit,
          total,
          totalPages: Math.max(1, Math.ceil(total / safeLimit)),
        },
      },
    };
  }

  /** GET /purchase-requisitions/:id/related-documents — real relations from sourcing/PO/GRN data. */
  async getRelatedDocuments(id: string, user: RequestUser) {
    const pr = await this.loadPrForWorkspace(id, user);
    const tenantId = pr.tenantId;
    const manager = this.dataSource.manager;

    const lines = await manager.find(PurchaseRequisitionLine, {
      where: { purchaseRequisitionId: pr.id, tenantId },
      order: { lineNumber: 'ASC' },
    });
    const lineIds = lines.map((l) => l.id);
    const lineById = new Map(lines.map((l) => [l.id, l]));
    const itemIds = [
      ...new Set(
        lines.map((l) => l.itemMasterId).filter((v): v is string => Boolean(v)),
      ),
    ];
    const itemMasters = itemIds.length
      ? await manager.find(ItemMaster, { where: { id: In(itemIds), tenantId } })
      : [];
    const itemById = new Map(itemMasters.map((i) => [i.id, i]));
    const relatedItemLabel = (ids: string[]) =>
      [
        ...new Set(
          ids
            .map((lineId) => {
              const line = lineById.get(lineId);
              const item = line?.itemMasterId
                ? itemById.get(line.itemMasterId)
                : undefined;
              return item ? `${item.itemCode} — ${item.name}` : null;
            })
            .filter((v): v is string => Boolean(v)),
        ),
      ].join(', ') || null;
    const qtyForAmount = (lineId: string, amount: string): number => {
      const line = lineById.get(lineId);
      if (!line?.quantity || !line.amount) return 0;
      return (Number(line.quantity) * Number(amount)) / Number(line.amount);
    };

    const documents: Array<Record<string, unknown>> = [];

    const sourcingLines = lineIds.length
      ? await manager.find(SourcingEventLine, {
          where: { tenantId, purchaseRequisitionLineId: In(lineIds) },
        })
      : [];
    const eventIds = [...new Set(sourcingLines.map((s) => s.sourcingEventId))];
    const events = eventIds.length
      ? await manager.find(SourcingEvent, {
          where: { id: In(eventIds), tenantId },
        })
      : [];
    for (const event of events) {
      const own = sourcingLines.filter((s) => s.sourcingEventId === event.id);
      const prLineIds = [
        ...new Set(own.map((s) => s.purchaseRequisitionLineId)),
      ];
      const allocatedAmount = sumMoneyStrings(
        own.map((s) => asMoney(s.amount)),
      );
      documents.push({
        id: event.id,
        documentNumber: event.documentNumber,
        documentType: event.eventType === 'rfp' ? 'rfp' : 'rfq',
        status: event.status,
        relatedItem: relatedItemLabel(prLineIds),
        prLineIds,
        allocatedQuantity: this.formatPrQty(
          own.reduce(
            (acc, s) =>
              acc +
              qtyForAmount(s.purchaseRequisitionLineId, asMoney(s.amount)),
            0,
          ),
        ),
        documentAmount: allocatedAmount,
        createdAt: event.createdAt,
        updatedAt: event.updatedAt,
        href:
          event.eventType === 'rfp'
            ? `/buyer/rfp/${event.id}`
            : `/buyer/rfq/${event.id}`,
      });
    }

    const awards = eventIds.length
      ? await manager.find(SourcingEventAward, {
          where: { sourcingEventId: In(eventIds), tenantId },
        })
      : [];
    for (const award of awards) {
      const own = sourcingLines.filter(
        (s) => s.sourcingEventId === award.sourcingEventId,
      );
      const prLineIds = [
        ...new Set(own.map((s) => s.purchaseRequisitionLineId)),
      ];
      documents.push({
        id: award.id,
        documentNumber: award.documentNumber,
        documentType: 'award',
        status: award.status,
        relatedItem: relatedItemLabel(prLineIds),
        prLineIds,
        allocatedQuantity: this.formatPrQty(
          own.reduce(
            (acc, s) =>
              acc +
              qtyForAmount(s.purchaseRequisitionLineId, asMoney(s.amount)),
            0,
          ),
        ),
        documentAmount: asMoney(award.totalAwardedAmount),
        createdAt: award.createdAt,
        updatedAt: award.updatedAt,
        href: `/buyer/rfq/${award.sourcingEventId}`,
      });
    }

    const quotations = eventIds.length
      ? await manager.find(SupplierQuotation, {
          where: { sourcingEventId: In(eventIds) },
        })
      : [];
    for (const quotation of quotations) {
      const own = sourcingLines.filter(
        (s) => s.sourcingEventId === quotation.sourcingEventId,
      );
      const prLineIds = [
        ...new Set(own.map((s) => s.purchaseRequisitionLineId)),
      ];
      documents.push({
        id: quotation.id,
        documentNumber: quotation.documentNumber,
        documentType: 'supplier_quotation',
        status: quotation.status,
        relatedItem: relatedItemLabel(prLineIds),
        prLineIds,
        allocatedQuantity: null,
        documentAmount: asMoney(quotation.totalAmount),
        createdAt: quotation.createdAt,
        updatedAt: quotation.updatedAt,
        href: `/buyer/rfq/${quotation.sourcingEventId}`,
      });
    }

    const poLines = lineIds.length
      ? await manager.find(PurchaseOrderLine, {
          where: { tenantId, purchaseRequisitionLineId: In(lineIds) },
        })
      : [];
    const poIds = [...new Set(poLines.map((p) => p.purchaseOrderId))];
    const purchaseOrders = poIds.length
      ? await manager.find(PurchaseOrder, {
          where: { id: In(poIds), tenantId },
        })
      : [];
    for (const po of purchaseOrders) {
      const own = poLines.filter((p) => p.purchaseOrderId === po.id);
      const prLineIds = [
        ...new Set(own.map((p) => p.purchaseRequisitionLineId)),
      ];
      documents.push({
        id: po.id,
        documentNumber: po.documentNumber,
        documentType: 'purchase_order',
        status: po.status,
        relatedItem: relatedItemLabel(prLineIds),
        prLineIds,
        allocatedQuantity: this.formatPrQty(
          own.reduce((acc, p) => acc + Number(p.quantity ?? 0), 0),
        ),
        documentAmount: sumMoneyStrings(
          own.map((p) => asMoney(p.lineTotal ?? '0')),
        ),
        createdAt: po.createdAt,
        updatedAt: po.updatedAt,
        href: `/buyer/purchase-orders/${po.id}`,
      });
    }

    const poLineIds = poLines.map((p) => p.id);
    const grnLines = poLineIds.length
      ? await manager.find(GoodsReceiptLine, {
          where: { tenantId, purchaseOrderLineId: In(poLineIds) },
        })
      : [];
    const grnIds = [...new Set(grnLines.map((g) => g.goodsReceiptId))];
    const goodsReceipts = grnIds.length
      ? await manager.find(GoodsReceipt, {
          where: { id: In(grnIds), tenantId },
        })
      : [];
    const poLineById = new Map(poLines.map((p) => [p.id, p]));
    for (const grn of goodsReceipts) {
      const own = grnLines.filter((g) => g.goodsReceiptId === grn.id);
      const prLineIds = [
        ...new Set(
          own
            .map(
              (g) =>
                poLineById.get(g.purchaseOrderLineId)
                  ?.purchaseRequisitionLineId,
            )
            .filter((v): v is string => Boolean(v)),
        ),
      ];
      documents.push({
        id: grn.id,
        documentNumber: grn.documentNumber,
        documentType: 'goods_receipt',
        status: grn.status,
        relatedItem: relatedItemLabel(prLineIds),
        prLineIds,
        allocatedQuantity: this.formatPrQty(
          own.reduce((acc, g) => acc + Number(g.quantityAccepted ?? 0), 0),
        ),
        documentAmount: null,
        createdAt: grn.createdAt,
        updatedAt: grn.updatedAt,
        href: `/buyer/goods-receipts/${grn.id}`,
      });
    }

    if (pr.cancellationRequestId) {
      documents.push({
        id: pr.cancellationRequestId,
        documentNumber: pr.documentNumber,
        documentType: 'cancellation_request',
        status: pr.cancellationApprovalStatus,
        relatedItem: null,
        prLineIds: (pr.cancellationSelections ?? []).map((s) => s.lineId),
        allocatedQuantity: null,
        documentAmount: null,
        createdAt: pr.cancellationRequestedAt,
        updatedAt: pr.cancelledAt ?? pr.cancellationRequestedAt,
        href: null,
      });
    }

    const byDate = (a: Record<string, unknown>, b: Record<string, unknown>) =>
      new Date(String(b.createdAt ?? 0)).getTime() -
      new Date(String(a.createdAt ?? 0)).getTime();
    documents.sort(byDate);
    return { purchaseRequisitionId: pr.id, documents };
  }

  /** GET /purchase-requisitions/:id/lines/:lineId — drawer detail, loaded on open only. */
  async getLineDetail(id: string, lineId: string, user: RequestUser) {
    const pr = await this.loadPrForWorkspace(id, user);
    const tenantId = pr.tenantId;
    const manager = this.dataSource.manager;
    const line = await manager.findOne(PurchaseRequisitionLine, {
      where: { id: lineId, purchaseRequisitionId: pr.id, tenantId },
      relations: { deliveryAllocations: true },
    });
    if (!line)
      throw new NotFoundException('Purchase requisition line not found');

    const detail = await this.get(id, user);
    const tracked = await this.computePrLineTracking(
      pr,
      detail.lines as Array<
        PurchaseRequisitionLine & {
          deliveryAllocations?: Array<Record<string, unknown>> | null;
        }
      >,
    );
    const item = tracked.find((l) => l.id === lineId) ?? null;

    const itemMaster = line.itemMasterId
      ? await manager.findOne(ItemMaster, {
          where: { id: line.itemMasterId, tenantId },
        })
      : null;
    const requirements = await manager.find(
      PurchaseRequisitionLineRequirement,
      {
        where: { tenantId, purchaseRequisitionLineId: lineId },
        order: { displayOrder: 'ASC', createdAt: 'ASC' },
      },
    );
    const reservations = await this.reservations.find({
      where: {
        purchaseRequisitionId: pr.id,
        tenantId,
        purchaseRequisitionLineId: lineId,
      },
      order: { createdAt: 'ASC' },
    });

    const sourcingLines = await manager.find(SourcingEventLine, {
      where: { tenantId, purchaseRequisitionLineId: lineId },
    });
    const eventIds = [...new Set(sourcingLines.map((s) => s.sourcingEventId))];
    const events = eventIds.length
      ? await manager.find(SourcingEvent, {
          where: { id: In(eventIds), tenantId },
        })
      : [];
    const eventById = new Map(events.map((e) => [e.id, e]));
    const relatedRfqs = events.map((event) => {
      const own = sourcingLines.filter((s) => s.sourcingEventId === event.id);
      const amount = sumMoneyStrings(own.map((s) => asMoney(s.amount)));
      return {
        id: event.id,
        documentNumber: event.documentNumber,
        status: event.status,
        allocatedAmount: amount,
        allocatedQuantity:
          line.quantity && line.amount
            ? this.formatPrQty(
                (Number(line.quantity) * Number(amount)) / Number(line.amount),
              )
            : null,
        href:
          event.eventType === 'rfp'
            ? `/buyer/rfp/${event.id}`
            : `/buyer/rfq/${event.id}`,
      };
    });

    const poLines = await manager.find(PurchaseOrderLine, {
      where: { tenantId, purchaseRequisitionLineId: lineId },
    });
    const poIds = [...new Set(poLines.map((p) => p.purchaseOrderId))];
    const purchaseOrders = poIds.length
      ? await manager.find(PurchaseOrder, {
          where: { id: In(poIds), tenantId },
        })
      : [];
    const poById = new Map(purchaseOrders.map((p) => [p.id, p]));
    const relatedPos = poIds.map((poId) => {
      const po = poById.get(poId);
      const own = poLines.filter((p) => p.purchaseOrderId === poId);
      return {
        id: poId,
        documentNumber: po?.documentNumber ?? null,
        status: po?.status ?? null,
        quantity: this.formatPrQty(
          own.reduce((acc, p) => acc + Number(p.quantity ?? 0), 0),
        ),
        amount: sumMoneyStrings(own.map((p) => asMoney(p.lineTotal ?? '0'))),
        href: `/buyer/purchase-orders/${poId}`,
      };
    });

    const history = await this.audit.documentHistory(
      user,
      'purchase_requisition',
      pr.id,
    );
    const cancellationRecords = history
      .filter((row) =>
        row.action.startsWith('purchase_requisition.cancellation'),
      )
      .filter((row) => {
        const meta = JSON.stringify(row.metadata ?? {});
        return meta.includes(lineId);
      })
      .map((row) => ({
        id: row.id,
        action: row.action,
        actorUserId: row.actorUserId,
        metadata: row.metadata,
        createdAt: row.createdAt,
      }));

    return {
      purchaseRequisitionId: pr.id,
      documentNumber: pr.documentNumber,
      currency: pr.currency,
      item,
      itemMaster: itemMaster
        ? {
            id: itemMaster.id,
            itemCode: itemMaster.itemCode,
            name: itemMaster.name,
            defaultUomCode: itemMaster.defaultUomCode,
          }
        : null,
      requirements: requirements.map((r) => ({
        id: r.id,
        templateId: r.templateId,
        requirementLevel: r.requirementLevel,
        buyerInstructions: r.buyerInstructions,
        fieldOverrides: r.fieldOverrides,
      })),
      reservations: reservations.map((r) => ({
        id: r.id,
        budgetAccountId: r.budgetAccountId,
        amount: asMoney(r.amount),
        committedAmount: asMoney(r.committedAmount ?? '0'),
        status: r.status,
        releaseReason: r.releaseReason,
        releasedAt: r.releasedAt,
      })),
      relatedRfqs,
      relatedPos,
      cancellationRecords,
    };
  }

  async release(
    id: string,
    reason: 'cancel' | 'recall' | 'reject',
    user: RequestUser,
  ) {
    const tenantId = this.requireTenant(user);
    const statusMap = {
      cancel: 'cancelled',
      recall: 'recalled',
      reject: 'rejected',
    } as const;

    return this.dataSource.transaction(async (manager) => {
      const prRepo = manager.getRepository(PurchaseRequisition);
      const pr = await prRepo.findOne({
        where: { id, tenantId },
        ...this.writeLockOption(),
      });
      if (!pr) throw new NotFoundException('Purchase requisition not found');
      if (TERMINAL.includes(pr.status)) {
        return this.get(id, user);
      }
      this.assertPrMutable(pr);

      if (BUDGET_ACTIVE_STATUSES.includes(pr.status)) {
        await this.releaseActiveReservations(
          manager,
          pr,
          tenantId,
          reason,
          user,
        );
      }

      pr.status = statusMap[reason];
      await prRepo.save(pr);

      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: `purchase_requisition.${reason}`,
        resourceType: 'purchase_requisition',
        resourceId: pr.id,
      });

      return this.get(id, user);
    });
  }

  private async rebalanceReservations(
    manager: EntityManager,
    pr: PurchaseRequisition,
    tenantId: string,
    inputs: LineInput[],
    user: RequestUser,
  ): Promise<void> {
    const lineRepo = manager.getRepository(PurchaseRequisitionLine);
    const resRepo = manager.getRepository(PrBudgetReservation);

    const currentLines = await lineRepo.find({
      where: { purchaseRequisitionId: pr.id },
    });
    const active = await resRepo.find({
      where: { purchaseRequisitionId: pr.id, status: 'active' },
    });
    const reservationByLineId = new Map(
      active.map((r) => [r.purchaseRequisitionLineId, r]),
    );
    const lineByNumber = new Map(currentLines.map((l) => [l.lineNumber, l]));

    const deltas: { budgetAccountId: string; delta: string }[] = [];

    for (const input of inputs) {
      const current = lineByNumber.get(input.lineNumber);
      const newAmount = parseMoney(input.amount);
      if (!current) {
        deltas.push({
          budgetAccountId: input.budgetAccountId,
          delta: newAmount,
        });
        continue;
      }
      const reservation = reservationByLineId.get(current.id);
      if (!reservation) {
        deltas.push({
          budgetAccountId: input.budgetAccountId,
          delta: newAmount,
        });
        continue;
      }
      if (reservation.budgetAccountId !== input.budgetAccountId) {
        deltas.push({
          budgetAccountId: reservation.budgetAccountId,
          delta: subMoney('0.00', reservation.amount),
        });
        deltas.push({
          budgetAccountId: input.budgetAccountId,
          delta: newAmount,
        });
      } else {
        deltas.push({
          budgetAccountId: input.budgetAccountId,
          delta: subMoney(newAmount, reservation.amount),
        });
      }
    }

    for (const line of currentLines) {
      if (!inputs.some((i) => i.lineNumber === line.lineNumber)) {
        const reservation = reservationByLineId.get(line.id);
        if (reservation) {
          deltas.push({
            budgetAccountId: reservation.budgetAccountId,
            delta: subMoney('0.00', reservation.amount),
          });
        }
      }
    }

    await this.applyReserveDeltas(
      manager,
      tenantId,
      deltas,
      user,
      `pr:${pr.id}:lines:${pr.lineVersion + 1}`,
      pr.id,
    );

    for (const row of active) {
      await this.markReservationReleased(resRepo, row, 'adjust');
    }
  }

  private reserveDeltasFromLines(
    lineRows: PurchaseRequisitionLine[],
    rate = '1',
  ): { budgetAccountId: string; delta: string }[] {
    const byAccount = new Map<string, string>();
    for (const line of lineRows) {
      const prev = byAccount.get(line.budgetAccountId) ?? '0.00';
      byAccount.set(
        line.budgetAccountId,
        addMoney(prev, this.convertToBase(line.amount, rate)),
      );
    }
    return [...byAccount.entries()].map(([budgetAccountId, delta]) => ({
      budgetAccountId,
      delta,
    }));
  }

  private async createActiveReservations(
    manager: EntityManager,
    pr: PurchaseRequisition,
    lineRows: PurchaseRequisitionLine[],
    tenantId: string,
    rate = '1',
  ): Promise<void> {
    const resRepo = manager.getRepository(PrBudgetReservation);
    for (const line of lineRows) {
      const convertedAmount = this.convertToBase(line.amount, rate);
      if (compareMoney(convertedAmount, '0.00') === 0) continue;
      await resRepo.save(
        resRepo.create({
          tenantId,
          purchaseRequisitionId: pr.id,
          purchaseRequisitionLineId: line.id,
          budgetAccountId: line.budgetAccountId,
          amount: convertedAmount,
          status: 'active',
          lineVersion: pr.lineVersion,
          releaseReason: null,
          releasedAt: null,
        }),
      );
    }
  }

  private async applyReserveDeltas(
    manager: EntityManager,
    tenantId: string,
    deltas: { budgetAccountId: string; delta: string }[],
    user: RequestUser,
    eventKey: string,
    sourceId: string,
  ): Promise<void> {
    const byAccount = new Map<string, string>();
    for (const row of deltas) {
      const delta = row.delta;
      if (compareMoney(delta, '0.00') === 0) continue;
      const prev = byAccount.get(row.budgetAccountId) ?? '0.00';
      byAccount.set(row.budgetAccountId, addMoney(prev, delta));
    }

    const accountIds = [...byAccount.keys()].sort();
    const accountRepo = manager.getRepository(BudgetAccount);

    for (const accountId of accountIds) {
      const delta = byAccount.get(accountId)!;
      const account = await accountRepo.findOne({
        where: { id: accountId, tenantId },
        ...this.writeLockOption(),
      });
      if (!account) throw new BadRequestException('Budget account not found');
      if (account.status !== 'active')
        throw new BadRequestException('Budget account inactive');

      if (compareMoney(delta, '0.00') > 0) {
        const snapshot = snapshotFromBalances({
          allocatedAmount: account.allocatedAmount,
          reservedAmount: account.reservedAmount,
          committedAmount: account.committedAmount,
          consumedAmount: account.consumedAmount,
        });
        const check = canReserveAmount({
          additionalReserve: delta,
          snapshot,
          overspendPolicy: account.overspendPolicy,
        });
        if (!check.allowed) {
          throw new ConflictException('Insufficient budget for PR reservation');
        }
        account.reservedAmount = addMoney(
          asMoney(account.reservedAmount),
          delta,
        );
      } else {
        const releaseAmount = subMoney('0.00', delta);
        account.reservedAmount = releaseReserveAmount(
          asMoney(account.reservedAmount),
          releaseAmount,
        );
      }
      await accountRepo.save(account);
      await appendBudgetLedger(manager, account, {
        eventType: compareMoney(delta, '0.00') > 0 ? 'reserve' : 'release',
        eventKey: `${eventKey}:${account.id}`,
        sourceType: 'purchase_requisition',
        sourceId,
        deltas: { reserved: delta },
        userId: user.sub,
      });
    }

    if (byAccount.size > 0) {
      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'pr_budget.reserve_delta',
        resourceType: 'budget_account',
        resourceId: accountIds.join(','),
      });
    }
  }

  private async releaseActiveReservations(
    manager: EntityManager,
    pr: PurchaseRequisition,
    tenantId: string,
    reason: 'cancel' | 'recall' | 'reject',
    user: RequestUser,
  ): Promise<void> {
    const resRepo = manager.getRepository(PrBudgetReservation);
    const active = await resRepo.find({
      where: { purchaseRequisitionId: pr.id, status: 'active' },
    });
    const deltas = active.map((r) => ({
      budgetAccountId: r.budgetAccountId,
      delta: subMoney(
        '0.00',
        subMoney(asMoney(r.amount), asMoney(r.committedAmount)),
      ),
    }));
    await this.applyReserveDeltas(
      manager,
      tenantId,
      deltas,
      user,
      `pr:${pr.id}:${reason}`,
      pr.id,
    );
    for (const row of active) {
      await this.markReservationReleased(resRepo, row, reason);
    }
  }

  private async markReservationReleased(
    resRepo: Repository<PrBudgetReservation>,
    row: PrBudgetReservation,
    reason: PrBudgetReservation['releaseReason'],
  ): Promise<void> {
    row.status = 'released';
    row.releaseReason = reason;
    row.releasedAt = new Date();
    await resRepo.save(row);
  }

  private async insertLines(
    manager: EntityManager,
    pr: PurchaseRequisition,
    tenantId: string,
    inputs: LineInput[],
  ): Promise<void> {
    const lineRepo = manager.getRepository(PurchaseRequisitionLine);
    const allocationRepo = manager.getRepository(
      PurchaseRequisitionLineDeliveryAllocation,
    );
    // Snapshot delivery-point code/name/address at creation time so
    // later master-data changes cannot rewrite priced documents.
    const locationIds = [
      ...new Set([
        ...(inputs
          .map((i) => i.deliveryLocationId)
          .filter(Boolean) as string[]),
        ...inputs.flatMap((i) =>
          (i.deliveryAllocations ?? []).map((a) => a.deliveryLocationId),
        ),
      ]),
    ];
    const locationRows = locationIds.length
      ? await manager.getRepository(DeliveryLocation).find({
          where: { id: In(locationIds), tenantId },
        })
      : [];
    const snapshotOf = (id: string | null | undefined) => {
      const loc = id ? locationRows.find((row) => row.id === id) : undefined;
      if (!loc) {
        return {
          deliveryLocationCode: null,
          deliveryLocationName: null,
          deliveryAddress: null,
        };
      }
      return {
        deliveryLocationCode: loc.code ?? null,
        deliveryLocationName: loc.name ?? null,
        deliveryAddress:
          [
            loc.addressLine1,
            loc.addressLine2,
            loc.city,
            loc.postalCode,
            loc.country,
          ]
            .filter(Boolean)
            .join(', ') || null,
      };
    };
    for (const input of inputs) {
      const savedLine = await lineRepo.save(
        lineRepo.create({
          tenantId,
          purchaseRequisitionId: pr.id,
          lineNumber: input.lineNumber,
          lineType: input.lineType ?? 'goods',
          deliveryLocationId: input.deliveryLocationId ?? null,
          ...snapshotOf(input.deliveryLocationId),
          budgetAccountId: input.budgetAccountId,
          itemMasterId: input.itemMasterId ?? null,
          quantity: input.quantity ?? null,
          unitPrice: input.unitPrice ?? null,
          neededByDate: input.neededByDate ?? null,
          amount: resolveLineAmount(input),
          orderedAmount: '0.00',
          committedAmount: '0.00',
          description: input.description?.trim() ?? null,
        }),
      );
      if (input.deliveryAllocations?.length) {
        await allocationRepo.save(
          input.deliveryAllocations.map((a) =>
            allocationRepo.create({
              tenantId,
              purchaseRequisitionLineId: savedLine.id,
              deliveryLocationId: a.deliveryLocationId,
              quantity: a.quantity,
              deliveryFeeAmount: a.deliveryFeeAmount ?? '0.00',
              ...snapshotOf(a.deliveryLocationId),
            }),
          ),
        );
      }
    }
  }

  /**
   * Line budget accounts must exist in the tenant, be active, belong to
   * the PR fiscal period, and — when the account is allocated to a
   * specific department — to the PR department. Shared accounts
   * (orgUnitId null) are usable by every department.
   */
  private async assertLineBudgetAccounts(
    lines: LineInput[],
    tenantId: string,
    fiscalPeriodId: string,
    orgUnitId: string | null | undefined,
  ): Promise<void> {
    const ids = [...new Set(lines.map((l) => l.budgetAccountId))];
    const accounts = await this.accounts.find({
      where: ids.map((id) => ({ id, tenantId })),
    });
    if (accounts.length !== ids.length) {
      throw new BadRequestException('Budget account not found in tenant');
    }
    for (const account of accounts) {
      if (account.status !== 'active') {
        throw new BadRequestException('Budget account inactive');
      }
      if (account.fiscalPeriodId !== fiscalPeriodId) {
        throw new BadRequestException(
          'Budget account does not belong to the selected fiscal period',
        );
      }
      if (orgUnitId && account.orgUnitId && account.orgUnitId !== orgUnitId) {
        throw new BadRequestException(
          'Budget account belongs to another department',
        );
      }
    }
  }

  private async validateLineInputs(
    lines: LineInput[],
    tenantId?: string,
  ): Promise<void> {
    const seen = new Set<number>();
    for (const line of lines) {
      if (seen.has(line.lineNumber)) {
        throw new BadRequestException('Duplicate line number');
      }
      seen.add(line.lineNumber);
      if (line.lineType !== 'delivery' && !line.neededByDate) {
        throw new BadRequestException(
          'Needed-by date is required for every PR line',
        );
      }
      if (line.lineType === 'delivery') {
        const qty = Number(line.quantity ?? '1');
        if (!Number.isFinite(qty) || qty !== 1) {
          throw new BadRequestException(
            'Delivery charge line quantity must be 1',
          );
        }
        if (line.deliveryAllocations?.length) {
          throw new BadRequestException(
            'Delivery charge line cannot have delivery allocations',
          );
        }
      }
      if (line.deliveryAllocations?.length) {
        const locationIds = line.deliveryAllocations.map(
          (a) => a.deliveryLocationId,
        );
        if (new Set(locationIds).size !== locationIds.length) {
          throw new BadRequestException(
            'A delivery location can appear only once per line',
          );
        }
        const allocatedTotal = line.deliveryAllocations.reduce(
          (sum, a) => sum + Number(a.quantity),
          0,
        );
        const lineQty = Number(line.quantity ?? '1');
        if (!Number.isFinite(allocatedTotal) || allocatedTotal !== lineQty) {
          throw new BadRequestException(
            'Delivery allocation quantities must equal the line quantity',
          );
        }
        if (tenantId) {
          const locations = await this.dataSource
            .getRepository(DeliveryLocation)
            .find({
              where: { id: In(locationIds), tenantId, status: 'active' },
              select: ['id'],
            });
          if (locations.length !== locationIds.length) {
            throw new BadRequestException(
              'Delivery location not found or inactive',
            );
          }
        }
      }
      if (line.deliveryLocationId && tenantId) {
        const location = await this.dataSource
          .getRepository(DeliveryLocation)
          .findOne({
            where: {
              id: line.deliveryLocationId,
              tenantId,
              status: 'active',
            },
            select: ['id'],
          });
        if (!location) {
          throw new BadRequestException(
            'Delivery location not found or inactive',
          );
        }
      }
      const amount = resolveLineAmount(line);
      // Delivery-charge lines may carry a zero amount when the delivery
      // fee cannot be priced yet at PR creation.
      if (line.lineType !== 'delivery' && !isPositiveMoney(amount)) {
        throw new BadRequestException('Line amount must be positive');
      }
    }
  }

  private async assertOrgUnit(orgUnitId: string, tenantId: string) {
    const row = await this.orgUnits.findOne({
      where: { id: orgUnitId, tenantId },
    });
    if (!row) throw new BadRequestException('Org unit not found');
  }

  private async launchApprovalInstance(
    pr: PurchaseRequisition,
    lineRows: PurchaseRequisitionLine[],
    user: RequestUser,
    submitKey: string,
  ): Promise<void> {
    const primaryRate =
      pr.quotationExchangeRates?.find((e) => e.currency === pr.currency)
        ?.rate ?? '1';
    const total = sumLineAmounts(
      lineRows.map((line) => this.convertToBase(line.amount, primaryRate)),
    );
    const ctx = await this.resolveApprovalContext(pr, lineRows, pr.tenantId);
    const payload: CreateApprovalInstanceDto = {
      documentType: 'purchase_requisition',
      documentId: pr.id,
      amount: total,
      idempotencyKey: `pr:${pr.id}:approval:${submitKey}`,
      ...(ctx.orgUnitId ? { orgUnitId: ctx.orgUnitId } : {}),
      ...(ctx.costCenterId ? { costCenterId: ctx.costCenterId } : {}),
    };
    const instance = await this.approvalInstances.create(payload, user);
    pr.approvalInstanceId = instance.id;
    pr.approvalStatus = 'pending';
  }

  private convertToBase(amount: string, rate: string): string {
    return multiplyMoneyByRate(amount, rate);
  }

  private async resolvePrRate(currencyCode: string, tenantId: string) {
    const config = await this.procurementConfigs.findOne({
      where: { tenantId },
    });
    const baseCurrency =
      config?.settings?.defaultCurrency?.toUpperCase() ?? 'VND';
    if (currencyCode === baseCurrency)
      return {
        baseCurrency,
        rate: '1',
        rateDate: new Date().toISOString().slice(0, 10),
        rateSource: 'same_currency',
      };
    const [source, base] = await Promise.all([
      this.currencies.findOne({
        where: { tenantId, code: currencyCode, status: 'active' },
      }),
      this.currencies.findOne({
        where: { tenantId, code: baseCurrency, status: 'active' },
      }),
    ]);
    if (!source || !base)
      throw new BadRequestException('Select an active tenant currency');
    const row =
      (await this.currencyRates.findOne({
        where: { tenantId, fromCurrencyId: source.id, toCurrencyId: base.id },
      })) ??
      (await this.currencyRates.findOne({
        where: { tenantId, fromCurrencyId: base.id, toCurrencyId: source.id },
      }));
    if (!row)
      throw new BadRequestException(
        `No exchange rate available for ${currencyCode} to ${baseCurrency}`,
      );
    const direct = row.fromCurrencyId === source.id;
    return {
      baseCurrency,
      rate: direct ? row.rate : (1 / Number(row.rate)).toFixed(10),
      rateDate: row.rateDate,
      rateSource: row.source,
    };
  }

  private async resolveApprovalContext(
    pr: PurchaseRequisition,
    lineRows: PurchaseRequisitionLine[],
    tenantId: string,
  ): Promise<{ orgUnitId: string | null; costCenterId: string | null }> {
    const firstAccount = lineRows[0]?.budgetAccountId
      ? await this.accounts.findOne({
          where: { id: lineRows[0].budgetAccountId, tenantId },
        })
      : null;
    if (pr.orgUnitId) {
      // Department is the primary scope; still carry the first line's
      // cost center so department+cost-center workflows can match.
      return {
        orgUnitId: pr.orgUnitId,
        costCenterId: firstAccount?.costCenterId ?? null,
      };
    }
    const account = firstAccount;
    if (!account?.costCenterId) {
      return { orgUnitId: null, costCenterId: null };
    }
    const link = await this.dataSource
      .getRepository(CostCenterOrgUnit)
      .findOne({
        where: { costCenterId: account.costCenterId, tenantId },
      });
    return {
      orgUnitId: link?.orgUnitId ?? null,
      costCenterId: account.costCenterId,
    };
  }

  private async syncApprovalIfNeeded(
    pr: PurchaseRequisition,
    user: RequestUser,
  ): Promise<PurchaseRequisition> {
    if (!pr.approvalInstanceId || pr.approvalStatus !== 'pending') {
      return pr;
    }
    const instance = await this.approvalInstanceRows.findOne({
      where: { id: pr.approvalInstanceId, tenantId: pr.tenantId },
    });
    if (!instance) return pr;
    const target = mapApprovalInstanceToPr(pr, instance);
    if (!target) return pr;

    return this.dataSource.transaction(async (manager) => {
      const prRepo = manager.getRepository(PurchaseRequisition);
      const locked = await prRepo.findOne({
        where: { id: pr.id, tenantId: pr.tenantId },
        ...this.writeLockOption(),
      });
      if (!locked || locked.approvalStatus !== 'pending') {
        return locked ?? pr;
      }
      if (target.shouldReleaseBudget) {
        const reason = target.releaseReason ?? 'reject';
        await this.releaseActiveReservations(
          manager,
          locked,
          pr.tenantId,
          reason,
          user,
        );
      }
      locked.status = target.status;
      locked.approvalStatus = target.approvalStatus;
      return prRepo.save(locked);
    });
  }

  private async assertFiscalPeriodOpen(
    fiscalPeriodId: string,
    tenantId: string,
  ): Promise<void> {
    const period = await this.fiscalPeriods.findOne({
      where: { id: fiscalPeriodId },
      relations: { fiscalYear: true },
    });
    if (!period?.fiscalYear || period.fiscalYear.tenantId !== tenantId) {
      throw new BadRequestException('Fiscal period not found in tenant');
    }
    if (period.fiscalYear.status === 'closed' || period.status === 'closed') {
      throw new BadRequestException('Fiscal period is closed');
    }
  }
}
