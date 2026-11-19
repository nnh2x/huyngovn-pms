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
  compareMoney,
  isPositiveMoney,
  parseMoney,
  subMoney,
} from '../../common/money';
import { BudgetAccount } from '../../database/entities/budget-account.entity';
import { BudgetAdjustmentLedgerEntry } from '../../database/entities/budget-adjustment-ledger-entry.entity';
import { BudgetAdjustmentRequest } from '../../database/entities/budget-adjustment-request.entity';
import { BudgetLedgerEntry } from '../../database/entities/budget-ledger-entry.entity';
import { FiscalPeriod } from '../../database/entities/fiscal-period.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import {
  canApplyDecrease,
  requiresAdjustmentApproval,
} from './adjustment-rules';
import type { AllocateBudgetAccountDto } from './dto/allocate-budget-account.dto';
import type { CreateBudgetAdjustmentDto } from './dto/create-budget-adjustment.dto';
import { appendBudgetLedger } from '../budget-ledger/budget-ledger';

@Injectable()
export class BudgetAllocationService {
  constructor(
    @InjectRepository(BudgetAccount)
    private readonly accounts: Repository<BudgetAccount>,
    @InjectRepository(BudgetAdjustmentRequest)
    private readonly adjustments: Repository<BudgetAdjustmentRequest>,
    @InjectRepository(BudgetAdjustmentLedgerEntry)
    private readonly ledger: Repository<BudgetAdjustmentLedgerEntry>,
    @InjectRepository(BudgetLedgerEntry)
    private readonly budgetLedger: Repository<BudgetLedgerEntry>,
    @InjectRepository(FiscalPeriod)
    private readonly fiscalPeriods: Repository<FiscalPeriod>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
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

  async allocate(
    budgetAccountId: string,
    dto: AllocateBudgetAccountDto,
    user: RequestUser,
  ): Promise<BudgetAccount> {
    const tenantId = this.requireTenant(user);
    const amount = parseMoney(dto.amount);
    if (!isPositiveMoney(amount)) {
      throw new BadRequestException('Allocation amount must be positive');
    }

    return this.dataSource.transaction(async (manager) => {
      const accountRepo = manager.getRepository(BudgetAccount);
      const ledgerRepo = manager.getRepository(BudgetAdjustmentLedgerEntry);

      const account = await accountRepo.findOne({
        where: { id: budgetAccountId, tenantId },
        ...this.writeLockOption(),
      });
      if (!account) throw new NotFoundException('Budget account not found');
      if (account.status !== 'active') {
        throw new BadRequestException('Budget account is inactive');
      }

      await this.assertPeriodOpen(account.fiscalPeriodId, tenantId, manager);

      if (compareMoney(asMoney(account.allocatedAmount), '0.00') !== 0) {
        throw new ConflictException(
          'Budget account already allocated; use an adjustment instead',
        );
      }

      account.allocatedAmount = amount;
      const saved = await accountRepo.save(account);

      await ledgerRepo.save(
        ledgerRepo.create({
          tenantId,
          budgetAccountId: saved.id,
          adjustmentRequestId: null,
          entryType: 'initial_allocation',
          amountDelta: amount,
          balanceAfter: amount,
          createdByUserId: user.sub,
        }),
      );
      await appendBudgetLedger(manager, saved, {
        eventType: 'allocate',
        eventKey: `allocate:${saved.id}`,
        sourceType: 'budget_account',
        sourceId: saved.id,
        deltas: { allocated: amount },
        userId: user.sub,
      });

      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'budget_account.allocated',
        resourceType: 'budget_account',
        resourceId: saved.id,
        metadata: { amount, idempotencyKey: dto.idempotencyKey ?? null },
      });

      return saved;
    });
  }

  async createAdjustment(
    dto: CreateBudgetAdjustmentDto,
    user: RequestUser,
  ): Promise<BudgetAdjustmentRequest> {
    const tenantId = this.requireTenant(user);
    const amount = parseMoney(dto.amount);
    if (!isPositiveMoney(amount)) {
      throw new BadRequestException('Adjustment amount must be positive');
    }

    this.validateKindAccounts(dto);

    if (dto.idempotencyKey) {
      const existing = await this.adjustments.findOne({
        where: { tenantId, idempotencyKey: dto.idempotencyKey },
      });
      if (existing) return existing;
    }

    const accountIds = [
      dto.sourceBudgetAccountId,
      dto.targetBudgetAccountId,
    ].filter(Boolean) as string[];

    const rows = await this.accounts.find({
      where: accountIds.map((id) => ({ id, tenantId })),
    });
    if (rows.length !== accountIds.length) {
      throw new BadRequestException('Budget account not found in tenant');
    }
    const byId = new Map(rows.map((r) => [r.id, r]));

    for (const acc of rows) {
      if (acc.status !== 'active') {
        throw new BadRequestException('Budget account is inactive');
      }
      await this.assertPeriodOpen(acc.fiscalPeriodId, tenantId);
    }

    if (dto.kind === 'transfer') {
      const source = byId.get(dto.sourceBudgetAccountId!)!;
      const target = byId.get(dto.targetBudgetAccountId!)!;
      if (source.fiscalPeriodId !== target.fiscalPeriodId) {
        throw new BadRequestException(
          'Transfer accounts must share fiscal period',
        );
      }
      const decreaseCheck = canApplyDecrease({
        allocatedAmount: asMoney(source.allocatedAmount),
        decreaseAmount: amount,
        overspendPolicy: source.overspendPolicy,
      });
      if (!decreaseCheck.allowed) {
        throw new BadRequestException('Insufficient allocated budget');
      }
    }

    if (dto.kind === 'decrease') {
      const source = byId.get(dto.sourceBudgetAccountId!)!;
      const decreaseCheck = canApplyDecrease({
        allocatedAmount: asMoney(source.allocatedAmount),
        decreaseAmount: amount,
        overspendPolicy: source.overspendPolicy,
      });
      if (!decreaseCheck.allowed) {
        throw new BadRequestException('Insufficient allocated budget');
      }
    }

    const primary = dto.targetBudgetAccountId ?? dto.sourceBudgetAccountId!;
    let needsApproval = requiresAdjustmentApproval({
      kind: dto.kind,
      amount,
      approvalThresholdAmount: byId.get(primary)!.approvalThresholdAmount,
    });

    if (dto.kind === 'decrease' || dto.kind === 'transfer') {
      const source = byId.get(dto.sourceBudgetAccountId!)!;
      const decreaseCheck = canApplyDecrease({
        allocatedAmount: asMoney(source.allocatedAmount),
        decreaseAmount: amount,
        overspendPolicy: source.overspendPolicy,
      });
      needsApproval = needsApproval || decreaseCheck.needsApproval;
    }

    if (dto.kind === 'increase') {
      const target = byId.get(dto.targetBudgetAccountId!)!;
      needsApproval =
        needsApproval ||
        requiresAdjustmentApproval({
          kind: 'increase',
          amount,
          approvalThresholdAmount: target.approvalThresholdAmount,
        });
    }

    const row = this.adjustments.create({
      tenantId,
      kind: dto.kind,
      sourceBudgetAccountId: dto.sourceBudgetAccountId ?? null,
      targetBudgetAccountId: dto.targetBudgetAccountId ?? null,
      amount,
      status: 'pending_approval',
      reason: dto.reason?.trim() ?? null,
      idempotencyKey: dto.idempotencyKey?.trim() ?? null,
      createdByUserId: user.sub,
    });

    const saved = await this.adjustments.save(row);

    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'budget_adjustment.created',
      resourceType: 'budget_adjustment',
      resourceId: saved.id,
      metadata: { kind: dto.kind, amount, needsApproval },
    });

    return saved;
  }

  async listAdjustments(
    user: RequestUser,
    status?: BudgetAdjustmentRequest['status'],
  ): Promise<BudgetAdjustmentRequest[]> {
    const tenantId = this.requireTenant(user);
    return this.adjustments.find({
      where: { tenantId, ...(status ? { status } : {}) },
      order: { createdAt: 'DESC' },
    });
  }

  async approveAdjustment(
    id: string,
    user: RequestUser,
  ): Promise<BudgetAdjustmentRequest> {
    const tenantId = this.requireTenant(user);

    return this.dataSource.transaction(async (manager) => {
      const adjRepo = manager.getRepository(BudgetAdjustmentRequest);
      const accountRepo = manager.getRepository(BudgetAccount);
      const ledgerRepo = manager.getRepository(BudgetAdjustmentLedgerEntry);

      const adj = await adjRepo.findOne({
        where: { id, tenantId },
        ...this.writeLockOption(),
      });
      if (!adj) throw new NotFoundException('Adjustment not found');
      if (adj.status !== 'pending_approval') {
        throw new BadRequestException('Adjustment is not pending approval');
      }

      const amount = parseMoney(adj.amount);

      if (adj.kind === 'increase') {
        const target = await this.lockAccount(
          accountRepo,
          adj.targetBudgetAccountId!,
          tenantId,
        );
        await this.assertPeriodOpen(target.fiscalPeriodId, tenantId, manager);
        const balance = addMoney(asMoney(target.allocatedAmount), amount);
        target.allocatedAmount = balance;
        await accountRepo.save(target);
        await ledgerRepo.save(
          ledgerRepo.create({
            tenantId,
            budgetAccountId: target.id,
            adjustmentRequestId: adj.id,
            entryType: 'increase',
            amountDelta: amount,
            balanceAfter: balance,
            createdByUserId: user.sub,
          }),
        );
        await appendBudgetLedger(manager, target, {
          eventType: 'allocate',
          eventKey: `adjustment:${adj.id}:${target.id}`,
          sourceType: 'budget_adjustment',
          sourceId: adj.id,
          deltas: { allocated: amount },
          userId: user.sub,
        });
      } else if (adj.kind === 'decrease') {
        const source = await this.lockAccount(
          accountRepo,
          adj.sourceBudgetAccountId!,
          tenantId,
        );
        await this.assertPeriodOpen(source.fiscalPeriodId, tenantId, manager);
        const check = canApplyDecrease({
          allocatedAmount: asMoney(source.allocatedAmount),
          decreaseAmount: amount,
          overspendPolicy: source.overspendPolicy,
        });
        if (!check.allowed) {
          throw new BadRequestException('Insufficient allocated budget');
        }
        const balance = subMoney(asMoney(source.allocatedAmount), amount);
        source.allocatedAmount = balance;
        await accountRepo.save(source);
        await ledgerRepo.save(
          ledgerRepo.create({
            tenantId,
            budgetAccountId: source.id,
            adjustmentRequestId: adj.id,
            entryType: 'decrease',
            amountDelta: `-${amount}`,
            balanceAfter: balance,
            createdByUserId: user.sub,
          }),
        );
        await appendBudgetLedger(manager, source, {
          eventType: 'allocate',
          eventKey: `adjustment:${adj.id}:${source.id}`,
          sourceType: 'budget_adjustment',
          sourceId: adj.id,
          deltas: { allocated: `-${amount}` },
          userId: user.sub,
        });
      } else {
        const source = await this.lockAccount(
          accountRepo,
          adj.sourceBudgetAccountId!,
          tenantId,
        );
        const target = await this.lockAccount(
          accountRepo,
          adj.targetBudgetAccountId!,
          tenantId,
        );
        if (source.fiscalPeriodId !== target.fiscalPeriodId) {
          throw new BadRequestException(
            'Transfer accounts must share fiscal period',
          );
        }
        await this.assertPeriodOpen(source.fiscalPeriodId, tenantId, manager);
        const check = canApplyDecrease({
          allocatedAmount: asMoney(source.allocatedAmount),
          decreaseAmount: amount,
          overspendPolicy: source.overspendPolicy,
        });
        if (!check.allowed) {
          throw new BadRequestException('Insufficient allocated budget');
        }
        const sourceBalance = subMoney(asMoney(source.allocatedAmount), amount);
        const targetBalance = addMoney(asMoney(target.allocatedAmount), amount);
        source.allocatedAmount = sourceBalance;
        target.allocatedAmount = targetBalance;
        await accountRepo.save(source);
        await accountRepo.save(target);
        await ledgerRepo.save(
          ledgerRepo.create({
            tenantId,
            budgetAccountId: source.id,
            adjustmentRequestId: adj.id,
            entryType: 'transfer_out',
            amountDelta: `-${amount}`,
            balanceAfter: sourceBalance,
            createdByUserId: user.sub,
          }),
        );
        await ledgerRepo.save(
          ledgerRepo.create({
            tenantId,
            budgetAccountId: target.id,
            adjustmentRequestId: adj.id,
            entryType: 'transfer_in',
            amountDelta: amount,
            balanceAfter: targetBalance,
            createdByUserId: user.sub,
          }),
        );
        await appendBudgetLedger(manager, source, {
          eventType: 'allocate',
          eventKey: `adjustment:${adj.id}:${source.id}`,
          sourceType: 'budget_adjustment',
          sourceId: adj.id,
          deltas: { allocated: `-${amount}` },
          userId: user.sub,
        });
        await appendBudgetLedger(manager, target, {
          eventType: 'allocate',
          eventKey: `adjustment:${adj.id}:${target.id}`,
          sourceType: 'budget_adjustment',
          sourceId: adj.id,
          deltas: { allocated: amount },
          userId: user.sub,
        });
      }

      adj.status = 'approved';
      adj.decidedByUserId = user.sub;
      adj.decidedAt = new Date();
      const saved = await adjRepo.save(adj);

      await this.audit.log({
        tenantId,
        actorUserId: user.sub,
        action: 'budget_adjustment.approved',
        resourceType: 'budget_adjustment',
        resourceId: saved.id,
      });

      return saved;
    });
  }

  async rejectAdjustment(
    id: string,
    user: RequestUser,
    reason?: string,
  ): Promise<BudgetAdjustmentRequest> {
    const tenantId = this.requireTenant(user);

    const adj = await this.adjustments.findOne({ where: { id, tenantId } });
    if (!adj) throw new NotFoundException('Adjustment not found');
    if (adj.status !== 'pending_approval') {
      throw new BadRequestException('Adjustment is not pending approval');
    }
    adj.status = 'rejected';
    adj.decidedByUserId = user.sub;
    adj.decidedAt = new Date();
    if (reason?.trim()) adj.reason = reason.trim();

    const saved = await this.adjustments.save(adj);
    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'budget_adjustment.rejected',
      resourceType: 'budget_adjustment',
      resourceId: saved.id,
    });
    return saved;
  }

  async listLedger(
    budgetAccountId: string,
    user: RequestUser,
  ): Promise<BudgetLedgerEntry[]> {
    const tenantId = this.requireTenant(user);
    const account = await this.accounts.findOne({
      where: { id: budgetAccountId, tenantId },
    });
    if (!account) throw new NotFoundException('Budget account not found');
    return this.budgetLedger.find({
      where: { tenantId, budgetAccountId: account.id },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
  }

  private validateKindAccounts(dto: CreateBudgetAdjustmentDto): void {
    if (dto.kind === 'increase' && !dto.targetBudgetAccountId) {
      throw new BadRequestException(
        'targetBudgetAccountId required for increase',
      );
    }
    if (dto.kind === 'decrease' && !dto.sourceBudgetAccountId) {
      throw new BadRequestException(
        'sourceBudgetAccountId required for decrease',
      );
    }
    if (
      dto.kind === 'transfer' &&
      (!dto.sourceBudgetAccountId || !dto.targetBudgetAccountId)
    ) {
      throw new BadRequestException(
        'source and target budget accounts required for transfer',
      );
    }
    if (
      dto.kind === 'transfer' &&
      dto.sourceBudgetAccountId === dto.targetBudgetAccountId
    ) {
      throw new BadRequestException('Transfer source and target must differ');
    }
  }

  private async lockAccount(
    repo: Repository<BudgetAccount>,
    id: string,
    tenantId: string,
  ): Promise<BudgetAccount> {
    const row = await repo.findOne({
      where: { id, tenantId },
      ...this.writeLockOption(),
    });
    if (!row) throw new NotFoundException('Budget account not found');
    if (row.status !== 'active')
      throw new BadRequestException('Budget account is inactive');
    return row;
  }

  private async assertPeriodOpen(
    fiscalPeriodId: string,
    tenantId: string,
    manager?: EntityManager,
  ): Promise<void> {
    const repo = manager
      ? manager.getRepository(FiscalPeriod)
      : this.fiscalPeriods;
    const period = await repo.findOne({
      where: { id: fiscalPeriodId },
      relations: { fiscalYear: true },
    });
    if (!period?.fiscalYear || period.fiscalYear.tenantId !== tenantId) {
      throw new BadRequestException('Fiscal period not found in tenant');
    }
    if (period.fiscalYear.status === 'closed') {
      throw new BadRequestException('Fiscal year is closed');
    }
    if (period.status === 'closed') {
      throw new BadRequestException('Fiscal period is closed');
    }
  }
}
