import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BudgetAccountPolicyRevision } from '../../database/entities/budget-account-policy-revision.entity';
import { BudgetAccount } from '../../database/entities/budget-account.entity';
import { CostCenter } from '../../database/entities/cost-center.entity';
import { FiscalPeriod } from '../../database/entities/fiscal-period.entity';
import { FiscalYear } from '../../database/entities/fiscal-year.entity';
import { ItemCategory } from '../../database/entities/item-category.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { CreateBudgetAccountDto } from './dto/create-budget-account.dto';
import type { ResolveBudgetPolicyDto } from './dto/resolve-budget-policy.dto';
import type { UpdateBudgetAccountPolicyDto } from './dto/update-budget-account-policy.dto';
import { resolveBudgetPolicy } from './resolve-budget-policy';

export type ResolvedBudgetPolicy = {
  budgetAccountId: string;
  code: string;
  approvalThresholdAmount: string;
  overspendPolicy: string;
  policyRevision: number;
};

@Injectable()
export class BudgetAccountsService {
  constructor(
    @InjectRepository(BudgetAccount)
    private readonly accounts: Repository<BudgetAccount>,
    @InjectRepository(BudgetAccountPolicyRevision)
    private readonly revisions: Repository<BudgetAccountPolicyRevision>,
    @InjectRepository(FiscalPeriod)
    private readonly periods: Repository<FiscalPeriod>,
    @InjectRepository(FiscalYear)
    private readonly fiscalYears: Repository<FiscalYear>,
    @InjectRepository(CostCenter)
    private readonly costCenters: Repository<CostCenter>,
    @InjectRepository(ItemCategory)
    private readonly categories: Repository<ItemCategory>,
    private readonly audit: AuditService,
  ) {}

  private async assertFiscalPeriodInTenant(
    fiscalPeriodId: string,
    tenantId: string,
  ): Promise<FiscalPeriod> {
    const period = await this.periods.findOne({
      where: { id: fiscalPeriodId },
      relations: { fiscalYear: true },
    });
    if (!period) throw new NotFoundException('Fiscal period not found');
    const year =
      period.fiscalYear ??
      (await this.fiscalYears.findOne({ where: { id: period.fiscalYearId } }));
    if (!year || year.tenantId !== tenantId) {
      throw new ForbiddenException('Fiscal period not in tenant');
    }
    return period;
  }

  async create(dto: CreateBudgetAccountDto, user: RequestUser): Promise<BudgetAccount> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);

    await this.assertFiscalPeriodInTenant(dto.fiscalPeriodId, user.tenantId);

    if (dto.costCenterId) {
      const cc = await this.costCenters.findOne({
        where: { id: dto.costCenterId, tenantId: user.tenantId },
      });
      if (!cc) throw new NotFoundException('Cost center not found');
    }

    if (dto.itemCategoryId) {
      const cat = await this.categories.findOne({
        where: { id: dto.itemCategoryId, tenantId: user.tenantId },
      });
      if (!cat) throw new NotFoundException('Item category not found');
    }

    const dup = await this.accounts.findOne({
      where: {
        tenantId: user.tenantId,
        fiscalPeriodId: dto.fiscalPeriodId,
        code: dto.code.trim(),
      },
    });
    if (dup) throw new ConflictException('Budget account code exists for fiscal period');

    if (dto.isPeriodDefault) {
      const existingDefault = await this.accounts.findOne({
        where: {
          tenantId: user.tenantId,
          fiscalPeriodId: dto.fiscalPeriodId,
          isPeriodDefault: true,
        },
      });
      if (existingDefault) {
        throw new ConflictException('Period default budget account already exists');
      }
    }

    const threshold = dto.approvalThresholdAmount ?? 0;
    const overspend = dto.overspendPolicy ?? 'block';

    const row = this.accounts.create({
      tenantId: user.tenantId,
      fiscalPeriodId: dto.fiscalPeriodId,
      code: dto.code.trim(),
      name: dto.name.trim(),
      costCenterId: dto.costCenterId ?? null,
      itemCategoryId: dto.itemCategoryId ?? null,
      approvalThresholdAmount: threshold.toFixed(2),
      overspendPolicy: overspend,
      isPeriodDefault: dto.isPeriodDefault ?? false,
      status: 'active',
      policyRevision: 1,
    });

    const saved = await this.accounts.save(row);

    await this.revisions.save(
      this.revisions.create({
        tenantId: user.tenantId,
        budgetAccountId: saved.id,
        revision: 1,
        approvalThresholdAmount: saved.approvalThresholdAmount,
        overspendPolicy: saved.overspendPolicy,
        changedByUserId: user.sub,
      }),
    );

    await this.audit.log({
      tenantId: user.tenantId,
      actorUserId: user.sub,
      action: 'budget_account.created',
      resourceType: 'budget_account',
      resourceId: saved.id,
    });

    return saved;
  }

  async list(user: RequestUser, fiscalPeriodId?: string): Promise<BudgetAccount[]> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);

    const where: { tenantId: string; fiscalPeriodId?: string } = { tenantId: user.tenantId };
    if (fiscalPeriodId) {
      await this.assertFiscalPeriodInTenant(fiscalPeriodId, user.tenantId);
      where.fiscalPeriodId = fiscalPeriodId;
    }

    return this.accounts.find({
      where,
      order: { code: 'ASC' },
    });
  }

  async listRevisions(
    accountId: string,
    user: RequestUser,
  ): Promise<BudgetAccountPolicyRevision[]> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);

    const account = await this.accounts.findOne({
      where: { id: accountId, tenantId: user.tenantId },
    });
    if (!account) throw new NotFoundException('Budget account not found');

    return this.revisions.find({
      where: { budgetAccountId: accountId, tenantId: user.tenantId },
      order: { revision: 'ASC' },
    });
  }

  async updatePolicy(
    accountId: string,
    dto: UpdateBudgetAccountPolicyDto,
    user: RequestUser,
  ): Promise<BudgetAccount> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);

    if (dto.approvalThresholdAmount === undefined && dto.overspendPolicy === undefined) {
      throw new BadRequestException('No policy fields to update');
    }

    const account = await this.accounts.findOne({
      where: { id: accountId, tenantId: user.tenantId },
    });
    if (!account) throw new NotFoundException('Budget account not found');

    const nextRevision = account.policyRevision + 1;
    if (dto.approvalThresholdAmount !== undefined) {
      account.approvalThresholdAmount = dto.approvalThresholdAmount.toFixed(2);
    }
    if (dto.overspendPolicy !== undefined) {
      account.overspendPolicy = dto.overspendPolicy;
    }
    account.policyRevision = nextRevision;

    const saved = await this.accounts.save(account);

    await this.revisions.save(
      this.revisions.create({
        tenantId: user.tenantId,
        budgetAccountId: saved.id,
        revision: nextRevision,
        approvalThresholdAmount: saved.approvalThresholdAmount,
        overspendPolicy: saved.overspendPolicy,
        changedByUserId: user.sub,
      }),
    );

    await this.audit.log({
      tenantId: user.tenantId,
      actorUserId: user.sub,
      action: 'budget_account.policy_updated',
      resourceType: 'budget_account',
      resourceId: saved.id,
      metadata: { policyRevision: nextRevision },
    });

    return saved;
  }

  async resolve(dto: ResolveBudgetPolicyDto, user: RequestUser): Promise<ResolvedBudgetPolicy> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);

    await this.assertFiscalPeriodInTenant(dto.fiscalPeriodId, user.tenantId);

    const rows = await this.accounts.find({
      where: { tenantId: user.tenantId, fiscalPeriodId: dto.fiscalPeriodId },
    });

    const match = resolveBudgetPolicy(rows, {
      fiscalPeriodId: dto.fiscalPeriodId,
      costCenterId: dto.costCenterId ?? null,
      itemCategoryId: dto.itemCategoryId ?? null,
    });

    if (!match) {
      throw new NotFoundException('No matching budget policy for line context');
    }

    const account = rows.find((r) => r.id === match.id);
    if (!account) throw new NotFoundException('No matching budget policy for line context');

    return {
      budgetAccountId: account.id,
      code: account.code,
      approvalThresholdAmount: account.approvalThresholdAmount,
      overspendPolicy: account.overspendPolicy,
      policyRevision: account.policyRevision,
    };
  }
}