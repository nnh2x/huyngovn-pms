import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { ILike, In, Repository } from 'typeorm';
import { ApprovalDelegation } from '../../database/entities/approval-delegation.entity';
import { EmployeeProfile } from '../../database/entities/employee-profile.entity';
import { User } from '../../database/entities/user.entity';
import {
  PaginationQueryDto,
  paginationSkipTake,
  toPaginatedResult,
  type PaginatedResult,
} from '../../common/dto/pagination-query.dto';
import { AuditService } from '../common-services/audit.service';
import { SequencesService } from '../common-services/sequences.service';
import type { RequestUser } from '../auth/jwt.strategy';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { CreateDelegationDto } from './dto/create-delegation.dto';
import type { CreateDirectoryUserDto } from './dto/create-directory-user.dto';
import type { UpdateDelegationDto } from './dto/update-delegation.dto';
import type { UpsertEmployeeProfileDto } from './dto/upsert-employee-profile.dto';

export type EmployeeProfileListItem = {
  id: string;
  userId: string;
  employeeCode: string;
  fullName: string;
  jobTitle: string | null;
  reportsToUserId: string | null;
  email: string;
  role: string;
  accountStatus: 'active' | 'inactive';
};

export type TenantDirectoryUser = {
  id: string;
  email: string;
  role: string;
  accountStatus: 'active' | 'inactive';
  lastLoginIp: string | null;
  lastLoginAt: Date | null;
};

export type DelegationListItem = {
  id: string;
  delegatorUserId: string;
  delegateUserId: string;
  delegatorEmail: string;
  delegateEmail: string;
  startsAt: string;
  endsAt: string;
  scope: string;
};

@Injectable()
export class EmployeesService {
  constructor(
    @InjectRepository(EmployeeProfile)
    private readonly profiles: Repository<EmployeeProfile>,
    @InjectRepository(ApprovalDelegation)
    private readonly delegations: Repository<ApprovalDelegation>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
    private readonly sequences: SequencesService,
  ) {}

  private requireTenant(user: RequestUser): string {
    if (!user.tenantId) {
      throw new ForbiddenException('Tenant context required');
    }
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  async listProfiles(
    user: RequestUser,
    query?: PaginationQueryDto,
    search?: string,
  ): Promise<
    EmployeeProfileListItem[] | PaginatedResult<EmployeeProfileListItem>
  > {
    const tenantId = this.requireTenant(user);
    const q = search?.trim();
    let emailUserIds: string[] = [];
    if (q) {
      const matched = await this.users.find({
        where: { tenantId, email: ILike(`%${q}%`) },
        select: ['id'],
      });
      emailUserIds = matched.map((u) => u.id);
    }
    const profileWhere = q
      ? [
          { tenantId, employeeCode: ILike(`%${q}%`) },
          { tenantId, fullName: ILike(`%${q}%`) },
          ...(emailUserIds.length
            ? [{ tenantId, userId: In(emailUserIds) }]
            : []),
        ]
      : { tenantId };
    const mapRow = (p: EmployeeProfile): EmployeeProfileListItem => ({
      id: p.id,
      userId: p.userId,
      employeeCode: p.employeeCode,
      fullName: p.fullName,
      jobTitle: p.jobTitle,
      reportsToUserId: p.reportsToUserId,
      email: p.user.email,
      role: p.user.role,
      accountStatus: p.user.accountStatus,
    });
    if (query) {
      const { skip, take, page, limit } = paginationSkipTake(query);
      const [rows, total] = await this.profiles.findAndCount({
        where: profileWhere,
        relations: { user: true },
        order: { employeeCode: 'ASC' },
        skip,
        take,
      });
      return toPaginatedResult(rows.map(mapRow), total, page, limit);
    }
    const rows = await this.profiles.find({
      where: profileWhere,
      relations: { user: true },
      order: { employeeCode: 'ASC' },
    });
    return rows.map(mapRow);
  }

  async listDirectoryUsers(user: RequestUser): Promise<TenantDirectoryUser[]> {
    const tenantId = this.requireTenant(user);
    const rows = await this.users.find({
      where: { tenantId, role: In(['buyer', 'platform_admin']) },
      order: { email: 'ASC' },
    });
    return rows.map((u) => ({
      id: u.id,
      email: u.email,
      role: u.role,
      accountStatus: u.accountStatus,
      lastLoginIp: u.lastLoginIp,
      lastLoginAt: u.lastLoginAt,
    }));
  }

  /**
   * Create a brand-new buyer login account inside the actor's tenant so
   * an employee profile can be created for someone who has no account
   * yet (instead of only picking from existing directory users).
   */
  async createDirectoryUser(
    dto: CreateDirectoryUserDto,
    actor: RequestUser,
  ): Promise<TenantDirectoryUser> {
    const tenantId = this.requireTenant(actor);
    const email = dto.email.trim().toLowerCase();
    const existing = await this.users.findOne({ where: { email } });
    if (existing) throw new ConflictException('Email already exists');

    const rounds = this.config.get('auth.bcryptRounds', { infer: true });
    const passwordHash = await bcrypt.hash(dto.password, rounds);
    const saved = await this.users.save(
      this.users.create({
        email,
        passwordHash,
        role: 'buyer',
        accountStatus: 'active',
        mustChangePassword: true,
        tenantId,
        supplierPortalRole: null,
      }),
    );
    await this.audit.log({
      tenantId,
      actorUserId: actor.sub,
      action: 'user.directory_created',
      resourceType: 'user',
      resourceId: saved.id,
      metadata: { email: saved.email, role: saved.role },
    });
    return {
      id: saved.id,
      email: saved.email,
      role: saved.role,
      accountStatus: saved.accountStatus,
      lastLoginIp: saved.lastLoginIp,
      lastLoginAt: saved.lastLoginAt,
    };
  }

  private async generateEmployeeCode(user: RequestUser): Promise<string> {
    const seq = await this.sequences.next(user, 'employee');
    return `NV-${String(seq.value).padStart(6, '0')}`;
  }

  async upsertProfile(dto: UpsertEmployeeProfileDto, user: RequestUser) {
    const target = await this.users.findOne({ where: { id: dto.userId } });
    if (!target?.tenantId) throw new NotFoundException('User not found');
    assertTenantAccess(target.tenantId, user);

    const requestedCode = dto.employeeCode?.trim() || null;
    let profile = await this.profiles.findOne({
      where: { userId: dto.userId },
    });
    if (!profile) {
      profile = this.profiles.create({
        userId: dto.userId,
        tenantId: target.tenantId,
        // Auto-generate from the tenant employee sequence when the
        // caller does not supply a code (NV-000001, NV-000002, ...).
        employeeCode: requestedCode ?? (await this.generateEmployeeCode(user)),
        fullName: dto.fullName.trim(),
        jobTitle: dto.jobTitle?.trim() ?? null,
        reportsToUserId: dto.reportsToUserId ?? null,
      });
    } else {
      // Keep the existing code unless a new one is explicitly supplied.
      if (requestedCode) profile.employeeCode = requestedCode;
      profile.fullName = dto.fullName.trim();
      profile.jobTitle = dto.jobTitle?.trim() ?? null;
      profile.reportsToUserId = dto.reportsToUserId ?? null;
    }

    try {
      const saved = await this.profiles.save(profile);
      await this.audit.log({
        tenantId: target.tenantId,
        actorUserId: user.sub,
        action: 'employee_profile.upserted',
        resourceType: 'employee_profile',
        resourceId: saved.id,
      });
      return saved;
    } catch {
      throw new ConflictException('Employee code already exists in tenant');
    }
  }

  async setAccountStatus(
    userId: string,
    status: 'active' | 'inactive',
    actor: RequestUser,
  ) {
    const target = await this.users.findOne({ where: { id: userId } });
    if (!target) throw new NotFoundException('User not found');
    if (target.tenantId) {
      assertTenantAccess(target.tenantId, actor);
    } else if (actor.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    target.accountStatus = status;
    await this.users.save(target);
    await this.audit.log({
      tenantId: target.tenantId,
      actorUserId: actor.sub,
      action: `user.account_${status}`,
      resourceType: 'user',
      resourceId: target.id,
    });
    return { id: target.id, accountStatus: target.accountStatus };
  }

  async listDelegations(
    user: RequestUser,
    query?: PaginationQueryDto,
    search?: string,
  ): Promise<DelegationListItem[] | PaginatedResult<DelegationListItem>> {
    const tenantId = this.requireTenant(user);
    const q = search?.trim();
    let emailUserIds: string[] = [];
    if (q) {
      const matched = await this.users.find({
        where: { tenantId, email: ILike(`%${q}%`) },
        select: ['id'],
      });
      emailUserIds = matched.map((u) => u.id);
    }
    const delegationWhere = q
      ? [
          { tenantId, scope: ILike(`%${q}%`) },
          ...(emailUserIds.length
            ? [
                { tenantId, delegatorUserId: In(emailUserIds) },
                { tenantId, delegateUserId: In(emailUserIds) },
              ]
            : []),
        ]
      : { tenantId };
    const { skip, take, page, limit } = query
      ? paginationSkipTake(query)
      : { skip: 0, take: 0, page: 1, limit: 20 };
    const [rows, total] = query
      ? await this.delegations.findAndCount({
          where: delegationWhere,
          order: { startsAt: 'DESC' },
          skip,
          take,
        })
      : [
          await this.delegations.find({
            where: delegationWhere,
            order: { startsAt: 'DESC' },
          }),
          0,
        ];
    if (rows.length === 0) {
      return query ? toPaginatedResult([], total, page, limit) : [];
    }
    const userIds = new Set<string>();
    for (const row of rows) {
      userIds.add(row.delegatorUserId);
      userIds.add(row.delegateUserId);
    }
    const directory = await this.users.find({
      where: { id: In([...userIds]) },
    });
    const emailById = new Map(directory.map((u) => [u.id, u.email]));
    const mapped = rows.map((row) => ({
      id: row.id,
      delegatorUserId: row.delegatorUserId,
      delegateUserId: row.delegateUserId,
      delegatorEmail: emailById.get(row.delegatorUserId) ?? row.delegatorUserId,
      delegateEmail: emailById.get(row.delegateUserId) ?? row.delegateUserId,
      startsAt: row.startsAt.toISOString(),
      endsAt: row.endsAt.toISOString(),
      scope: row.scope,
    }));
    return query ? toPaginatedResult(mapped, total, page, limit) : mapped;
  }

  async createDelegation(dto: CreateDelegationDto, actor: RequestUser) {
    const tenantId = actor.tenantId;
    if (!tenantId && actor.role !== 'platform_admin') {
      throw new ForbiddenException('Tenant context required');
    }
    const tid = dto.tenantId ?? tenantId;
    if (!tid) throw new ForbiddenException('tenantId required');
    assertTenantAccess(tid, actor);

    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);
    if (endsAt <= startsAt) {
      throw new BadRequestException('endsAt must be after startsAt');
    }

    const row = this.delegations.create({
      tenantId: tid,
      delegatorUserId: dto.delegatorUserId,
      delegateUserId: dto.delegateUserId,
      startsAt,
      endsAt,
      scope: dto.scope ?? 'approval',
    });
    const saved = await this.delegations.save(row);
    await this.audit.log({
      tenantId: tid,
      actorUserId: actor.sub,
      action: 'approval_delegation.created',
      resourceType: 'approval_delegation',
      resourceId: saved.id,
    });
    return saved;
  }
  async updateDelegation(
    id: string,
    dto: UpdateDelegationDto,
    actor: RequestUser,
  ): Promise<DelegationListItem> {
    const row = await this.delegations.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Delegation not found');
    assertTenantAccess(row.tenantId, actor);
    if (dto.delegatorUserId !== undefined)
      row.delegatorUserId = dto.delegatorUserId;
    if (dto.delegateUserId !== undefined)
      row.delegateUserId = dto.delegateUserId;
    if (dto.startsAt !== undefined) row.startsAt = new Date(dto.startsAt);
    if (dto.endsAt !== undefined) row.endsAt = new Date(dto.endsAt);
    if (dto.scope !== undefined) row.scope = dto.scope;
    if (row.endsAt <= row.startsAt) {
      throw new BadRequestException('endsAt must be after startsAt');
    }
    if (row.delegatorUserId === row.delegateUserId) {
      throw new BadRequestException('Delegator and delegate must differ');
    }
    const saved = await this.delegations.save(row);
    await this.audit.log({
      tenantId: row.tenantId,
      actorUserId: actor.sub,
      action: 'approval_delegation.updated',
      resourceType: 'approval_delegation',
      resourceId: saved.id,
    });
    const allResult = await this.listDelegations(actor);
    const all = Array.isArray(allResult) ? allResult : allResult.data;
    return (
      all.find((d) => d.id === saved.id) ??
      (saved as unknown as DelegationListItem)
    );
  }

  async deleteDelegation(id: string, actor: RequestUser) {
    const row = await this.delegations.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Delegation not found');
    assertTenantAccess(row.tenantId, actor);
    await this.delegations.delete({ id });
    await this.audit.log({
      tenantId: row.tenantId,
      actorUserId: actor.sub,
      action: 'approval_delegation.deleted',
      resourceType: 'approval_delegation',
      resourceId: id,
    });
    return { id, deleted: true };
  }
}
