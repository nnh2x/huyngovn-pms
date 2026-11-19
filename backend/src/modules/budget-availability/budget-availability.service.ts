import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { asMoney, isPositiveMoney, parseMoney } from '../../common/money';
import { BudgetAccount } from '../../database/entities/budget-account.entity';
import { BudgetCommitment } from '../../database/entities/budget-commitment.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import {
  aggregateRequestedByAccount,
  canReserveAgainstAvailable,
  computeAvailability,
  evaluateLineSufficiency,
  type BudgetAvailabilitySnapshot,
} from './compute-availability';
import type { CheckBudgetAvailabilityDto } from './dto/check-budget-availability.dto';

export type BudgetAvailabilityLineResult = {
  lineKey: string | null;
  budgetAccountId: string;
  requestedAmount: string;
  sufficient: boolean;
  needsApproval: boolean;
  warning: boolean;
  overspendPolicy: BudgetAccount['overspendPolicy'];
  availability: BudgetAvailabilitySnapshot;
};

export type BudgetAvailabilityCheckResult = {
  mode: 'dry_run' | 'reserve';
  lines: BudgetAvailabilityLineResult[];
  allSufficient: boolean;
  needsApproval: boolean;
  hasWarnings: boolean;
  reservations: BudgetCommitment[];
};

@Injectable()
export class BudgetAvailabilityService {
  constructor(
    @InjectRepository(BudgetAccount)
    private readonly accounts: Repository<BudgetAccount>,
    @InjectRepository(BudgetCommitment)
    private readonly commitments: Repository<BudgetCommitment>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  private writeLockOption():
    | { lock: { mode: 'pessimistic_write' } }
    | Record<string, never> {
    return this.dataSource.options.type === 'postgres'
      ? { lock: { mode: 'pessimistic_write' } }
      : {};
  }

  private requireTenant(user: RequestUser): string {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  async getForAccount(
    budgetAccountId: string,
    user: RequestUser,
  ): Promise<BudgetAvailabilitySnapshot & { budgetAccountId: string }> {
    const tenantId = this.requireTenant(user);
    const account = await this.accounts.findOne({
      where: { id: budgetAccountId, tenantId },
    });
    if (!account) throw new NotFoundException('Budget account not found');
    const availability = await this.snapshotForAccount(account);
    return { budgetAccountId: account.id, ...availability };
  }

  async check(
    dto: CheckBudgetAvailabilityDto,
    user: RequestUser,
  ): Promise<BudgetAvailabilityCheckResult> {
    const tenantId = this.requireTenant(user);
    const mode = dto.mode ?? 'dry_run';

    for (const line of dto.lines) {
      parseMoney(line.amount);
      if (!isPositiveMoney(line.amount)) {
        throw new BadRequestException('Line amount must be positive');
      }
    }

    if (dto.idempotencyKey && mode === 'reserve') {
      const existing = await this.commitments.find({
        where: { tenantId, checkRequestKey: dto.idempotencyKey },
        order: { createdAt: 'ASC' },
      });
      if (existing.length > 0) {
        return this.resultFromExistingReservations(dto, existing, tenantId, mode);
      }
    }

    const accountIds = [...new Set(dto.lines.map((l) => l.budgetAccountId))].sort();

    const run = async (manager: EntityManager) => {
      const accountRepo = manager.getRepository(BudgetAccount);
      const commitmentRepo = manager.getRepository(BudgetCommitment);

      const locked: BudgetAccount[] = [];
      for (const id of accountIds) {
        locked.push(await this.lockAccount(accountRepo, id, tenantId));
      }

      const availabilityByAccount = new Map<string, BudgetAvailabilitySnapshot>();
      for (const account of locked) {
        availabilityByAccount.set(
          account.id,
          await this.snapshotForAccount(account, manager),
        );
      }

      const lines: BudgetAvailabilityLineResult[] = dto.lines.map((line) => {
        const account = locked.find((a) => a.id === line.budgetAccountId);
        if (!account) throw new BadRequestException('Budget account not found in tenant');
        const availability = availabilityByAccount.get(account.id)!;
        const requestedAmount = parseMoney(line.amount);
        const verdict = evaluateLineSufficiency({
          requestedAmount,
          snapshot: availability,
          overspendPolicy: account.overspendPolicy,
        });
        return {
          lineKey: line.lineKey ?? null,
          budgetAccountId: account.id,
          requestedAmount,
          sufficient: verdict.sufficient,
          needsApproval: verdict.needsApproval,
          warning: verdict.warning,
          overspendPolicy: account.overspendPolicy,
          availability,
        };
      });

      const needsApproval = lines.some((l) => l.needsApproval);
      const hasWarnings = lines.some((l) => l.warning);
      const allSufficient = lines.every(
        (l) => l.sufficient || l.needsApproval || l.warning,
      );

      const totalsByAccount = aggregateRequestedByAccount(
        dto.lines.map((l) => ({
          budgetAccountId: l.budgetAccountId,
          amount: parseMoney(l.amount),
        })),
      );
      const availableByAccount = new Map(
        [...availabilityByAccount.entries()].map(([id, snap]) => [
          id,
          snap.availableAmount,
        ]),
      );
      const canReserve = canReserveAgainstAvailable({
        totalsByAccount,
        availableByAccount,
      });

      if (mode === 'reserve') {
        if (!canReserve || !allSufficient) {
          throw new ConflictException('Insufficient budget for reservation');
        }

        const reservations: BudgetCommitment[] = [];
        for (const line of dto.lines) {
          const row = commitmentRepo.create({
            tenantId,
            budgetAccountId: line.budgetAccountId,
            amount: parseMoney(line.amount),
            status: 'reserved',
            referenceType: dto.referenceType ?? null,
            referenceId: dto.referenceId ?? null,
            idempotencyKey: null,
            checkRequestKey: dto.idempotencyKey ?? null,
            createdByUserId: user.sub,
          });
          reservations.push(await commitmentRepo.save(row));
        }

        await this.audit.log({
          tenantId,
          actorUserId: user.sub,
          action: 'budget_availability.reserved',
          resourceType: 'budget_account',
          resourceId: accountIds.join(','),
          metadata: {
            checkRequestKey: dto.idempotencyKey ?? null,
            lineCount: dto.lines.length,
          },
        });

        return {
          mode,
          lines,
          allSufficient: true,
          needsApproval,
          hasWarnings,
          reservations,
        };
      }

      return {
        mode,
        lines,
        allSufficient,
        needsApproval,
        hasWarnings,
        reservations: [],
      };
    };

    if (mode === 'reserve') {
      return this.dataSource.transaction(run);
    }
    return run(this.dataSource.manager);
  }

  private async resultFromExistingReservations(
    dto: CheckBudgetAvailabilityDto,
    reservations: BudgetCommitment[],
    tenantId: string,
    mode: 'dry_run' | 'reserve',
  ): Promise<BudgetAvailabilityCheckResult> {
    const accountIds = [...new Set(reservations.map((r) => r.budgetAccountId))];
    const accounts = await this.accounts.find({
      where: accountIds.map((id) => ({ id, tenantId })),
    });

    const lines: BudgetAvailabilityLineResult[] = [];
    for (let i = 0; i < dto.lines.length; i++) {
      const line = dto.lines[i]!;
      const account = accounts.find((a) => a.id === line.budgetAccountId);
      if (!account) throw new NotFoundException('Budget account not found');
      const availability = await this.snapshotForAccount(account);
      lines.push({
        lineKey: line.lineKey ?? null,
        budgetAccountId: account.id,
        requestedAmount: parseMoney(line.amount),
        sufficient: true,
        needsApproval: false,
        warning: false,
        overspendPolicy: account.overspendPolicy,
        availability,
      });
    }

    return {
      mode,
      lines,
      allSufficient: true,
      needsApproval: false,
      hasWarnings: false,
      reservations,
    };
  }

  private async snapshotForAccount(
    account: BudgetAccount,
    manager?: EntityManager,
  ): Promise<BudgetAvailabilitySnapshot> {
    const totals = await this.totalsForAccount(account.id, account.tenantId, manager);
    return computeAvailability({
      allocatedAmount: asMoney(account.allocatedAmount),
      reservedAmount: totals.reserved,
      committedAmount: totals.committed,
      consumedAmount: totals.consumed,
    });
  }

  private async totalsForAccount(
    budgetAccountId: string,
    tenantId: string,
    manager?: EntityManager,
  ): Promise<{ reserved: string; committed: string; consumed: string }> {
    const repo = manager
      ? manager.getRepository(BudgetCommitment)
      : this.commitments;
    const rows = await repo
      .createQueryBuilder('c')
      .select('c.status', 'status')
      .addSelect('SUM(c.amount)', 'total')
      .where('c.budget_account_id = :budgetAccountId', { budgetAccountId })
      .andWhere('c.tenant_id = :tenantId', { tenantId })
      .groupBy('c.status')
      .getRawMany<{ status: string; total: string }>();

    const bucket = { reserved: '0.00', committed: '0.00', consumed: '0.00' };
    for (const row of rows) {
      const total = asMoney(row.total);
      if (row.status === 'reserved') bucket.reserved = total;
      else if (row.status === 'committed') bucket.committed = total;
      else if (row.status === 'consumed') bucket.consumed = total;
    }
    return bucket;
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
    if (row.status !== 'active') {
      throw new BadRequestException('Budget account is inactive');
    }
    return row;
  }
}