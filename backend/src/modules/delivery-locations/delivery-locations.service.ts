import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { DeliveryLocation } from '../../database/entities/delivery-location.entity';
import {
  PaginationQueryDto,
  paginationSkipTake,
  toPaginatedResult,
  type PaginatedResult,
} from '../../common/dto/pagination-query.dto';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { CreateDeliveryLocationDto } from './dto/create-delivery-location.dto';
import type { UpdateDeliveryLocationDto } from './dto/update-delivery-location.dto';

@Injectable()
export class DeliveryLocationsService {
  constructor(
    @InjectRepository(DeliveryLocation)
    private readonly locations: Repository<DeliveryLocation>,
    private readonly audit: AuditService,
  ) {}

  async create(
    dto: CreateDeliveryLocationDto,
    user: RequestUser,
  ): Promise<DeliveryLocation> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);

    const code = dto.code.trim().toUpperCase();
    const dup = await this.locations.findOne({
      where: { tenantId: user.tenantId, code },
    });
    if (dup)
      throw new ConflictException(
        'Delivery location code already exists in tenant',
      );

    const entity = this.locations.create({
      tenantId: user.tenantId,
      code,
      name: dto.name.trim(),
      addressLine1: dto.addressLine1.trim(),
      addressLine2: dto.addressLine2?.trim() ?? null,
      city: dto.city.trim(),
      postalCode: dto.postalCode?.trim() ?? null,
      country: (dto.country ?? 'VN').toUpperCase(),
      receivingContactName: dto.receivingContactName?.trim() ?? null,
      receivingContactPhone: dto.receivingContactPhone?.trim() ?? null,
      receivingContactEmail: dto.receivingContactEmail?.trim() ?? null,
      status: 'active',
    });
    const saved = await this.locations.save(entity);

    await this.audit.log({
      tenantId: user.tenantId,
      actorUserId: user.sub,
      action: 'delivery_location.created',
      resourceType: 'delivery_location',
      resourceId: saved.id,
    });
    return saved;
  }

  async list(
    user: RequestUser,
    query?: PaginationQueryDto,
    search?: string,
  ): Promise<DeliveryLocation[] | PaginatedResult<DeliveryLocation>> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    const q = search?.trim();
    const where = q
      ? [
          { tenantId: user.tenantId, code: ILike(`%${q}%`) },
          { tenantId: user.tenantId, name: ILike(`%${q}%`) },
          { tenantId: user.tenantId, city: ILike(`%${q}%`) },
        ]
      : { tenantId: user.tenantId };
    if (query) {
      const { skip, take, page, limit } = paginationSkipTake(query);
      const [data, total] = await this.locations.findAndCount({
        where,
        order: { code: 'ASC' },
        skip,
        take,
      });
      return toPaginatedResult(data, total, page, limit);
    }
    return this.locations.find({
      where,
      order: { code: 'ASC' },
    });
  }

  async listActive(user: RequestUser): Promise<DeliveryLocation[]> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return this.locations.find({
      where: { tenantId: user.tenantId, status: 'active' },
      order: { code: 'ASC' },
    });
  }

  async getOne(id: string, user: RequestUser): Promise<DeliveryLocation> {
    const location = await this.requireLocation(id);
    assertTenantAccess(location.tenantId, user);
    return location;
  }

  async update(
    id: string,
    dto: UpdateDeliveryLocationDto,
    user: RequestUser,
  ): Promise<DeliveryLocation> {
    const location = await this.requireLocation(id);
    assertTenantAccess(location.tenantId, user);

    if (dto.name !== undefined) location.name = dto.name.trim();
    if (dto.addressLine1 !== undefined)
      location.addressLine1 = dto.addressLine1.trim();
    if (dto.addressLine2 !== undefined) {
      location.addressLine2 = dto.addressLine2?.trim() ?? null;
    }
    if (dto.city !== undefined) location.city = dto.city.trim();
    if (dto.postalCode !== undefined)
      location.postalCode = dto.postalCode?.trim() ?? null;
    if (dto.country !== undefined) location.country = dto.country.toUpperCase();
    if (dto.receivingContactName !== undefined) {
      location.receivingContactName = dto.receivingContactName?.trim() ?? null;
    }
    if (dto.receivingContactPhone !== undefined) {
      location.receivingContactPhone =
        dto.receivingContactPhone?.trim() ?? null;
    }
    if (dto.receivingContactEmail !== undefined) {
      location.receivingContactEmail =
        dto.receivingContactEmail?.trim() ?? null;
    }
    if (dto.status !== undefined) location.status = dto.status;

    const saved = await this.locations.save(location);
    await this.audit.log({
      tenantId: location.tenantId,
      actorUserId: user.sub,
      action: 'delivery_location.updated',
      resourceType: 'delivery_location',
      resourceId: saved.id,
    });
    return saved;
  }

  async remove(id: string, user: RequestUser) {
    const location = await this.requireLocation(id);
    assertTenantAccess(location.tenantId, user);
    try {
      await this.locations.delete({ id });
    } catch {
      throw new BadRequestException(
        'Delivery location is in use and cannot be deleted',
      );
    }
    await this.audit.log({
      tenantId: location.tenantId,
      actorUserId: user.sub,
      action: 'delivery_location.deleted',
      resourceType: 'delivery_location',
      resourceId: id,
      metadata: { code: location.code },
    });
    return { id, deleted: true };
  }

  private async requireLocation(id: string): Promise<DeliveryLocation> {
    const location = await this.locations.findOne({ where: { id } });
    if (!location) throw new NotFoundException('Delivery location not found');
    return location;
  }
}
