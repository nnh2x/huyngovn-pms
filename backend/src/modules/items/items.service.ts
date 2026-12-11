import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, In, Repository } from 'typeorm';
import { ItemCategory } from '../../database/entities/item-category.entity';
import { ItemMaster } from '../../database/entities/item-master.entity';
import { ItemMasterCategory } from '../../database/entities/item-master-category.entity';
import {
  PaginationQueryDto,
  paginationSkipTake,
  toPaginatedResult,
  type PaginatedResult,
} from '../../common/dto/pagination-query.dto';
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
    @InjectRepository(ItemMasterCategory)
    private readonly itemCategories: Repository<ItemMasterCategory>,
    private readonly audit: AuditService,
  ) {}

  async create(dto: CreateItemDto, user: RequestUser): Promise<ItemMaster> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    const categoryIds = await this.validateCategories(
      dto.categoryIds ?? (dto.categoryId ? [dto.categoryId] : []),
      user.tenantId,
    );

    const dup = await this.items.findOne({
      where: { tenantId: user.tenantId, itemCode: dto.itemCode.trim() },
    });
    if (dup) throw new ConflictException('Item code already exists');

    const item = this.items.create({
      tenantId: user.tenantId,
      itemCode: dto.itemCode.trim(),
      name: dto.name.trim(),
      itemType: dto.itemType ?? 'goods',
      categoryId: categoryIds[0] ?? null,
      defaultUomCode: dto.defaultUomCode?.trim() ?? null,
      technicalSpecs: dto.technicalSpecs ?? null,
      defaultTaxRate:
        dto.defaultTaxRate !== undefined ? dto.defaultTaxRate.toFixed(2) : null,
      nonCatalogRequest: dto.nonCatalogRequest ?? false,
      status: 'active',
    });
    const saved = await this.items.save(item);
    if (categoryIds.length)
      await this.itemCategories.save(
        categoryIds.map((categoryId) =>
          this.itemCategories.create({ itemMasterId: saved.id, categoryId }),
        ),
      );
    await this.audit.log({
      tenantId: user.tenantId,
      actorUserId: user.sub,
      action: 'item_master.created',
      resourceType: 'item_master',
      resourceId: saved.id,
    });
    return { ...saved, categoryIds };
  }

  async list(
    user: RequestUser,
    query?: PaginationQueryDto,
    search?: string,
  ): Promise<
    | (ItemMaster & { categoryIds: string[] })[]
    | PaginatedResult<ItemMaster & { categoryIds: string[] }>
  > {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    const q = search?.trim();
    const where = q
      ? [
          { tenantId: user.tenantId, itemCode: ILike(`%${q}%`) },
          { tenantId: user.tenantId, name: ILike(`%${q}%`) },
        ]
      : { tenantId: user.tenantId };
    const mapRow = (row: ItemMaster) => ({
      ...row,
      categoryIds: row.categoryRows.map((category) => category.categoryId),
    });
    if (query) {
      const { skip, take, page, limit } = paginationSkipTake(query);
      const [rows, total] = await this.items.findAndCount({
        where,
        relations: { categoryRows: true },
        order: { itemCode: 'ASC' },
        skip,
        take,
      });
      return toPaginatedResult(rows.map(mapRow), total, page, limit);
    }
    const rows = await this.items.find({
      where,
      relations: { categoryRows: true },
      order: { itemCode: 'ASC' },
    });
    return rows.map(mapRow);
  }

  async getOne(id: string, user: RequestUser): Promise<ItemMaster> {
    const item = await this.requireItem(id);
    assertTenantAccess(item.tenantId, user);
    const row = await this.items.findOne({
      where: { id },
      relations: { categoryRows: true },
    });
    return {
      ...item,
      categoryIds:
        row?.categoryRows.map((category) => category.categoryId) ??
        (item.categoryId ? [item.categoryId] : []),
    };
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
    if (dto.categoryIds !== undefined) {
      const categoryIds = await this.validateCategories(
        dto.categoryIds,
        item.tenantId,
      );
      await this.itemCategories.delete({ itemMasterId: item.id });
      if (categoryIds.length)
        await this.itemCategories.save(
          categoryIds.map((categoryId) =>
            this.itemCategories.create({ itemMasterId: item.id, categoryId }),
          ),
        );
      item.categoryId = categoryIds[0] ?? null;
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

  private async validateCategories(
    categoryIds: string[],
    tenantId: string,
  ): Promise<string[]> {
    const unique = [...new Set(categoryIds)];
    if (!unique.length) return unique;
    const rows = await this.categories.find({
      where: { id: In(unique), tenantId },
    });
    if (
      rows.length !== unique.length ||
      rows.some((row) => row.status !== 'active')
    ) {
      throw new BadRequestException('Invalid or inactive category');
    }
    return unique;
  }

  private async requireItem(id: string): Promise<ItemMaster> {
    const item = await this.items.findOne({ where: { id } });
    if (!item) throw new NotFoundException('Item not found');
    return item;
  }
}
