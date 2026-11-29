import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { asMoney } from '../../common/money';
import { BudgetAccount } from '../../database/entities/budget-account.entity';
import { BudgetLedgerEntry } from '../../database/entities/budget-ledger-entry.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { assertTenantAccess } from '../tenants/tenant-access';
import {
  computeAvailability,
  type BudgetAvailabilitySnapshot,
} from '../budget-availability/compute-availability';
import type { BudgetReportQueryDto } from './dto/budget-report-query.dto';

export type BudgetReportRow = {
  budgetAccountId: string;
  code: string;
  name: string;
  fiscalPeriodId: string;
  status: string;
  actualAmount: string;
  availability: BudgetAvailabilitySnapshot;
};

@Injectable()
export class BudgetReportsService {
  constructor(
    @InjectRepository(BudgetAccount)
    private readonly accounts: Repository<BudgetAccount>,
    @InjectRepository(BudgetLedgerEntry)
    private readonly ledger: Repository<BudgetLedgerEntry>,
  ) {}

  private requireTenant(user: RequestUser): string {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  async summary(
    user: RequestUser,
    query: BudgetReportQueryDto,
  ): Promise<BudgetReportRow[]> {
    const tenantId = this.requireTenant(user);
    const accounts = await this.accounts.find({
      where: {
        tenantId,
        ...(query.fiscalPeriodId
          ? { fiscalPeriodId: query.fiscalPeriodId }
          : {}),
      },
      order: { code: 'ASC' },
    });
    return accounts.map((account) => {
      const availability = computeAvailability({
        allocatedAmount: asMoney(account.allocatedAmount),
        reservedAmount: asMoney(account.reservedAmount),
        committedAmount: asMoney(account.committedAmount),
        consumedAmount: asMoney(account.consumedAmount),
      });
      return {
        budgetAccountId: account.id,
        code: account.code,
        name: account.name,
        fiscalPeriodId: account.fiscalPeriodId,
        status: account.status,
        actualAmount: availability.consumedAmount,
        availability,
      };
    });
  }

  async ledgerDrilldown(
    user: RequestUser,
    query: BudgetReportQueryDto & { budgetAccountId?: string },
  ): Promise<BudgetLedgerEntry[]> {
    const tenantId = this.requireTenant(user);
    const qb = this.ledger
      .createQueryBuilder('entry')
      .where('entry.tenantId = :tenantId', { tenantId });
    if (query.budgetAccountId) {
      qb.andWhere('entry.budgetAccountId = :budgetAccountId', {
        budgetAccountId: query.budgetAccountId,
      });
    }
    if (query.createdFrom) {
      qb.andWhere('entry.createdAt >= :createdFrom', {
        createdFrom: new Date(query.createdFrom),
      });
    }
    if (query.createdTo) {
      qb.andWhere('entry.createdAt <= :createdTo', {
        createdTo: new Date(query.createdTo),
      });
    }
    return qb
      .orderBy('entry.createdAt', 'DESC')
      .addOrderBy('entry.id', 'DESC')
      .getMany();
  }
}
