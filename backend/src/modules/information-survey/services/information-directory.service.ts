import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { CostCenter } from '../../../database/entities/cost-center.entity';
import { InformationRequestTarget } from '../../../database/entities/information-request-target.entity';
import { ItemMaster } from '../../../database/entities/item-master.entity';
import { OrgUnit } from '../../../database/entities/org-unit.entity';
import { SupplierProfile } from '../../../database/entities/supplier-profile.entity';
import { User } from '../../../database/entities/user.entity';
import {
  paginationSkipTake,
  toPaginatedResult,
} from '../../../common/dto/pagination-query.dto';
import type { RequestUser } from '../../auth/jwt.strategy';
import { InformationAccessService } from './information-access.service';

type DirectoryQuery = {
  page?: number;
  limit?: number;
  search?: string;
  tenantId?: string;
};

/** Tenant-scoped master-data lookups for dynamic selectors (search + paging, never full loads). */
@Injectable()
export class InformationDirectoryService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(SupplierProfile)
    private readonly suppliers: Repository<SupplierProfile>,
    @InjectRepository(ItemMaster)
    private readonly items: Repository<ItemMaster>,
    @InjectRepository(OrgUnit) private readonly orgUnits: Repository<OrgUnit>,
    @InjectRepository(CostCenter)
    private readonly costCenters: Repository<CostCenter>,
    @InjectRepository(InformationRequestTarget)
    private readonly targets: Repository<InformationRequestTarget>,
    private readonly access: InformationAccessService,
  ) {}

  /**
   * Buyer/platform users always use their JWT tenant. A supplier may name
   * the buyer tenant of a request they are assigned to (selector fields in
   * that request's form refer to buyer master data); the override is
   * accepted only when a matching assignment exists for their profile.
   */
  private async resolveTenantId(
    user: RequestUser,
    override?: string,
  ): Promise<string> {
    const own = this.access.tenantId(user);
    if (!override || override === own || this.access.isPlatform(user))
      return own;
    if (user.role !== 'supplier') return own;
    const supplierId = await this.access.supplierProfileIdForUser(user);
    if (!supplierId) return own;
    const assignment = await this.targets.findOne({
      where: { tenantId: override, supplierId },
    });
    return assignment ? override : own;
  }

  async listUsers(user: RequestUser, query: DirectoryQuery) {
    const tenantId = await this.resolveTenantId(user, query.tenantId);
    const { skip, take, page, limit } = paginationSkipTake(query);
    const qb = this.users
      .createQueryBuilder('u')
      .where('u.tenant_id = :tenantId', { tenantId })
      .andWhere('u.account_status = :status', { status: 'active' })
      .orderBy('u.email', 'ASC');
    if (query.search?.trim()) {
      qb.andWhere('u.email ILIKE :s', { s: `%${query.search.trim()}%` });
    }
    const [data, total] = await qb.skip(skip).take(take).getManyAndCount();
    return toPaginatedResult(
      data.map((u) => ({
        id: u.id,
        label: u.email,
        role: u.role,
        supplierProfileId: u.supplierProfileId,
      })),
      total,
      page,
      limit,
    );
  }

  async listSuppliers(user: RequestUser, query: DirectoryQuery) {
    const tenantId = await this.resolveTenantId(user, query.tenantId);
    const { skip, take, page, limit } = paginationSkipTake(query);
    const qb = this.suppliers
      .createQueryBuilder('s')
      .where('(s.tenant_id = :tenantId OR s.buyer_tenant_id = :tenantId)', {
        tenantId,
      })
      .orderBy('s.legal_name', 'ASC');
    const search = query.search?.trim();
    if (search) {
      qb.andWhere(
        new Brackets((w) => {
          w.where('s.legal_name ILIKE :s', { s: `%${search}%` }).orWhere(
            's.tax_id ILIKE :s',
            { s: `%${search}%` },
          );
        }),
      );
    }
    const [data, total] = await qb.skip(skip).take(take).getManyAndCount();
    return toPaginatedResult(
      data.map((s) => ({
        id: s.id,
        label: s.legalName,
        taxId: s.taxId,
        status: s.status,
      })),
      total,
      page,
      limit,
    );
  }

  async listItems(user: RequestUser, query: DirectoryQuery) {
    const tenantId = await this.resolveTenantId(user, query.tenantId);
    const { skip, take, page, limit } = paginationSkipTake(query);
    const qb = this.items
      .createQueryBuilder('i')
      .where('i.tenant_id = :tenantId', { tenantId })
      .andWhere('i.status = :status', { status: 'active' })
      .orderBy('i.item_code', 'ASC');
    const search = query.search?.trim();
    if (search) {
      qb.andWhere(
        new Brackets((w) => {
          w.where('i.item_code ILIKE :s', { s: `%${search}%` }).orWhere(
            'i.name ILIKE :s',
            { s: `%${search}%` },
          );
        }),
      );
    }
    const [data, total] = await qb.skip(skip).take(take).getManyAndCount();
    return toPaginatedResult(
      data.map((i) => ({
        id: i.id,
        label: `${i.itemCode} — ${i.name}`,
        itemCode: i.itemCode,
        name: i.name,
        categoryId: i.categoryId,
        uomCode: i.defaultUomCode,
      })),
      total,
      page,
      limit,
    );
  }

  async listOrgUnits(
    user: RequestUser,
    query: DirectoryQuery & { type?: string },
  ) {
    const tenantId = this.access.tenantId(user);
    const { skip, take, page, limit } = paginationSkipTake(query);
    const qb = this.orgUnits
      .createQueryBuilder('o')
      .where('o.tenant_id = :tenantId', { tenantId })
      .orderBy('o.code', 'ASC');
    if (query.type) qb.andWhere('o.type = :type', { type: query.type });
    const search = query.search?.trim();
    if (search) {
      qb.andWhere(
        new Brackets((w) => {
          w.where('o.code ILIKE :s', { s: `%${search}%` }).orWhere(
            'o.name ILIKE :s',
            { s: `%${search}%` },
          );
        }),
      );
    }
    const [data, total] = await qb.skip(skip).take(take).getManyAndCount();
    return toPaginatedResult(
      data.map((o) => ({
        id: o.id,
        label: `${o.code} — ${o.name}`,
        code: o.code,
        name: o.name,
        type: o.type,
        parentId: o.parentId,
      })),
      total,
      page,
      limit,
    );
  }

  async listCostCenters(user: RequestUser, query: DirectoryQuery) {
    const tenantId = await this.resolveTenantId(user, query.tenantId);
    const { skip, take, page, limit } = paginationSkipTake(query);
    const qb = this.costCenters
      .createQueryBuilder('c')
      .where('c.tenant_id = :tenantId', { tenantId })
      .orderBy('c.code', 'ASC');
    const search = query.search?.trim();
    if (search) {
      qb.andWhere(
        new Brackets((w) => {
          w.where('c.code ILIKE :s', { s: `%${search}%` }).orWhere(
            'c.name ILIKE :s',
            { s: `%${search}%` },
          );
        }),
      );
    }
    const [data, total] = await qb.skip(skip).take(take).getManyAndCount();
    return toPaginatedResult(
      data.map((c) => ({
        id: c.id,
        label: `${c.code} — ${c.name}`,
        code: c.code,
        name: c.name,
        status: c.status,
      })),
      total,
      page,
      limit,
    );
  }
}
