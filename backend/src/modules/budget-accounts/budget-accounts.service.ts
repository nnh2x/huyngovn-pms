import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { BudgetAccountPolicyRevision } from '../../database/entities/budget-account-policy-revision.entity';
import { BudgetAccount } from '../../database/entities/budget-account.entity';
import { CostCenter } from '../../database/entities/cost-center.entity';
import { FiscalPeriod } from '../../database/entities/fiscal-period.entity';
import { FiscalYear } from '../../database/entities/fiscal-year.entity';
import { ItemCategory } from '../../database/entities/item-category.entity';
import { OrgUnit } from '../../database/entities/org-unit.entity';
import {
  PaginationQueryDto,
  paginationSkipTake,
  toPaginatedResult,
  type PaginatedResult,
} from '../../common/dto/pagination-query.dto';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { CreateBudgetAccountDto } from './dto/create-budget-account.dto';
import type { ResolveBudgetPolicyDto } from './dto/resolve-budget-policy.dto';
import type { UpdateBudgetAccountPolicyDto } from './dto/update-budget-account-policy.dto';
import type { UpdateBudgetAccountDto } from './dto/update-budget-account.dto';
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
    @InjectRepository(OrgUnit)
    private readonly orgUnits: Repository<OrgUnit>,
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
      orgUnitId: dto.orgUnitId ?? null,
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
    query?: PaginationQueryDto,
    search?: string,
  ): Promise<BudgetAccount[] | PaginatedResult<BudgetAccount>> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    const base = {
      tenantId: user.tenantId,
      fiscalPeriodId: fiscalPeriodId,
      ...(fiscalPeriodId ? { fiscalPeriodId } : {}),
    };

    const q = search?.trim();
    const where = q
      ? [
          { ...base, code: ILike(`%${q}%`) },
          { ...base, name: ILike(`%${q}%`) },
        ]
      : base;

    console.log('base', base);
    console.log('where', where);
    if (query) {
      const { skip, take, page, limit } = paginationSkipTake(query);
      const [data, total] = await this.accounts.findAndCount({
        where,
        order: { code: 'ASC' },
        skip,
        take,
      });
      return toPaginatedResult(data, total, page, limit);
    }
    return this.accounts.find({
      where,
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

  async updateAccount(
    id: string,
    dto: UpdateBudgetAccountDto,
    user: RequestUser,
  ): Promise<BudgetAccount> {
    const account = await this.requireAccount(id);
    assertTenantAccess(account.tenantId, user);
    if (account.status !== 'active') {
      throw new BadRequestException('Cannot update inactive budget account');
    }
    if (dto.code && dto.code.trim() !== account.code) {
      const dup = await this.accounts.findOne({
        where: { tenantId: account.tenantId, code: dto.code.trim() },
      });
      if (dup) throw new ConflictException('Budget account code exists');
      account.code = dto.code.trim();
    }
    if (dto.name !== undefined) account.name = dto.name.trim();
    if (dto.orgUnitId !== undefined) {
      if (dto.orgUnitId) {
        const unit = await this.orgUnits.findOne({
          where: { id: dto.orgUnitId, tenantId: account.tenantId },
        });
        if (!unit) throw new BadRequestException('Org unit not found');
      }
      account.orgUnitId = dto.orgUnitId ?? null;
    }
    if (dto.costCenterId !== undefined) {
      if (dto.costCenterId) {
        const cc = await this.costCenters.findOne({
          where: { id: dto.costCenterId, tenantId: account.tenantId },
        });
        if (!cc) throw new BadRequestException('Cost center not found');
      }
      account.costCenterId = dto.costCenterId ?? null;
    }

    const policyChanged =
      (dto.approvalThresholdAmount !== undefined &&
        dto.approvalThresholdAmount !== account.approvalThresholdAmount) ||
      (dto.overspendPolicy !== undefined &&
        dto.overspendPolicy !== account.overspendPolicy);
    if (policyChanged) {
      const nextVersion = account.policyVersion + 1;
      account.approvalThresholdAmount =
        dto.approvalThresholdAmount ?? account.approvalThresholdAmount;
      account.overspendPolicy = dto.overspendPolicy ?? account.overspendPolicy;
      account.policyVersion = nextVersion;
      const saved = await this.accounts.save(account);
      await this.revisions.save(
        this.revisions.create({
          tenantId: account.tenantId,
          budgetAccountId: account.id,
          version: nextVersion,
          approvalThresholdAmount: account.approvalThresholdAmount,
          overspendPolicy: account.overspendPolicy,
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

    const saved = await this.accounts.save(account);
    await this.audit.log({
      tenantId: account.tenantId,
      actorUserId: user.sub,
      action: 'budget_account.updated',
      resourceType: 'budget_account',
      resourceId: saved.id,
    });
    return saved;
  }

  async deleteAccount(id: string, user: RequestUser) {
    const account = await this.requireAccount(id);
    assertTenantAccess(account.tenantId, user);
    await this.revisions.delete({ budgetAccountId: id });
    try {
      await this.accounts.delete({ id });
    } catch {
      throw new BadRequestException(
        'Budget account is in use and cannot be deleted',
      );
    }
    await this.audit.log({
      tenantId: account.tenantId,
      actorUserId: user.sub,
      action: 'budget_account.deleted',
      resourceType: 'budget_account',
      resourceId: id,
      metadata: { code: account.code },
    });
    return { id, deleted: true };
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

    if (dto.orgUnitId) {
      const unit = await this.orgUnits.findOne({
        where: { id: dto.orgUnitId, tenantId },
      });
      if (!unit) throw new BadRequestException('Org unit not found');
    }

    if (dto.itemCategoryId) {
      const cat = await this.categories.findOne({
        where: { id: dto.itemCategoryId, tenantId },
      });
      if (!cat) throw new BadRequestException('Item category not found');
    }
  }
}
