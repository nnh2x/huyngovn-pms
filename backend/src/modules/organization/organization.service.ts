import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, In, Repository } from 'typeorm';
import {
  PaginationQueryDto,
  paginationSkipTake,
  toPaginatedResult,
} from '../../common/dto/pagination-query.dto';
import { EmployeeOrgMembership } from '../../database/entities/employee-org-membership.entity';
import { EmployeeProfile } from '../../database/entities/employee-profile.entity';
import { OrgUnit } from '../../database/entities/org-unit.entity';
import { AuditService } from '../common-services/audit.service';
import type { RequestUser } from '../auth/jwt.strategy';
import { assertTenantAccess } from '../tenants/tenant-access';
import { assertNoOrgCycle } from './org-hierarchy';
import type { AssignEmployeeDto } from './dto/assign-employee.dto';
import type { CreateOrgUnitDto } from './dto/create-org-unit.dto';
import type { UpdateOrgUnitDto } from './dto/update-org-unit.dto';

@Injectable()
export class OrganizationService {
  constructor(
    @InjectRepository(OrgUnit) private readonly units: Repository<OrgUnit>,
    @InjectRepository(EmployeeOrgMembership)
    private readonly memberships: Repository<EmployeeOrgMembership>,
    @InjectRepository(EmployeeProfile)
    private readonly employeeProfiles: Repository<EmployeeProfile>,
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

  async updateUnit(id: string, dto: UpdateOrgUnitDto, user: RequestUser) {
    const unit = await this.requireUnit(id);
    assertTenantAccess(unit.tenantId, user);

    if (dto.code && dto.code.trim() !== unit.code) {
      const duplicate = await this.units.findOne({
        where: { tenantId: unit.tenantId, code: dto.code.trim() },
      });
      if (duplicate) throw new ConflictException('Org unit code exists');
      unit.code = dto.code.trim();
    }
    if (dto.name) unit.name = dto.name.trim();
    if (dto.type) unit.type = dto.type;
    if (dto.parentId !== undefined) {
      const parentId = dto.parentId ?? null;
      if (parentId) {
        const parent = await this.units.findOne({
          where: { id: parentId, tenantId: unit.tenantId },
        });
        if (!parent) throw new NotFoundException('Parent org unit not found');
      }
      const all = await this.units.find({
        where: { tenantId: unit.tenantId },
        select: ['id', 'parentId'],
      });
      assertNoOrgCycle(all, id, parentId);
      unit.parentId = parentId;
    }
    const saved = await this.units.save(unit);
    await this.audit.log({
      tenantId: unit.tenantId,
      actorUserId: user.sub,
      action: 'org_unit.updated',
      resourceType: 'org_unit',
      resourceId: saved.id,
    });
    return saved;
  }

  async deleteUnit(id: string, user: RequestUser) {
    const unit = await this.requireUnit(id);
    assertTenantAccess(unit.tenantId, user);
    const [children, members] = await Promise.all([
      this.units.count({ where: { tenantId: unit.tenantId, parentId: id } }),
      this.memberships.count({
        where: { tenantId: unit.tenantId, orgUnitId: id },
      }),
    ]);
    if (children > 0) {
      throw new BadRequestException(
        'Org unit has child units and cannot be deleted',
      );
    }
    if (members > 0) {
      throw new BadRequestException(
        'Org unit has members and cannot be deleted',
      );
    }
    await this.units.delete({ id });
    await this.audit.log({
      tenantId: unit.tenantId,
      actorUserId: user.sub,
      action: 'org_unit.deleted',
      resourceType: 'org_unit',
      resourceId: id,
      metadata: { code: unit.code, name: unit.name },
    });
    return { id, deleted: true };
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
    search?: string,
  ) {
    const tid = this.tenantIdFor(user, tenantId);
    assertTenantAccess(tid, user);
    const { skip, take, page, limit } = paginationSkipTake(query);
    const q = search?.trim();
    const where = q
      ? [
          { tenantId: tid, code: ILike(`%${q}%`) },
          { tenantId: tid, name: ILike(`%${q}%`) },
        ]
      : { tenantId: tid };
    const [data, total] = await this.units.findAndCount({
      where,
      order: { code: 'ASC' },
      skip,
      take,
    });
    return toPaginatedResult(data, total, page, limit);
  }

  async removeMembership(id: string, user: RequestUser) {
    const row = await this.memberships.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Membership not found');
    assertTenantAccess(row.tenantId, user);
    await this.memberships.delete({ id });
    await this.audit.log({
      tenantId: row.tenantId,
      actorUserId: user.sub,
      action: 'employee_org.unassigned',
      resourceType: 'employee_org_membership',
      resourceId: row.id,
      metadata: { userId: row.userId, orgUnitId: row.orgUnitId },
    });
    return { id: row.id, deleted: true };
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

  /**
   * Members of one org unit (or every membership when unfiltered), each
   * joined with the account email/role and employee-profile name/code.
   * Used to pick approvers from a department's own personnel.
   */
  async listMemberships(user: RequestUser, orgUnitId?: string) {
    const tenantId = this.tenantIdFor(user);
    assertTenantAccess(tenantId, user);
    if (orgUnitId) {
      const unit = await this.requireUnit(orgUnitId);
      assertTenantAccess(unit.tenantId, user);
    }
    const rows = await this.memberships.find({
      where: {
        tenantId,
        ...(orgUnitId ? { orgUnitId } : {}),
      },
      relations: { user: true },
      order: { createdAt: 'ASC' },
    });
    if (rows.length === 0) return [];
    const userIds = [...new Set(rows.map((r) => r.userId))];
    const profiles = await this.employeeProfiles.find({
      where: { userId: In(userIds) },
      select: ['userId', 'fullName', 'employeeCode'],
    });
    const profileByUserId = new Map(profiles.map((p) => [p.userId, p]));
    return rows.map((r) => ({
      id: r.id,
      orgUnitId: r.orgUnitId,
      userId: r.userId,
      managerUserId: r.managerUserId,
      email: r.user?.email ?? null,
      role: r.user?.role ?? null,
      accountStatus: r.user?.accountStatus ?? null,
      fullName: profileByUserId.get(r.userId)?.fullName ?? null,
      employeeCode: profileByUserId.get(r.userId)?.employeeCode ?? null,
    }));
  }

  private async requireUnit(id: string): Promise<OrgUnit> {
    const unit = await this.units.findOne({ where: { id } });
    if (!unit) throw new NotFoundException('Org unit not found');
    return unit;
  }
}
