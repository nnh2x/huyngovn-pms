import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ApprovalDelegation } from '../../database/entities/approval-delegation.entity';
import { EmployeeProfile } from '../../database/entities/employee-profile.entity';
import { User } from '../../database/entities/user.entity';
import { AuditService } from '../common-services/audit.service';
import type { RequestUser } from '../auth/jwt.strategy';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { CreateDelegationDto } from './dto/create-delegation.dto';
import type { UpsertEmployeeProfileDto } from './dto/upsert-employee-profile.dto';

@Injectable()
export class EmployeesService {
  constructor(
    @InjectRepository(EmployeeProfile)
    private readonly profiles: Repository<EmployeeProfile>,
    @InjectRepository(ApprovalDelegation)
    private readonly delegations: Repository<ApprovalDelegation>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly audit: AuditService,
  ) {}

  async upsertProfile(dto: UpsertEmployeeProfileDto, user: RequestUser) {
    const target = await this.users.findOne({ where: { id: dto.userId } });
    if (!target?.tenantId) throw new NotFoundException('User not found');
    assertTenantAccess(target.tenantId, user);

    let profile = await this.profiles.findOne({
      where: { userId: dto.userId },
    });
    if (!profile) {
      profile = this.profiles.create({
        userId: dto.userId,
        tenantId: target.tenantId,
        employeeCode: dto.employeeCode.trim(),
        fullName: dto.fullName.trim(),
        jobTitle: dto.jobTitle?.trim() ?? null,
        reportsToUserId: dto.reportsToUserId ?? null,
      });
    } else {
      profile.employeeCode = dto.employeeCode.trim();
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
}
