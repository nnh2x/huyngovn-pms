import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { ItemCategory } from '../../database/entities/item-category.entity';
import {
  PaginationQueryDto,
  paginationSkipTake,
  toPaginatedResult,
  type PaginatedResult,
} from '../../common/dto/pagination-query.dto';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import { assertNoCategoryCycle } from './category-hierarchy';
import type { CreateItemCategoryDto } from './dto/create-item-category.dto';
import type { UpdateItemCategoryDto } from './dto/update-item-category.dto';

@Injectable()
export class ItemCategoriesService {
  constructor(
    @InjectRepository(ItemCategory)
    private readonly categories: Repository<ItemCategory>,
    private readonly audit: AuditService,
  ) {}

  async create(
    dto: CreateItemCategoryDto,
    user: RequestUser,
  ): Promise<ItemCategory> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);

    const dup = await this.categories.findOne({
      where: { tenantId: user.tenantId, code: dto.code.trim() },
    });
    if (dup)
      throw new ConflictException('Category code already exists in tenant');

    if (dto.parentId) {
      const parent = await this.categories.findOne({
        where: { id: dto.parentId, tenantId: user.tenantId },
      });
      if (!parent) throw new NotFoundException('Parent category not found');
      if (parent.status !== 'active') {
        throw new BadRequestException('Parent category must be active');
      }
    }

    const entity = this.categories.create({
      tenantId: user.tenantId,
      code: dto.code.trim(),
      name: dto.name.trim(),
      parentId: dto.parentId ?? null,
      status: 'active',
    });
    const saved = await this.categories.save(entity);

    await this.audit.log({
      tenantId: user.tenantId,
      actorUserId: user.sub,
      action: 'item_category.created',
      resourceType: 'item_category',
      resourceId: saved.id,
    });
    return saved;
  }

  async list(
    user: RequestUser,
    query?: PaginationQueryDto,
    search?: string,
  ): Promise<ItemCategory[] | PaginatedResult<ItemCategory>> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    const q = search?.trim();
    const where = q
      ? [
          { tenantId: user.tenantId, code: ILike(`%${q}%`) },
          { tenantId: user.tenantId, name: ILike(`%${q}%`) },
        ]
      : { tenantId: user.tenantId };
    if (query) {
      const { skip, take, page, limit } = paginationSkipTake(query);
      const [data, total] = await this.categories.findAndCount({
        where,
        order: { code: 'ASC' },
        skip,
        take,
      });
      return toPaginatedResult(data, total, page, limit);
    }
    return this.categories.find({
      where,
      order: { code: 'ASC' },
    });
  }

  async getOne(id: string, user: RequestUser): Promise<ItemCategory> {
    const category = await this.requireCategory(id);
    assertTenantAccess(category.tenantId, user);
    return category;
  }

  async update(
    id: string,
    dto: UpdateItemCategoryDto,
    user: RequestUser,
  ): Promise<ItemCategory> {
    const category = await this.requireCategory(id);
    assertTenantAccess(category.tenantId, user);

    if (dto.parentId !== undefined) {
      const parentId = dto.parentId;
      if (parentId) {
        const parent = await this.categories.findOne({
          where: { id: parentId, tenantId: category.tenantId },
        });
        if (!parent) throw new NotFoundException('Parent category not found');
      }
      const all = await this.categories.find({
        where: { tenantId: category.tenantId },
        select: ['id', 'parentId'],
      });
      assertNoCategoryCycle(all, category.id, parentId ?? null);
      category.parentId = parentId ?? null;
    }

    if (dto.name !== undefined) category.name = dto.name.trim();

    if (dto.status === 'inactive') {
      const childCount = await this.categories.count({
        where: {
          tenantId: category.tenantId,
          parentId: category.id,
          status: 'active',
        },
      });
      if (childCount > 0) {
        throw new BadRequestException('Deactivate child categories first');
      }
      category.status = 'inactive';
    } else if (dto.status === 'active') {
      category.status = 'active';
    }

    const saved = await this.categories.save(category);
    await this.audit.log({
      tenantId: category.tenantId,
      actorUserId: user.sub,
      action: 'item_category.updated',
      resourceType: 'item_category',
      resourceId: saved.id,
    });
    return saved;
  }

  async remove(id: string, user: RequestUser) {
    const category = await this.requireCategory(id);
    assertTenantAccess(category.tenantId, user);
    const children = await this.categories.count({
      where: { tenantId: category.tenantId, parentId: id },
    });
    if (children > 0) {
      throw new BadRequestException(
        'Category has child categories and cannot be deleted',
      );
    }
    try {
      await this.categories.delete({ id });
    } catch {
      throw new BadRequestException(
        'Category is in use by items and cannot be deleted',
      );
    }
    await this.audit.log({
      tenantId: category.tenantId,
      actorUserId: user.sub,
      action: 'item_category.deleted',
      resourceType: 'item_category',
      resourceId: id,
      metadata: { code: category.code },
    });
    return { id, deleted: true };
  }

  private async requireCategory(id: string): Promise<ItemCategory> {
    const category = await this.categories.findOne({ where: { id } });
    if (!category) throw new NotFoundException('Item category not found');
    return category;
  }
}
