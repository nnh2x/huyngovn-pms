import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, In, Repository } from 'typeorm';
import { CostCenterBudgetManager } from '../../database/entities/cost-center-budget-manager.entity';
import { CostCenterOrgUnit } from '../../database/entities/cost-center-org-unit.entity';
import { CostCenter } from '../../database/entities/cost-center.entity';
import { OrgUnit } from '../../database/entities/org-unit.entity';
import { User } from '../../database/entities/user.entity';
import {
  PaginationQueryDto,
  paginationSkipTake,
  toPaginatedResult,
  type PaginatedResult,
} from '../../common/dto/pagination-query.dto';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertNoCategoryCycle } from '../item-categories/category-hierarchy';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { CreateCostCenterDto } from './dto/create-cost-center.dto';
import type { UpdateCostCenterDto } from './dto/update-cost-center.dto';

export type CostCenterDetail = CostCenter & {
  orgUnitIds: string[];
  budgetManagerUserIds: string[];
};

@Injectable()
export class CostCentersService {
  constructor(
    @InjectRepository(CostCenter)
    private readonly centers: Repository<CostCenter>,
    @InjectRepository(CostCenterOrgUnit)
    private readonly centerOrgUnits: Repository<CostCenterOrgUnit>,
    @InjectRepository(CostCenterBudgetManager)
    private readonly centerManagers: Repository<CostCenterBudgetManager>,
    @InjectRepository(OrgUnit)
    private readonly orgUnits: Repository<OrgUnit>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly audit: AuditService,
  ) {}

  async create(
    dto: CreateCostCenterDto,
    user: RequestUser,
  ): Promise<CostCenter> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);

    const dup = await this.centers.findOne({
      where: { tenantId: user.tenantId, code: dto.code.trim() },
    });
    if (dup) throw new ConflictException('Cost center code exists');

    if (dto.parentId) {
      const parent = await this.centers.findOne({
        where: { id: dto.parentId, tenantId: user.tenantId },
      });
      if (!parent) throw new NotFoundException('Parent cost center not found');
    }

    const row = this.centers.create({
      tenantId: user.tenantId,
      code: dto.code.trim(),
      name: dto.name.trim(),
      parentId: dto.parentId ?? null,
      status: 'active',
    });
    const saved = await this.centers.save(row);
    await this.audit.log({
      tenantId: user.tenantId,
      actorUserId: user.sub,
      action: 'cost_center.created',
      resourceType: 'cost_center',
      resourceId: saved.id,
    });
    return saved;
  }

  async list(
    user: RequestUser,
    query?: PaginationQueryDto,
    search?: string,
  ): Promise<CostCenter[] | PaginatedResult<CostCenter>> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    const q = search?.trim();
    const where = q
      ? [
          { tenantId: user.tenantId, code: ILike(`%${q}%`) },
          { tenantId: user.tenantId, name: ILike(`%${q}%`) },
        ]
      : { tenantId: user.tenantId };
    if (query) {
      const { skip, take, page, limit } = paginationSkipTake(query);
      const [data, total] = await this.centers.findAndCount({
        where,
        order: { code: 'ASC' },
        skip,
        take,
      });
      return toPaginatedResult(data, total, page, limit);
    }
    return this.centers.find({
      where,
      order: { code: 'ASC' },
    });
  }

  async getById(id: string, user: RequestUser): Promise<CostCenterDetail> {
    const row = await this.require(id);
    assertTenantAccess(row.tenantId, user);
    const [orgLinks, mgrLinks] = await Promise.all([
      this.centerOrgUnits.find({
        where: { costCenterId: row.id },
        select: ['orgUnitId'],
      }),
      this.centerManagers.find({
        where: { costCenterId: row.id },
        select: ['userId'],
      }),
    ]);
    return {
      ...row,
      orgUnitIds: orgLinks.map((l) => l.orgUnitId),
      budgetManagerUserIds: mgrLinks.map((l) => l.userId),
    };
  }

  async update(
    id: string,
    dto: UpdateCostCenterDto,
    user: RequestUser,
  ): Promise<CostCenter> {
    const row = await this.require(id);
    assertTenantAccess(row.tenantId, user);

    if (dto.parentId !== undefined) {
      const parentId = dto.parentId;
      if (parentId) {
        const parent = await this.centers.findOne({
          where: { id: parentId, tenantId: row.tenantId },
        });
        if (!parent)
          throw new NotFoundException('Parent cost center not found');
      }
      const all = await this.centers.find({
        where: { tenantId: row.tenantId },
        select: ['id', 'parentId'],
      });
      assertNoCategoryCycle(all, row.id, parentId ?? null);
      row.parentId = parentId ?? null;
    }
    if (dto.name !== undefined) row.name = dto.name.trim();
    if (dto.status !== undefined) row.status = dto.status;

    const saved = await this.centers.save(row);
    await this.audit.log({
      tenantId: row.tenantId,
      actorUserId: user.sub,
      action: 'cost_center.updated',
      resourceType: 'cost_center',
      resourceId: saved.id,
    });
    return saved;
  }

  async remove(id: string, user: RequestUser) {
    const row = await this.require(id);
    assertTenantAccess(row.tenantId, user);
    const children = await this.centers.count({
      where: { tenantId: row.tenantId, parentId: id },
    });
    if (children > 0) {
      throw new BadRequestException(
        'Cost center has child cost centers and cannot be deleted',
      );
    }
    await this.centerOrgUnits.delete({ costCenterId: id });
    await this.centerManagers.delete({ costCenterId: id });
    try {
      await this.centers.delete({ id });
    } catch {
      throw new BadRequestException(
        'Cost center is in use and cannot be deleted',
      );
    }
    await this.audit.log({
      tenantId: row.tenantId,
      actorUserId: user.sub,
      action: 'cost_center.deleted',
      resourceType: 'cost_center',
      resourceId: id,
      metadata: { code: row.code },
    });
    return { id, deleted: true };
  }

  async setOrgUnits(
    id: string,
    orgUnitIds: string[],
    user: RequestUser,
  ): Promise<CostCenterDetail> {
    const row = await this.require(id);
    assertTenantAccess(row.tenantId, user);

    if (orgUnitIds.length > 0) {
      const units = await this.orgUnits.find({
        where: { id: In(orgUnitIds), tenantId: row.tenantId },
      });
      if (units.length !== orgUnitIds.length) {
        throw new BadRequestException(
          'One or more org units not found in tenant',
        );
      }
    }

    await this.centerOrgUnits.delete({
      costCenterId: row.id,
      tenantId: row.tenantId,
    });
    if (orgUnitIds.length > 0) {
      await this.centerOrgUnits.save(
        orgUnitIds.map((orgUnitId) =>
          this.centerOrgUnits.create({
            tenantId: row.tenantId,
            costCenterId: row.id,
            orgUnitId,
          }),
        ),
      );
    }

    await this.audit.log({
      tenantId: row.tenantId,
      actorUserId: user.sub,
      action: 'cost_center.org_units_set',
      resourceType: 'cost_center',
      resourceId: row.id,
      metadata: { orgUnitIds },
    });
    return this.getById(id, user);
  }

  async setBudgetManagers(
    id: string,
    userIds: string[],
    user: RequestUser,
  ): Promise<CostCenterDetail> {
    const row = await this.require(id);
    assertTenantAccess(row.tenantId, user);

    if (userIds.length > 0) {
      const managers = await this.users.find({
        where: { id: In(userIds), tenantId: row.tenantId },
      });
      if (managers.length !== userIds.length) {
        throw new BadRequestException('One or more users not found in tenant');
      }
    }

    await this.centerManagers.delete({
      costCenterId: row.id,
      tenantId: row.tenantId,
    });
    if (userIds.length > 0) {
      await this.centerManagers.save(
        userIds.map((userId) =>
          this.centerManagers.create({
            tenantId: row.tenantId,
            costCenterId: row.id,
            userId,
          }),
        ),
      );
    }

    await this.audit.log({
      tenantId: row.tenantId,
      actorUserId: user.sub,
      action: 'cost_center.budget_managers_set',
      resourceType: 'cost_center',
      resourceId: row.id,
      metadata: { userIds },
    });
    return this.getById(id, user);
  }

  private async require(id: string): Promise<CostCenter> {
    const row = await this.centers.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Cost center not found');
    return row;
  }
}
