import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ItemCategory } from '../../database/entities/item-category.entity';
import { ItemMaster } from '../../database/entities/item-master.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { CreateItemDto } from './dto/create-item.dto';
import type { UpdateItemDto } from './dto/update-item.dto';
import { toItemSnapshot, type ItemSnapshot } from './item-snapshot';

@Injectable()
export class ItemsService {
  constructor(
    @InjectRepository(ItemMaster)
    private readonly items: Repository<ItemMaster>,
    @InjectRepository(ItemCategory)
    private readonly categories: Repository<ItemCategory>,
    private readonly audit: AuditService,
  ) {}

  async create(dto: CreateItemDto, user: RequestUser): Promise<ItemMaster> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    await this.validateCategory(dto.categoryId, user.tenantId);

    const dup = await this.items.findOne({
      where: { tenantId: user.tenantId, itemCode: dto.itemCode.trim() },
    });
    if (dup) throw new ConflictException('Item code already exists');

    const item = this.items.create({
      tenantId: user.tenantId,
      itemCode: dto.itemCode.trim(),
      name: dto.name.trim(),
      itemType: dto.itemType ?? 'goods',
      categoryId: dto.categoryId ?? null,
      defaultUomCode: dto.defaultUomCode?.trim() ?? null,
      technicalSpecs: dto.technicalSpecs ?? null,
      defaultTaxRate:
        dto.defaultTaxRate !== undefined ? dto.defaultTaxRate.toFixed(2) : null,
      nonCatalogRequest: dto.nonCatalogRequest ?? false,
      status: 'active',
    });
    const saved = await this.items.save(item);
    await this.audit.log({
      tenantId: user.tenantId,
      actorUserId: user.sub,
      action: 'item_master.created',
      resourceType: 'item_master',
      resourceId: saved.id,
    });
    return saved;
  }

  async list(user: RequestUser): Promise<ItemMaster[]> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return this.items.find({
      where: { tenantId: user.tenantId },
      order: { itemCode: 'ASC' },
    });
  }

  async getOne(id: string, user: RequestUser): Promise<ItemMaster> {
    const item = await this.requireItem(id);
    assertTenantAccess(item.tenantId, user);
    return item;
  }

  async getSnapshot(id: string, user: RequestUser): Promise<ItemSnapshot> {
    const item = await this.getOne(id, user);
    if (item.status !== 'active') {
      throw new BadRequestException('Item is not active');
    }
    return toItemSnapshot(item);
  }

  async update(
    id: string,
    dto: UpdateItemDto,
    user: RequestUser,
  ): Promise<ItemMaster> {
    const item = await this.requireItem(id);
    assertTenantAccess(item.tenantId, user);

    if (dto.categoryId !== undefined && dto.categoryId !== null) {
      await this.validateCategory(dto.categoryId, item.tenantId);
      item.categoryId = dto.categoryId;
    } else if (dto.categoryId === null) {
      item.categoryId = null;
    }

    if (dto.name !== undefined) item.name = dto.name.trim();
    if (dto.itemType !== undefined) item.itemType = dto.itemType;
    if (dto.defaultUomCode !== undefined) {
      item.defaultUomCode = dto.defaultUomCode?.trim() ?? null;
    }
    if (dto.technicalSpecs !== undefined)
      item.technicalSpecs = dto.technicalSpecs;
    if (dto.defaultTaxRate !== undefined) {
      item.defaultTaxRate =
        dto.defaultTaxRate === null ? null : dto.defaultTaxRate.toFixed(2);
    }
    if (dto.nonCatalogRequest !== undefined) {
      item.nonCatalogRequest = dto.nonCatalogRequest;
    }
    if (dto.status !== undefined) item.status = dto.status;

    const saved = await this.items.save(item);
    await this.audit.log({
      tenantId: item.tenantId,
      actorUserId: user.sub,
      action: 'item_master.updated',
      resourceType: 'item_master',
      resourceId: saved.id,
    });
    return saved;
  }

  async remove(id: string, user: RequestUser) {
    const item = await this.requireItem(id);
    assertTenantAccess(item.tenantId, user);
    try {
      await this.items.delete({ id });
    } catch {
      throw new BadRequestException(
        'Item is in use and cannot be deleted (inactivate it instead)',
      );
    }
    await this.audit.log({
      tenantId: item.tenantId,
      actorUserId: user.sub,
      action: 'item_master.deleted',
      resourceType: 'item_master',
      resourceId: id,
      metadata: { itemCode: item.itemCode },
    });
    return { id, deleted: true };
  }

  private async validateCategory(
    categoryId: string | undefined,
    tenantId: string,
  ): Promise<void> {
    if (!categoryId) return;
    const category = await this.categories.findOne({
      where: { id: categoryId, tenantId },
    });
    if (!category || category.status !== 'active') {
      throw new BadRequestException('Invalid or inactive category');
    }
  }

  private async requireItem(id: string): Promise<ItemMaster> {
    const item = await this.items.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Item not found');
    return item;
  }
}
