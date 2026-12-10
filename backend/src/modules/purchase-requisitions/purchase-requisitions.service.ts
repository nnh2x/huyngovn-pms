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
  type PurchaseRequisitionStatus,
} from '../../database/entities/purchase-requisition.entity';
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
import { EmployeeProfile } from '../../database/entities/employee-profile.entity';
import { PurchaseRequisitionLineDeliveryAllocation } from '../../database/entities/purchase-requisition-line-delivery-allocation.entity';
import { EmployeeOrgMembership } from '../../database/entities/employee-org-membership.entity';
import { PurchaseRequisitionAttachment } from '../../database/entities/purchase-requisition-attachment.entity';
import { StoredDocument } from '../../database/entities/stored-document.entity';
import { Currency } from '../../database/entities/currency.entity';
import { CurrencyExchangeRate } from '../../database/entities/currency-exchange-rate.entity';
import { ProcurementConfig } from '../../database/entities/procurement-config.entity';
import { ApprovalInstancesService } from '../approval-instances/approval-instances.service';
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
  createdByUserId: string;
  createdAt: Date;
  updatedAt: Date;
  totalAmount: string;
  budgetStatus: PrListBudgetStatus;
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
  ) {}

  private writeLockOption():
    { lock: { mode: 'pessimistic_write' } } | Record<string, never> {
    return this.dataSource.options.type === 'postgres'
      ? { lock: { mode: 'pessimistic_write' } }
      : {};
  }

  /**
   * Who may see every PR in the tenant: platform admins, plus employees
   * whose profile job title marks them as CEO / Tổng giám đốc.
   * Everyone else only sees PRs they requested (createdByUserId).
   */
  private async isPrivilegedPrViewer(user: RequestUser): Promise<boolean> {
    if (user.role === 'platform_admin') return true;
    if (!user.tenantId) return false;
    const profile = await this.dataSource
      .getRepository(EmployeeProfile)
      .findOne({
        where: { userId: user.sub, tenantId: user.tenantId },
        select: ['jobTitle'],
      });
    const title = (profile?.jobTitle ?? '').toLowerCase();
    return (
      title.includes('ceo') ||
      title.includes('tổng giám đốc') ||
      title.includes('tong giam doc')
    );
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
        createdByUserId: requestedByUserId,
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

    // Visibility: regular buyers only see PRs they requested;
    // platform admins and CEO-titled employees see the whole tenant.
    if (!(await this.isPrivilegedPrViewer(user))) {
      qb.andWhere('pr.createdByUserId = :currentUserId', {
        currentUserId: user.sub,
      });
    }

    if (query.status) {
      qb.andWhere('pr.status = :status', { status: query.status });
    }
    if (query.requesterUserId) {
      qb.andWhere('pr.createdByUserId = :requesterUserId', {
        requesterUserId: query.requesterUserId,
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
      qb.andWhere((existsQb) => {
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
        return `EXISTS ${sub}`;
      });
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

    const data: PurchaseRequisitionListItem[] = rows.map((pr) => {
      const stats = resByPr.get(pr.id) ?? { active: 0, total: 0 };
      return {
        id: pr.id,
        documentNumber: pr.documentNumber,
        status: pr.status,
        fiscalPeriodId: pr.fiscalPeriodId,
        createdByUserId: pr.createdByUserId,
        createdAt: pr.createdAt,
        updatedAt: pr.updatedAt,
        totalAmount: totalByPr.get(pr.id) ?? '0.00',
        budgetStatus: derivePrListBudgetStatus(
          pr.status,
          stats.active,
          stats.total,
        ),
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
