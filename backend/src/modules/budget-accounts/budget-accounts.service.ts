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
import {
  resolveBudgetPolicy,
  type ResolvedBudgetPolicy,
} from './resolve-budget-policy';

@Injectable()
export class BudgetAccountsService {
  constructor(
    @InjectRepository(BudgetAccount)
    private readonly accounts: Repository<BudgetAccount>,
    @InjectRepository(BudgetAccountPolicyRevision)
    private readonly revisions: Repository<BudgetAccountPolicyRevision>,
    @InjectRepository(FiscalPeriod)
    private readonly fiscalPeriods: Repository<FiscalPeriod>,
    @InjectRepository(FiscalYear)
    private readonly fiscalYears: Repository<FiscalYear>,
    @InjectRepository(CostCenter)
    private readonly costCenters: Repository<CostCenter>,
    @InjectRepository(ItemCategory)
    private readonly categories: Repository<ItemCategory>,
    private readonly audit: AuditService,
  ) {}

  async create(
    dto: CreateBudgetAccountDto,
    user: RequestUser,
  ): Promise<BudgetAccount> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);

    await this.assertScopeRefs(user.tenantId, dto);

    const dup = await this.accounts.findOne({
      where: { tenantId: user.tenantId, code: dto.code.trim() },
    });
    if (dup) throw new ConflictException('Budget account code exists');

    const row = this.accounts.create({
      tenantId: user.tenantId,
      fiscalPeriodId: dto.fiscalPeriodId,
      costCenterId: dto.costCenterId ?? null,
      itemCategoryId: dto.itemCategoryId ?? null,
      code: dto.code.trim(),
      name: dto.name.trim(),
      approvalThresholdAmount: dto.approvalThresholdAmount,
      overspendPolicy: dto.overspendPolicy,
      policyVersion: 1,
      status: 'active',
    });

    const saved = await this.accounts.save(row);
    await this.revisions.save(
      this.revisions.create({
        tenantId: user.tenantId,
        budgetAccountId: saved.id,
        version: 1,
        approvalThresholdAmount: saved.approvalThresholdAmount,
        overspendPolicy: saved.overspendPolicy,
        createdByUserId: user.sub,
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

  async list(
    user: RequestUser,
    fiscalPeriodId?: string,
  ): Promise<BudgetAccount[]> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return this.accounts.find({
      where: {
        tenantId: user.tenantId,
        ...(fiscalPeriodId ? { fiscalPeriodId } : {}),
      },
      order: { code: 'ASC' },
    });
  }

  async listRevisions(budgetAccountId: string, user: RequestUser) {
    const account = await this.requireAccount(budgetAccountId);
    assertTenantAccess(account.tenantId, user);
    return this.revisions.find({
      where: { budgetAccountId: account.id },
      order: { version: 'ASC' },
    });
  }

  async updatePolicy(
    id: string,
    dto: UpdateBudgetAccountPolicyDto,
    user: RequestUser,
  ): Promise<BudgetAccount> {
    const account = await this.requireAccount(id);
    assertTenantAccess(account.tenantId, user);
    if (account.status !== 'active') {
      throw new BadRequestException('Cannot update inactive budget account');
    }

    const nextVersion = account.policyVersion + 1;
    if (dto.name !== undefined) account.name = dto.name.trim();
    account.approvalThresholdAmount = dto.approvalThresholdAmount;
    account.overspendPolicy = dto.overspendPolicy;
    account.policyVersion = nextVersion;

    const saved = await this.accounts.save(account);
    await this.revisions.save(
      this.revisions.create({
        tenantId: account.tenantId,
        budgetAccountId: account.id,
        version: nextVersion,
        approvalThresholdAmount: dto.approvalThresholdAmount,
        overspendPolicy: dto.overspendPolicy,
        createdByUserId: user.sub,
      }),
    );

    await this.audit.log({
      tenantId: account.tenantId,
      actorUserId: user.sub,
      action: 'budget_account.policy_updated',
      resourceType: 'budget_account',
      resourceId: saved.id,
      metadata: { policyVersion: nextVersion },
    });
    return saved;
  }

  async resolve(
    dto: ResolveBudgetPolicyDto,
    user: RequestUser,
  ): Promise<ResolvedBudgetPolicy> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);

    const accounts = await this.accounts.find({
      where: { tenantId: user.tenantId, fiscalPeriodId: dto.fiscalPeriodId },
    });
    const resolved = resolveBudgetPolicy(accounts, {
      fiscalPeriodId: dto.fiscalPeriodId,
      costCenterId: dto.costCenterId ?? null,
      itemCategoryId: dto.itemCategoryId ?? null,
    });
    if (!resolved) throw new NotFoundException('No matching budget policy');
    return resolved;
  }

  private async requireAccount(id: string): Promise<BudgetAccount> {
    const row = await this.accounts.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Budget account not found');
    return row;
  }

  private async assertScopeRefs(
    tenantId: string,
    dto: CreateBudgetAccountDto,
  ): Promise<void> {
    const period = await this.fiscalPeriods.findOne({
      where: { id: dto.fiscalPeriodId },
      relations: { fiscalYear: true },
    });
    if (!period?.fiscalYear || period.fiscalYear.tenantId !== tenantId) {
      throw new BadRequestException('Fiscal period not found in tenant');
    }
    if (period.status === 'closed') {
      throw new BadRequestException('Fiscal period is closed');
    }

    if (dto.costCenterId) {
      const cc = await this.costCenters.findOne({
        where: { id: dto.costCenterId, tenantId },
      });
      if (!cc) throw new BadRequestException('Cost center not found');
    }

    if (dto.itemCategoryId) {
      const cat = await this.categories.findOne({
        where: { id: dto.itemCategoryId, tenantId },
      });
      if (!cat) throw new BadRequestException('Item category not found');
    }
  }
}
