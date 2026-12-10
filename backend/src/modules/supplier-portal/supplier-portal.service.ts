import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import type { AppConfiguration } from '../../config/configuration';
import { User } from '../../database/entities/user.entity';
import { SupplierProfile } from '../../database/entities/supplier-profile.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { canSupplierPortalManageTeam } from './supplier-portal-permissions';
import type { CreateTeamMemberDto } from './dto/create-team-member.dto';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import { TenantsService } from '../tenants/tenants.service';
import type { SupplierPortalRole } from '../auth/supplier-portal.types';

@Injectable()
export class SupplierPortalService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(SupplierProfile)
    private readonly supplierProfiles: Repository<SupplierProfile>,
    private readonly config: ConfigService<AppConfiguration, true>,
    private readonly tenants: TenantsService,
    private readonly audit: AuditService,
  ) {}

  async createTeamMember(
    dto: CreateTeamMemberDto,
    actor: RequestUser,
  ): Promise<Record<string, unknown>> {
    this.assertManager(actor);
    if (!actor.tenantId)
      throw new ForbiddenException('Tenant context required');

    const existing = await this.users.findOne({
      where: { email: dto.email.toLowerCase() },
    });
    if (existing) throw new ConflictException('Email already registered');

    const rounds = this.config.get('auth.bcryptRounds', { infer: true });
    const passwordHash = await bcrypt.hash(dto.password, rounds);
    const supplierProfile = await this.supplierProfiles.findOne({
      where: { tenantId: actor.tenantId },
      select: ['id'],
    });
    const user = this.users.create({
      email: dto.email.toLowerCase(),
      passwordHash,
      role: 'supplier',
      accountStatus: 'active',
      tenantId: actor.tenantId,
      supplierProfileId: supplierProfile?.id ?? null,
      supplierPortalRole: dto.portalRole,
    });
    await this.users.save(user);
    await this.tenants.attachUserToTenant(user.id, actor.tenantId);

    await this.audit.log({
      tenantId: actor.tenantId,
      actorUserId: actor.sub,
      action: 'supplier_portal.member_created',
      resourceType: 'user',
      resourceId: user.id,
      metadata: { portalRole: dto.portalRole },
    });
    return this.sanitize(user);
  }

  async listTeam(actor: RequestUser): Promise<Record<string, unknown>[]> {
    if (!actor.tenantId)
      throw new ForbiddenException('Tenant context required');
    assertTenantAccess(actor.tenantId, actor);
    if (actor.role !== 'supplier' && actor.role !== 'platform_admin') {
      throw new ForbiddenException();
    }

    const members = await this.users.find({
      where: { tenantId: actor.tenantId, role: 'supplier' },
      order: { createdAt: 'ASC' },
    });
    return members.map((u) => this.sanitize(u));
  }

  async updateTeamRole(
    userId: string,
    portalRole: SupplierPortalRole,
    actor: RequestUser,
  ): Promise<Record<string, unknown>> {
    this.assertManager(actor);
    const target = await this.requireTeamMember(userId, actor);
    if (target.id === actor.sub) {
      throw new ForbiddenException('Cannot change your own portal role');
    }
    target.supplierPortalRole = portalRole;
    const saved = await this.users.save(target);

    await this.audit.log({
      tenantId: actor.tenantId!,
      actorUserId: actor.sub,
      action: 'supplier_portal.role_updated',
      resourceType: 'user',
      resourceId: saved.id,
      metadata: { portalRole },
    });
    return this.sanitize(saved);
  }

  async setTeamMemberStatus(
    userId: string,
    status: 'active' | 'inactive',
    actor: RequestUser,
  ): Promise<Record<string, unknown>> {
    this.assertManager(actor);
    const target = await this.requireTeamMember(userId, actor);
    if (target.id === actor.sub) {
      throw new ForbiddenException('Cannot deactivate yourself');
    }
    target.accountStatus = status;
    const saved = await this.users.save(target);

    await this.audit.log({
      tenantId: actor.tenantId!,
      actorUserId: actor.sub,
      action: `supplier_portal.member_${status}`,
      resourceType: 'user',
      resourceId: saved.id,
    });
    return this.sanitize(saved);
  }

  private assertManager(actor: RequestUser): void {
    if (actor.role === 'platform_admin') return;
    if (actor.role !== 'supplier') throw new ForbiddenException();
    const portalRole = actor.supplierPortalRole ?? 'admin';
    if (!canSupplierPortalManageTeam(portalRole)) {
      throw new ForbiddenException('Supplier admin required');
    }
    if (!actor.tenantId)
      throw new ForbiddenException('Tenant context required');
    assertTenantAccess(actor.tenantId, actor);
  }

  private async requireTeamMember(
    userId: string,
    actor: RequestUser,
  ): Promise<User> {
    const target = await this.users.findOne({ where: { id: userId } });
    if (!target || target.role !== 'supplier' || !target.tenantId) {
      throw new NotFoundException('Team member not found');
    }
    assertTenantAccess(target.tenantId, actor);
    return target;
  }

  private sanitize(user: User): Record<string, unknown> {
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      accountStatus: user.accountStatus,
      tenantId: user.tenantId,
      supplierPortalRole: user.supplierPortalRole,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
