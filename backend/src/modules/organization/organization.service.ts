import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  PaginationQueryDto,
  paginationSkipTake,
  toPaginatedResult,
} from '../../common/dto/pagination-query.dto';
import { EmployeeOrgMembership } from '../../database/entities/employee-org-membership.entity';
import { OrgUnit } from '../../database/entities/org-unit.entity';
import { AuditService } from '../common-services/audit.service';
import type { RequestUser } from '../auth/jwt.strategy';
import { assertTenantAccess } from '../tenants/tenant-access';
import { assertNoOrgCycle } from './org-hierarchy';
import type { AssignEmployeeDto } from './dto/assign-employee.dto';
import type { CreateOrgUnitDto } from './dto/create-org-unit.dto';

@Injectable()
export class OrganizationService {
  constructor(
    @InjectRepository(OrgUnit) private readonly units: Repository<OrgUnit>,
    @InjectRepository(EmployeeOrgMembership)
    private readonly memberships: Repository<EmployeeOrgMembership>,
    private readonly audit: AuditService,
  ) {}

  tenantIdFor(user: RequestUser, requested?: string): string {
    if (user.role === 'platform_admin') {
      if (!requested) throw new ForbiddenException('tenantId required');
      return requested;
    }
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    if (requested && requested !== user.tenantId) {
      throw new ForbiddenException('Cross-tenant denied');
    }
    return user.tenantId;
  }

  async createUnit(dto: CreateOrgUnitDto, user: RequestUser): Promise<OrgUnit> {
    const tenantId = this.tenantIdFor(user, dto.tenantId);
    assertTenantAccess(tenantId, user);

    const existing = await this.units.findOne({
      where: { tenantId, code: dto.code.trim() },
    });
    if (existing) throw new ConflictException('Org unit code exists');

    if (dto.parentId) {
      const parent = await this.units.findOne({
        where: { id: dto.parentId, tenantId },
      });
      if (!parent) throw new NotFoundException('Parent org unit not found');
    }

    const unit = this.units.create({
      tenantId,
      type: dto.type,
      code: dto.code.trim(),
      name: dto.name.trim(),
      parentId: dto.parentId ?? null,
      managerUserId: dto.managerUserId ?? null,
    });
    const saved = await this.units.save(unit);
    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'org_unit.created',
      resourceType: 'org_unit',
      resourceId: saved.id,
    });
    return saved;
  }

  async updateParent(
    id: string,
    parentId: string | null,
    user: RequestUser,
  ): Promise<OrgUnit> {
    const unit = await this.requireUnit(id);
    assertTenantAccess(unit.tenantId, user);

    const all = await this.units.find({
      where: { tenantId: unit.tenantId },
      select: ['id', 'parentId'],
    });
    assertNoOrgCycle(
      all.map((u) => ({ id: u.id, parentId: u.parentId })),
      id,
      parentId,
    );

    if (parentId) {
      const parent = await this.units.findOne({
        where: { id: parentId, tenantId: unit.tenantId },
      });
      if (!parent) throw new NotFoundException('Parent not found');
    }

    unit.parentId = parentId;
    return this.units.save(unit);
  }

  async listUnits(
    user: RequestUser,
    query: PaginationQueryDto,
    tenantId?: string,
  ) {
    const tid = this.tenantIdFor(user, tenantId);
    assertTenantAccess(tid, user);
    const { skip, take, page, limit } = paginationSkipTake(query);
    const [data, total] = await this.units.findAndCount({
      where: { tenantId: tid },
      order: { code: 'ASC' },
      skip,
      take,
    });
    return toPaginatedResult(data, total, page, limit);
  }

  async assignEmployee(dto: AssignEmployeeDto, user: RequestUser) {
    const unit = await this.requireUnit(dto.orgUnitId);
    assertTenantAccess(unit.tenantId, user);

    const existing = await this.memberships.findOne({
      where: { tenantId: unit.tenantId, userId: dto.userId },
    });
    if (existing) {
      existing.orgUnitId = dto.orgUnitId;
      existing.managerUserId = dto.managerUserId ?? null;
      return this.memberships.save(existing);
    }

    const row = this.memberships.create({
      tenantId: unit.tenantId,
      userId: dto.userId,
      orgUnitId: dto.orgUnitId,
      managerUserId: dto.managerUserId ?? null,
    });
    const saved = await this.memberships.save(row);
    await this.audit.log({
      tenantId: unit.tenantId,
      actorUserId: user.sub,
      action: 'employee_org.assigned',
      resourceType: 'employee_org_membership',
      resourceId: saved.id,
    });
    return saved;
  }

  private async requireUnit(id: string): Promise<OrgUnit> {
    const unit = await this.units.findOne({ where: { id } });
    if (!unit) throw new NotFoundException('Org unit not found');
    return unit;
  }
}
