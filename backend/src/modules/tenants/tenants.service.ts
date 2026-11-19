import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TenantMembership } from '../../database/entities/tenant-membership.entity';
import { Tenant } from '../../database/entities/tenant.entity';
import { User } from '../../database/entities/user.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { assertTenantAccess } from './tenant-access';
import { AuditService } from '../common-services/audit.service';
import type { CreateTenantDto } from './dto/create-tenant.dto';
import {
  PaginationQueryDto,
  paginationSkipTake,
  toPaginatedResult,
  type PaginatedResult,
} from '../../common/dto/pagination-query.dto';

@Injectable()
export class TenantsService {
  constructor(
    @InjectRepository(Tenant) private readonly tenants: Repository<Tenant>,
    @InjectRepository(TenantMembership)
    private readonly memberships: Repository<TenantMembership>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly audit: AuditService,
  ) {}

  async create(
    dto: CreateTenantDto,
    actorUserId?: string | null,
  ): Promise<Tenant> {
    const slug = dto.slug.toLowerCase();
    const existing = await this.tenants.findOne({ where: { slug } });
    if (existing) {
      throw new ConflictException('Tenant slug already exists');
    }
    const tenant = this.tenants.create({
      slug,
      name: dto.name.trim(),
      status: 'active',
    });
    const saved = await this.tenants.save(tenant);
    await this.audit.log({
      tenantId: saved.id,
      actorUserId: actorUserId ?? null,
      action: 'tenant.created',
      resourceType: 'tenant',
      resourceId: saved.id,
      metadata: { slug: saved.slug },
    });
    return saved;
  }

  async listAll(query: PaginationQueryDto): Promise<PaginatedResult<Tenant>> {
    const { skip, take, page, limit } = paginationSkipTake(query);
    const [data, total] = await this.tenants.findAndCount({
      order: { createdAt: 'DESC' },
      skip,
      take,
    });
    return toPaginatedResult(data, total, page, limit);
  }

  async getByIdForUser(id: string, user: RequestUser): Promise<Tenant> {
    assertTenantAccess(id, user);
    return this.requireActiveTenant(id);
  }

  async getMine(user: RequestUser): Promise<Tenant> {
    if (!user.tenantId) {
      throw new ForbiddenException('No tenant context on this account');
    }
    return this.requireActiveTenant(user.tenantId);
  }

  async requireActiveTenant(tenantId: string): Promise<Tenant> {
    const tenant = await this.tenants.findOne({ where: { id: tenantId } });
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }
    if (tenant.status !== 'active') {
      throw new ForbiddenException('Tenant is not active');
    }
    return tenant;
  }

  async attachUserToTenant(userId: string, tenantId: string): Promise<void> {
    const membership = this.memberships.create({ userId, tenantId });
    await this.memberships.save(membership);
  }
}
