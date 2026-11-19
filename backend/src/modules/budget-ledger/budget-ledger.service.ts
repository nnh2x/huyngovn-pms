import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { asMoney } from '../../common/money';
import { BudgetAccount } from '../../database/entities/budget-account.entity';
import { BudgetLedgerEntry } from '../../database/entities/budget-ledger-entry.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';

@Injectable()
export class BudgetLedgerService {
  constructor(
    @InjectRepository(BudgetLedgerEntry)
    private readonly ledger: Repository<BudgetLedgerEntry>,
    @InjectRepository(BudgetAccount)
    private readonly accounts: Repository<BudgetAccount>,
    private readonly audit: AuditService,
  ) {}

  private requireTenant(user: RequestUser): string {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  async list(
    user: RequestUser,
    budgetAccountId?: string,
  ): Promise<BudgetLedgerEntry[]> {
    const tenantId = this.requireTenant(user);
    if (budgetAccountId) await this.requireAccount(tenantId, budgetAccountId);
    return this.ledger.find({
      where: { tenantId, ...(budgetAccountId ? { budgetAccountId } : {}) },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
  }

  async reconcile(user: RequestUser, budgetAccountId?: string) {
    const tenantId = this.requireTenant(user);
    if (budgetAccountId) await this.requireAccount(tenantId, budgetAccountId);
    const accounts = await this.accounts.find({
      where: { tenantId, ...(budgetAccountId ? { id: budgetAccountId } : {}) },
      order: { code: 'ASC' },
    });
    const rows = await this.ledger
      .createQueryBuilder('entry')
      .select('entry.budgetAccountId', 'budgetAccountId')
      .addSelect('COALESCE(SUM(entry.allocatedDelta), 0)', 'allocatedAmount')
      .addSelect('COALESCE(SUM(entry.reservedDelta), 0)', 'reservedAmount')
      .addSelect('COALESCE(SUM(entry.committedDelta), 0)', 'committedAmount')
      .addSelect('COALESCE(SUM(entry.consumedDelta), 0)', 'consumedAmount')
      .where('entry.tenantId = :tenantId', { tenantId })
      .groupBy('entry.budgetAccountId')
      .getRawMany<Record<string, string>>();
    const sums = new Map(rows.map((row) => [row.budgetAccountId, row]));
    const results = accounts.map((account) => {
      const ledger = sums.get(account.id);
      const actual = {
        allocatedAmount: asMoney(account.allocatedAmount),
        reservedAmount: asMoney(account.reservedAmount),
        committedAmount: asMoney(account.committedAmount),
        consumedAmount: asMoney(account.consumedAmount),
      };
      const expected = {
        allocatedAmount: asMoney(ledger?.allocatedAmount ?? '0'),
        reservedAmount: asMoney(ledger?.reservedAmount ?? '0'),
        committedAmount: asMoney(ledger?.committedAmount ?? '0'),
        consumedAmount: asMoney(ledger?.consumedAmount ?? '0'),
      };
      return {
        budgetAccountId: account.id,
        code: account.code,
        matches: JSON.stringify(actual) === JSON.stringify(expected),
        expected,
        actual,
      };
    });
    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'budget_ledger.reconciled',
      resourceType: 'budget_ledger',
      resourceId: budgetAccountId ?? tenantId,
      metadata: { mismatches: results.filter((row) => !row.matches).length },
    });
    return { matches: results.every((row) => row.matches), accounts: results };
  }

  private async requireAccount(tenantId: string, id: string): Promise<void> {
    if (!(await this.accounts.exists({ where: { id, tenantId } }))) {
      throw new NotFoundException('Budget account not found');
    }
  }
}
