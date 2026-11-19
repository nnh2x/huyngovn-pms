import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { asMoney, parseMoney } from '../../common/money';
import { BudgetAccount } from '../../database/entities/budget-account.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { assertTenantAccess } from '../tenants/tenant-access';
import {
  computeAvailability,
  hasSufficientAvailable,
  type BudgetAvailabilitySnapshot,
} from './compute-availability';
import type { CheckBudgetAvailabilityDto } from './dto/check-budget-availability.dto';

export type BudgetAvailabilityLineResult = {
  budgetAccountId: string;
  requestedAmount: string;
  sufficient: boolean;
  overspendPolicy: BudgetAccount['overspendPolicy'];
  availability: BudgetAvailabilitySnapshot;
};

export type BudgetAvailabilityCheckResult = {
  lines: BudgetAvailabilityLineResult[];
  allSufficient: boolean;
};

@Injectable()
export class BudgetAvailabilityService {
  constructor(
    @InjectRepository(BudgetAccount)
    private readonly accounts: Repository<BudgetAccount>,
  ) {}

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
    return {
      budgetAccountId: account.id,
      ...this.snapshotFromAccount(account),
    };
  }

  async check(
    dto: CheckBudgetAvailabilityDto,
    user: RequestUser,
  ): Promise<BudgetAvailabilityCheckResult> {
    const tenantId = this.requireTenant(user);
    const ids = [...new Set(dto.lines.map((l) => l.budgetAccountId))];
    const rows = await this.accounts.find({
      where: { tenantId, id: In(ids) },
    });
    if (rows.length !== ids.length) {
      throw new NotFoundException('One or more budget accounts not found');
    }
    const byId = new Map(rows.map((r) => [r.id, r]));

    const lines: BudgetAvailabilityLineResult[] = dto.lines.map((line) => {
      const account = byId.get(line.budgetAccountId)!;
      const requestedAmount = parseMoney(line.amount);
      const availability = this.snapshotFromAccount(account);
      const sufficient = hasSufficientAvailable(availability, requestedAmount);
      return {
        budgetAccountId: account.id,
        requestedAmount,
        sufficient,
        overspendPolicy: account.overspendPolicy,
        availability,
      };
    });

    return {
      lines,
      allSufficient: lines.every(
        (l) => l.sufficient || l.overspendPolicy !== 'block',
      ),
    };
  }

  private snapshotFromAccount(
    account: BudgetAccount,
  ): BudgetAvailabilitySnapshot {
    return computeAvailability({
      allocatedAmount: asMoney(account.allocatedAmount),
      reservedAmount: asMoney(account.reservedAmount),
      committedAmount: asMoney(account.committedAmount),
      consumedAmount: asMoney(account.consumedAmount),
    });
  }
}
