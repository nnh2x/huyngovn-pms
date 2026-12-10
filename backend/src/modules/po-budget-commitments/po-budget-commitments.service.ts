import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import {
  addMoney,
  asMoney,
  multiplyMoneyByRate,
  compareMoney,
  isPositiveMoney,
  parseMoney,
  subMoney,
} from '../../common/money';
import { BudgetAccount } from '../../database/entities/budget-account.entity';
import { BudgetConsumption } from '../../database/entities/budget-consumption.entity';
import { BudgetRelease } from '../../database/entities/budget-release.entity';
import { PoBudgetCommitment } from '../../database/entities/po-budget-commitment.entity';
import { PrBudgetReservation } from '../../database/entities/pr-budget-reservation.entity';
import { PurchaseRequisitionLine } from '../../database/entities/purchase-requisition-line.entity';
import { PurchaseRequisition } from '../../database/entities/purchase-requisition.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import { appendBudgetLedger } from '../budget-ledger/budget-ledger';
import {
  canReserveAmount,
  snapshotFromBalances,
} from '../purchase-requisitions/pr-budget-reserve';
import { PurchaseOrderLine } from '../../database/entities/purchase-order-line.entity';
import { PurchaseOrder } from '../../database/entities/purchase-order.entity';
import type { CommitPoBudgetDto } from './dto/commit-po-budget.dto';
import type { CommitPurchaseOrderBudgetDto } from '../purchase-orders/dto/commit-purchase-order-budget.dto';
import type { ConsumeBudgetDto } from './dto/consume-budget.dto';
import type { ReleaseBudgetDto } from './dto/release-budget.dto';
import { applyConsumptionBalances } from './budget-consume';
import { openCommitmentAmount } from './budget-release';
import { applyCommitBalances, splitCommitAmount } from './po-budget-commit';
import { PurchaseRequisitionsService } from '../purchase-requisitions/purchase-requisitions.service';

@Injectable()
export class PoBudgetCommitmentsService {
  constructor(
    @InjectRepository(PoBudgetCommitment)
    private readonly commitments: Repository<PoBudgetCommitment>,
    @InjectRepository(PurchaseOrder)
    private readonly purchaseOrders: Repository<PurchaseOrder>,
    @InjectRepository(PurchaseOrderLine)
    private readonly purchaseOrderLines: Repository<PurchaseOrderLine>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
    private readonly purchaseRequisitions: PurchaseRequisitionsService,
  ) {}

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

  async listForPurchaseOrder(purchaseOrderId: string, user: RequestUser) {
    const tenantId = this.requireTenant(user);
    const order = await this.purchaseOrders.findOne({
      where: { id: purchaseOrderId, tenantId },
    });
    if (!order) throw new NotFoundException('Purchase order not found');
    return this.commitments.find({
      where: { tenantId, purchaseOrderId },
      order: { createdAt: 'ASC' },
    });
  }

  async commitFromPurchaseOrder(
    purchaseOrderId: string,
    dto: CommitPurchaseOrderBudgetDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireTenant(user);
    const order = await this.purchaseOrders.findOne({
      where: { id: purchaseOrderId, tenantId },
    });
    if (!order) throw new NotFoundException('Purchase order not found');

    const existing = await this.commitments.find({
      where: { tenantId, purchaseOrderId },
      order: { createdAt: 'ASC' },
    });
    const batchKey = `purchase-order:${purchaseOrderId}:${dto.idempotencyKey}`;
    if (existing.length > 0) {
      if (
        existing.every((row) => row.idempotencyKey.startsWith(`${batchKey}:`))
      ) {
        return existing;
      }
      throw new ConflictException('Purchase order budget already committed');
    }

    const poLines = await this.purchaseOrderLines.find({
      where: { purchaseOrderId, tenantId },
      order: { lineNumber: 'ASC' },
    });
    if (poLines.length === 0) {
      throw new BadRequestException('Purchase order has no lines');
    }

    const lineRepo = this.dataSource.getRepository(PurchaseRequisitionLine);
    const amountsByPrLine = new Map<string, string>();
    const prIdByLine = new Map<string, string>();

    for (const row of poLines) {
      const prLine = await lineRepo.findOne({
        where: { id: row.purchaseRequisitionLineId, tenantId },
      });
      if (!prLine) {
        throw new BadRequestException('Purchase requisition line not found');
      }
      prIdByLine.set(
        row.purchaseRequisitionLineId,
        prLine.purchaseRequisitionId,
      );
      const prior =
        amountsByPrLine.get(row.purchaseRequisitionLineId) ?? '0.00';
      amountsByPrLine.set(
        row.purchaseRequisitionLineId,
        addMoney(prior, multiplyMoneyByRate(row.lineTotal, order.exchangeRate)),
      );
    }

    const byPr = new Map<
      string,
      { purchaseRequisitionLineId: string; amount: string }[]
    >();
    for (const [lineId, amount] of amountsByPrLine) {
      const prId = prIdByLine.get(lineId);
      if (!prId) continue;
      const bucket = byPr.get(prId) ?? [];
      bucket.push({ purchaseRequisitionLineId: lineId, amount });
      byPr.set(prId, bucket);
    }

    const allCreated: PoBudgetCommitment[] = [];
    const prIds = [...byPr.keys()];

    for (let i = 0; i < prIds.length; i += 1) {
      const prId = prIds[i];
      const lines = byPr.get(prId)!;
      const created = await this.commit(
        prId,
        {
          purchaseOrderReference: order.documentNumber,
          idempotencyKey: `${batchKey}:${prId}`,
          lines,
          finalize: Boolean(dto.finalize && i === prIds.length - 1),
        },
        user,
        { purchaseOrderId },
      );
      allCreated.push(...created);
    }

    if (!order.budgetCommittedAt) {
      order.budgetCommittedAt = new Date();
      await this.purchaseOrders.save(order);
    }

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'purchase_order.budget_committed',
      resourceType: 'purchase_order',
      resourceId: purchaseOrderId,
      metadata: {
        idempotencyKey: dto.idempotencyKey,
        commitmentCount: allCreated.length,
      },
    });

    return allCreated;
  }

  async commit(
    prId: string,
    dto: CommitPoBudgetDto,
    user: RequestUser,
    opts?: { purchaseOrderId?: string },
  ) {
    const tenantId = this.requireTenant(user);
    const prior = await this.commitments.find({
      where: { tenantId, idempotencyKey: dto.idempotencyKey },
      order: { createdAt: 'ASC' },
    });
    if (prior.length > 0) return prior;

    await this.purchaseRequisitions.refreshApprovalSync(prId, user);

    const amounts = new Map<string, string>();
    for (const line of dto.lines) {
      if (amounts.has(line.purchaseRequisitionLineId)) {
        throw new BadRequestException('Duplicate purchase requisition line');
      }
      const amount = parseMoney(line.amount);
      if (!isPositiveMoney(amount))
        throw new BadRequestException('Commit amount must be positive');
      amounts.set(line.purchaseRequisitionLineId, amount);
    }

    const saved = await this.dataSource.transaction(async (manager) => {
      const pr = await manager.getRepository(PurchaseRequisition).findOne({
        where: { id: prId, tenantId },
        ...this.writeLockOption(),
      });
      if (!pr) throw new NotFoundException('Purchase requisition not found');
      if (pr.status !== 'approved' && pr.status !== 'submitted') {
        throw new BadRequestException('Only approved PRs can be committed');
      }

      const committed = await manager.getRepository(PoBudgetCommitment).find({
        where: { tenantId, idempotencyKey: dto.idempotencyKey },
        order: { createdAt: 'ASC' },
      });
      if (committed.length > 0) return committed;

      const rows: { reservation: PrBudgetReservation; amount: string }[] = [];
      for (const [lineId, amount] of amounts) {
        const line = await manager
          .getRepository(PurchaseRequisitionLine)
          .findOne({
            where: { id: lineId, purchaseRequisitionId: pr.id, tenantId },
          });
        if (!line)
          throw new BadRequestException('Purchase requisition line not found');
        const reservation = await manager
          .getRepository(PrBudgetReservation)
          .findOne({
            where: { purchaseRequisitionLineId: line.id, tenantId },
            order: { createdAt: 'DESC' },
            ...this.writeLockOption(),
          });
        if (!reservation)
          throw new ConflictException('PR line has no budget reservation');
        rows.push({ reservation, amount });
      }
      rows.sort((a, b) =>
        a.reservation.budgetAccountId.localeCompare(
          b.reservation.budgetAccountId,
        ),
      );

      const created: PoBudgetCommitment[] = [];
      for (const row of rows) {
        created.push(
          await this.applyLine(
            manager,
            tenantId,
            pr.id,
            dto,
            row.reservation,
            row.amount,
            user,
            opts,
          ),
        );
      }
      if (dto.finalize)
        await this.releaseRemainder(
          manager,
          tenantId,
          pr.id,
          dto.idempotencyKey,
          user,
        );
      return created;
    });

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'po_budget.committed',
      resourceType: 'purchase_requisition',
      resourceId: prId,
      metadata: {
        purchaseOrderReference: dto.purchaseOrderReference,
        idempotencyKey: dto.idempotencyKey,
        finalize: dto.finalize ?? false,
      },
    });
    return saved;
  }

  async consume(
    prId: string,
    commitmentId: string,
    dto: ConsumeBudgetDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireTenant(user);
    const prior = await this.dataSource
      .getRepository(BudgetConsumption)
      .findOne({
        where: { tenantId, idempotencyKey: dto.idempotencyKey },
      });
    if (prior) return prior;

    const amount = parseMoney(dto.amount);
    if (!isPositiveMoney(amount)) {
      throw new BadRequestException('Consumption amount must be positive');
    }

    const saved = await this.dataSource.transaction(async (manager) => {
      const commitment = await manager
        .getRepository(PoBudgetCommitment)
        .findOne({
          where: { id: commitmentId, purchaseRequisitionId: prId, tenantId },
          ...this.writeLockOption(),
        });
      if (!commitment)
        throw new NotFoundException('PO budget commitment not found');

      const existing = await manager.getRepository(BudgetConsumption).findOne({
        where: { tenantId, idempotencyKey: dto.idempotencyKey },
      });
      if (existing) return existing;

      const consumed = asMoney(commitment.consumedAmount);
      const eligible =
        dto.kind === 'consume'
          ? openCommitmentAmount(
              asMoney(commitment.amount),
              consumed,
              asMoney(commitment.releasedAmount),
            )
          : consumed;
      if (compareMoney(amount, eligible) > 0) {
        throw new ConflictException(
          dto.kind === 'consume'
            ? 'Consumption exceeds open commitment'
            : 'Reversal exceeds consumed amount',
        );
      }

      const accountRepo = manager.getRepository(BudgetAccount);
      const account = await accountRepo.findOne({
        where: { id: commitment.budgetAccountId, tenantId },
        ...this.writeLockOption(),
      });
      if (!account) throw new ConflictException('Budget account not found');

      const balances = applyConsumptionBalances(
        asMoney(account.committedAmount),
        asMoney(account.consumedAmount),
        amount,
        dto.kind,
      );
      account.committedAmount = balances.committedAmount;
      account.consumedAmount = balances.consumedAmount;
      await accountRepo.save(account);

      commitment.consumedAmount =
        dto.kind === 'consume'
          ? addMoney(consumed, amount)
          : subMoney(consumed, amount);
      await manager.getRepository(PoBudgetCommitment).save(commitment);

      const repo = manager.getRepository(BudgetConsumption);
      const consumption = await repo.save(
        repo.create({
          tenantId,
          poBudgetCommitmentId: commitment.id,
          budgetAccountId: commitment.budgetAccountId,
          kind: dto.kind,
          amount,
          sourceReference: dto.sourceReference.trim(),
          idempotencyKey: dto.idempotencyKey,
        }),
      );
      await appendBudgetLedger(manager, account, {
        eventType: dto.kind,
        eventKey: `consumption:${dto.idempotencyKey}`,
        sourceType: 'budget_consumption',
        sourceId: consumption.id,
        deltas:
          dto.kind === 'consume'
            ? { committed: `-${amount}`, consumed: amount }
            : { committed: amount, consumed: `-${amount}` },
        userId: user.sub,
      });
      return consumption;
    });

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: `budget.${dto.kind === 'consume' ? 'consumed' : 'consumption_reversed'}`,
      resourceType: 'po_budget_commitment',
      resourceId: commitmentId,
      metadata: {
        amount,
        sourceReference: dto.sourceReference,
        idempotencyKey: dto.idempotencyKey,
      },
    });
    return saved;
  }

  async release(
    prId: string,
    commitmentId: string,
    dto: ReleaseBudgetDto,
    user: RequestUser,
  ) {
    const tenantId = this.requireTenant(user);
    const repo = this.dataSource.getRepository(BudgetRelease);
    const prior = await repo.findOne({
      where: { tenantId, idempotencyKey: dto.idempotencyKey },
    });
    if (prior) return prior;

    const amount = parseMoney(dto.amount);
    if (!isPositiveMoney(amount)) {
      throw new BadRequestException('Release amount must be positive');
    }

    const saved = await this.dataSource.transaction(async (manager) => {
      const commitment = await manager
        .getRepository(PoBudgetCommitment)
        .findOne({
          where: { id: commitmentId, purchaseRequisitionId: prId, tenantId },
          ...this.writeLockOption(),
        });
      if (!commitment)
        throw new NotFoundException('PO budget commitment not found');

      const releaseRepo = manager.getRepository(BudgetRelease);
      const existing = await releaseRepo.findOne({
        where: { tenantId, idempotencyKey: dto.idempotencyKey },
      });
      if (existing) return existing;

      const eligible = openCommitmentAmount(
        asMoney(commitment.amount),
        asMoney(commitment.consumedAmount),
        asMoney(commitment.releasedAmount),
      );
      if (compareMoney(amount, eligible) > 0) {
        throw new ConflictException('Release exceeds open commitment');
      }

      const accountRepo = manager.getRepository(BudgetAccount);
      const account = await accountRepo.findOne({
        where: { id: commitment.budgetAccountId, tenantId },
        ...this.writeLockOption(),
      });
      if (!account) throw new ConflictException('Budget account not found');
      account.committedAmount = subMoney(
        asMoney(account.committedAmount),
        amount,
      );
      await accountRepo.save(account);

      commitment.releasedAmount = addMoney(
        asMoney(commitment.releasedAmount),
        amount,
      );
      await manager.getRepository(PoBudgetCommitment).save(commitment);

      const release = await releaseRepo.save(
        releaseRepo.create({
          tenantId,
          poBudgetCommitmentId: commitment.id,
          budgetAccountId: commitment.budgetAccountId,
          amount,
          reason: dto.reason.trim(),
          idempotencyKey: dto.idempotencyKey,
        }),
      );
      await appendBudgetLedger(manager, account, {
        eventType: 'release',
        eventKey: `commitment-release:${dto.idempotencyKey}`,
        sourceType: 'budget_release',
        sourceId: release.id,
        deltas: { committed: `-${amount}` },
        userId: user.sub,
      });
      return release;
    });

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'budget.commitment_released',
      resourceType: 'po_budget_commitment',
      resourceId: commitmentId,
      metadata: {
        amount,
        reason: dto.reason,
        idempotencyKey: dto.idempotencyKey,
      },
    });
    return saved;
  }

  async releaseOpenForPurchaseOrder(
    purchaseOrderId: string,
    params: { reason: string; idempotencyKey: string },
    user: RequestUser,
    manager?: EntityManager,
  ): Promise<BudgetRelease[]> {
    const tenantId = this.requireTenant(user);
    const run = async (em: EntityManager) => {
      const commitments = await em.getRepository(PoBudgetCommitment).find({
        where: { tenantId, purchaseOrderId },
        order: { createdAt: 'ASC' },
      });
      const releases: BudgetRelease[] = [];
      for (const commitment of commitments) {
        const releaseKey = `${params.idempotencyKey}:${commitment.id}`;
        const row = await this.releaseCommitmentOpenInTransaction(
          em,
          tenantId,
          commitment,
          releaseKey,
          params.reason,
          user.sub,
        );
        if (row) releases.push(row);
      }
      return releases;
    };
    if (manager) return run(manager);
    return this.dataSource.transaction(run);
  }

  async releaseReductionForPurchaseOrder(
    purchaseOrderId: string,
    params: {
      reductionAmount: string;
      reason: string;
      idempotencyKey: string;
    },
    user: RequestUser,
    manager?: EntityManager,
  ): Promise<BudgetRelease[]> {
    const tenantId = this.requireTenant(user);
    let remaining = asMoney(params.reductionAmount);
    if (compareMoney(remaining, '0.00') <= 0) return [];

    const run = async (em: EntityManager) => {
      const commitments = await em.getRepository(PoBudgetCommitment).find({
        where: { tenantId, purchaseOrderId },
        order: { createdAt: 'ASC' },
      });
      const releases: BudgetRelease[] = [];
      for (const commitment of commitments) {
        if (compareMoney(remaining, '0.00') <= 0) break;
        const eligible = openCommitmentAmount(
          asMoney(commitment.amount),
          asMoney(commitment.consumedAmount),
          asMoney(commitment.releasedAmount),
        );
        if (compareMoney(eligible, '0.00') <= 0) continue;
        const slice =
          compareMoney(eligible, remaining) < 0 ? eligible : remaining;
        const releaseKey = `${params.idempotencyKey}:${commitment.id}`;
        const row = await this.releaseCommitmentAmountInTransaction(
          em,
          tenantId,
          commitment,
          slice,
          releaseKey,
          params.reason,
          user.sub,
        );
        if (row) {
          releases.push(row);
          remaining = subMoney(remaining, slice);
        }
      }
      if (compareMoney(remaining, '0.00') > 0) {
        throw new ConflictException(
          'Amendment reduction exceeds open PO commitment',
        );
      }
      return releases;
    };
    if (manager) return run(manager);
    return this.dataSource.transaction(run);
  }

  private async releaseCommitmentOpenInTransaction(
    manager: EntityManager,
    tenantId: string,
    commitment: PoBudgetCommitment,
    idempotencyKey: string,
    reason: string,
    actorUserId: string,
  ): Promise<BudgetRelease | null> {
    const eligible = openCommitmentAmount(
      asMoney(commitment.amount),
      asMoney(commitment.consumedAmount),
      asMoney(commitment.releasedAmount),
    );
    if (compareMoney(eligible, '0.00') <= 0) return null;
    return this.releaseCommitmentAmountInTransaction(
      manager,
      tenantId,
      commitment,
      eligible,
      idempotencyKey,
      reason,
      actorUserId,
    );
  }

  private async releaseCommitmentAmountInTransaction(
    manager: EntityManager,
    tenantId: string,
    commitment: PoBudgetCommitment,
    amount: string,
    idempotencyKey: string,
    reason: string,
    actorUserId: string,
  ): Promise<BudgetRelease | null> {
    const releaseRepo = manager.getRepository(BudgetRelease);
    const existing = await releaseRepo.findOne({
      where: { tenantId, idempotencyKey },
    });
    if (existing) return existing;

    const releaseAmount = parseMoney(amount);
    if (!isPositiveMoney(releaseAmount)) return null;

    const fresh = await manager.getRepository(PoBudgetCommitment).findOne({
      where: { id: commitment.id, tenantId },
      ...this.writeLockOption(),
    });
    if (!fresh) return null;

    const eligible = openCommitmentAmount(
      asMoney(fresh.amount),
      asMoney(fresh.consumedAmount),
      asMoney(fresh.releasedAmount),
    );
    if (compareMoney(releaseAmount, eligible) > 0) {
      throw new ConflictException('Release exceeds open commitment');
    }

    const accountRepo = manager.getRepository(BudgetAccount);
    const account = await accountRepo.findOne({
      where: { id: fresh.budgetAccountId, tenantId },
      ...this.writeLockOption(),
    });
    if (!account) throw new ConflictException('Budget account not found');
    account.committedAmount = subMoney(
      asMoney(account.committedAmount),
      releaseAmount,
    );
    await accountRepo.save(account);

    fresh.releasedAmount = addMoney(
      asMoney(fresh.releasedAmount),
      releaseAmount,
    );
    await manager.getRepository(PoBudgetCommitment).save(fresh);

    const release = await releaseRepo.save(
      releaseRepo.create({
        tenantId,
        poBudgetCommitmentId: fresh.id,
        budgetAccountId: fresh.budgetAccountId,
        amount: releaseAmount,
        reason: reason.trim(),
        idempotencyKey,
      }),
    );
    await appendBudgetLedger(manager, account, {
      eventType: 'release',
      eventKey: `commitment-release:${idempotencyKey}`,
      sourceType: 'budget_release',
      sourceId: release.id,
      deltas: { committed: `-${releaseAmount}` },
      userId: actorUserId,
    });
    return release;
  }

  private async applyLine(
    manager: EntityManager,
    tenantId: string,
    prId: string,
    dto: CommitPoBudgetDto,
    reservation: PrBudgetReservation,
    amount: string,
    user: RequestUser,
    opts?: { purchaseOrderId?: string },
  ): Promise<PoBudgetCommitment> {
    const accountRepo = manager.getRepository(BudgetAccount);
    const account = await accountRepo.findOne({
      where: { id: reservation.budgetAccountId, tenantId },
      ...this.writeLockOption(),
    });
    if (!account || account.status !== 'active') {
      throw new BadRequestException('Budget account not found or inactive');
    }

    const split = splitCommitAmount(
      amount,
      asMoney(reservation.amount),
      asMoney(reservation.committedAmount),
    );
    if (compareMoney(split.extraAmount, '0.00') > 0) {
      const check = canReserveAmount({
        additionalReserve: split.extraAmount,
        snapshot: snapshotFromBalances(account),
        overspendPolicy: account.overspendPolicy,
      });
      if (!check.allowed)
        throw new ConflictException('Insufficient budget for PO commitment');
    }

    const balances = applyCommitBalances(
      asMoney(account.reservedAmount),
      asMoney(account.committedAmount),
      amount,
      split.reservedApplied,
    );
    account.reservedAmount = balances.reservedAmount;
    account.committedAmount = balances.committedAmount;
    await accountRepo.save(account);

    reservation.committedAmount = addMoney(
      asMoney(reservation.committedAmount),
      split.reservedApplied,
    );
    if (
      compareMoney(reservation.committedAmount, asMoney(reservation.amount)) ===
      0
    ) {
      reservation.status = 'released';
      reservation.releaseReason = 'commit';
      reservation.releasedAt = new Date();
    }
    await manager.getRepository(PrBudgetReservation).save(reservation);

    const lineRepo = manager.getRepository(PurchaseRequisitionLine);
    const prLine = await lineRepo.findOne({
      where: { id: reservation.purchaseRequisitionLineId, tenantId },
    });
    if (prLine) {
      prLine.orderedAmount = addMoney(asMoney(prLine.orderedAmount), amount);
      prLine.committedAmount = addMoney(
        asMoney(prLine.committedAmount),
        split.reservedApplied,
      );
      await lineRepo.save(prLine);
    }

    const repo = manager.getRepository(PoBudgetCommitment);
    const commitment = await repo.save(
      repo.create({
        tenantId,
        purchaseRequisitionId: prId,
        purchaseRequisitionLineId: reservation.purchaseRequisitionLineId,
        budgetAccountId: reservation.budgetAccountId,
        purchaseOrderReference: dto.purchaseOrderReference.trim(),
        amount,
        reservedAmountApplied: split.reservedApplied,
        idempotencyKey: dto.idempotencyKey,
        purchaseOrderId: opts?.purchaseOrderId ?? null,
      }),
    );
    await appendBudgetLedger(manager, account, {
      eventType: 'commit',
      eventKey: `commit:${dto.idempotencyKey}:${reservation.purchaseRequisitionLineId}`,
      sourceType: 'po_budget_commitment',
      sourceId: commitment.id,
      deltas: { reserved: `-${split.reservedApplied}`, committed: amount },
      userId: user.sub,
    });
    return commitment;
  }

  private async releaseRemainder(
    manager: EntityManager,
    tenantId: string,
    prId: string,
    idempotencyKey: string,
    user: RequestUser,
  ): Promise<void> {
    const reservations = await manager.getRepository(PrBudgetReservation).find({
      where: { tenantId, purchaseRequisitionId: prId, status: 'active' },
      order: { budgetAccountId: 'ASC' },
    });
    for (const reservation of reservations) {
      const remainder = subMoney(
        asMoney(reservation.amount),
        asMoney(reservation.committedAmount),
      );
      const accountRepo = manager.getRepository(BudgetAccount);
      const account = await accountRepo.findOne({
        where: { id: reservation.budgetAccountId, tenantId },
        ...this.writeLockOption(),
      });
      if (!account) throw new ConflictException('Budget account not found');
      account.reservedAmount = subMoney(
        asMoney(account.reservedAmount),
        remainder,
      );
      await accountRepo.save(account);
      await appendBudgetLedger(manager, account, {
        eventType: 'release',
        eventKey: `commit-finalize:${idempotencyKey}:${reservation.id}`,
        sourceType: 'pr_budget_reservation',
        sourceId: reservation.id,
        deltas: { reserved: `-${remainder}` },
        userId: user.sub,
      });
      reservation.status = 'released';
      reservation.releaseReason = 'commit';
      reservation.releasedAt = new Date();
      await manager.getRepository(PrBudgetReservation).save(reservation);
    }
  }
}
