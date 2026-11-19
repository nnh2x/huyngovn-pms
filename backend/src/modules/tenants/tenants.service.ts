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
import type { CreateTenantDto } from './dto/create-tenant.dto';

@Injectable()
export class TenantsService {
  constructor(
    @InjectRepository(Tenant) private readonly tenants: Repository<Tenant>,
    @InjectRepository(TenantMembership)
    private readonly memberships: Repository<TenantMembership>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async create(dto: CreateTenantDto): Promise<Tenant> {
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
    return this.tenants.save(tenant);
  }

  async listAll(): Promise<Tenant[]> {
    return this.tenants.find({ order: { createdAt: 'DESC' } });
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