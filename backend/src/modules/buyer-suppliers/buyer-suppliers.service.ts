import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { DataSource, In, IsNull, Not, Repository } from 'typeorm';
import type { AppConfiguration } from '../../config/configuration';
import { AuditEvent } from '../../database/entities/audit-event.entity';
import { BuyerSupplierRelationship } from '../../database/entities/buyer-supplier-relationship.entity';
import { ItemCategory } from '../../database/entities/item-category.entity';
import { RefreshSession } from '../../database/entities/refresh-session.entity';
import { SupplierProfile } from '../../database/entities/supplier-profile.entity';
import { SupplierProfileCategory } from '../../database/entities/supplier-profile-category.entity';
import { TenantMembership } from '../../database/entities/tenant-membership.entity';
import { Tenant } from '../../database/entities/tenant.entity';
import { User } from '../../database/entities/user.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import {
  assertBuyerStatusTransition,
  canSupplierAccept,
} from './buyer-supplier-status';
import type { InviteSupplierDto } from './dto/invite-supplier.dto';
import type { CreateDirectoryEntryDto } from './dto/create-directory-entry.dto';
import type { UpdateDirectoryEntryDto } from './dto/update-directory-entry.dto';
import {
  PaginationQueryDto,
  paginationSkipTake,
  toPaginatedResult,
  type PaginatedResult,
} from '../../common/dto/pagination-query.dto';

type BuyerSupplierDirectoryRecord = Pick<
  SupplierProfile,
  | 'id'
  | 'buyerTenantId'
  | 'legalName'
  | 'taxId'
  | 'legalAddress'
  | 'contactName'
  | 'contactEmail'
  | 'contactPhone'
  | 'bankName'
  | 'bankAccountNumber'
  | 'bankAccountName'
  | 'status'
  | 'createdAt'
  | 'updatedAt'
> & {
  buyerTenantId: string;
  categories: string[];
  status: SupplierProfile['status'];
  initialPasswordPending: boolean;
};

export type ApprovedSupplierDirectoryRecord = BuyerSupplierDirectoryRecord & {
  supplierEmail: string;
  initialPassword: string;
};

export type BuyerSupplierLinkView = Pick<
  BuyerSupplierRelationship,
  | 'id'
  | 'buyerTenantId'
  | 'supplierTenantId'
  | 'supplierProfileId'
  | 'status'
  | 'categories'
  | 'createdAt'
  | 'updatedAt'
> & {
  legalName: string;
  taxId: string;
  supplierTenantName: string;
  supplierTenantSlug: string;
};

/**
 * One row of the merged Suppliers master-data table: linked suppliers
 * enriched with their directory profile, plus directory entries that are
 * not linked yet. Mirrors the shape the frontend table has always used.
 */
export type MergedBuyerSupplierRow =
  | (BuyerSupplierLinkView &
      Omit<
        Partial<BuyerSupplierDirectoryRecord>,
        'status' | 'id' | 'buyerTenantId' | 'createdAt' | 'updatedAt'
      > & {
        rowType: 'link';
        directoryProfileId?: string;
        directoryStatus?: SupplierProfile['status'];
      })
  | (BuyerSupplierDirectoryRecord & { rowType: 'directory' });

@Injectable()
export class BuyerSuppliersService {
  constructor(
    @InjectRepository(BuyerSupplierRelationship)
    private readonly links: Repository<BuyerSupplierRelationship>,
    @InjectRepository(SupplierProfile)
    private readonly supplierProfiles: Repository<SupplierProfile>,
    @InjectRepository(Tenant)
    private readonly tenants: Repository<Tenant>,
    @InjectRepository(ItemCategory)
    private readonly categories: Repository<ItemCategory>,
    private readonly audit: AuditService,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly config: ConfigService<AppConfiguration, true>,
  ) {}

  async createDirectoryEntry(
    dto: CreateDirectoryEntryDto,
    user: RequestUser,
  ): Promise<BuyerSupplierDirectoryRecord> {
    const buyerTenantId = this.requireBuyerTenant(user);
    const taxId = dto.taxId.trim();
    const duplicate = await this.supplierProfiles.findOne({
      where: { buyerTenantId, taxId },
    });
    if (duplicate)
      throw new ConflictException('Supplier tax ID already exists');

    const categoryIds = await this.requireActiveCategories(
      dto.categories ?? [],
      buyerTenantId,
    );
    const bankFields = [
      dto.bankName,
      dto.bankAccountNumber,
      dto.bankAccountName,
    ];
    if (
      bankFields.some(Boolean) &&
      bankFields.some((field) => !field?.trim())
    ) {
      throw new BadRequestException('Complete all bank account fields');
    }

    const entry = this.supplierProfiles.create({
      buyerTenantId,
      tenantId: null,
      legalName: dto.legalName.trim(),
      taxId,
      legalAddress: dto.legalAddress.trim(),
      contactName: dto.contactName.trim(),
      contactEmail: dto.contactEmail.trim().toLowerCase(),
      contactPhone: dto.contactPhone.trim(),
      bankName: dto.bankName?.trim() || null,
      bankAccountNumber: dto.bankAccountNumber?.trim() || null,
      bankAccountName: dto.bankAccountName?.trim() || null,
      categoryRows: categoryIds.map((categoryId) => ({ categoryId })),
      status: 'draft',
      rejectionReason: null,
    });
    const saved = await this.supplierProfiles.save(entry);
    await this.audit.log({
      tenantId: buyerTenantId,
      actorUserId: user.sub,
      action: 'buyer_supplier.directory_entry_created',
      resourceType: 'supplier_profile',
      resourceId: saved.id,
    });
    return { ...this.toDirectoryRecord(saved), categories: categoryIds };
  }

  async listDirectory(
    user: RequestUser,
    query?: PaginationQueryDto,
  ): Promise<
    | BuyerSupplierDirectoryRecord[]
    | PaginatedResult<BuyerSupplierDirectoryRecord>
  > {
    const buyerTenantId = this.requireBuyerTenant(user);
    if (query) {
      const { skip, take, page, limit } = paginationSkipTake(query);
      const [profiles, total] = await this.supplierProfiles.findAndCount({
        where: { buyerTenantId },
        relations: { categoryRows: true },
        order: { createdAt: 'DESC' },
        skip,
        take,
      });
      return toPaginatedResult(
        await this.mapDirectoryProfiles(profiles),
        total,
        page,
        limit,
      );
    }
    const profiles = await this.supplierProfiles.find({
      where: { buyerTenantId },
      relations: { categoryRows: true },
      order: { createdAt: 'DESC' },
    });
    return this.mapDirectoryProfiles(profiles);
  }

  private async mapDirectoryProfiles(
    profiles: SupplierProfile[],
  ): Promise<BuyerSupplierDirectoryRecord[]> {
    const pendingProfileIds = profiles.map((profile) => profile.id);
    const pendingUsers = pendingProfileIds.length
      ? await this.dataSource.getRepository(User).find({
          where: {
            supplierProfileId: In(pendingProfileIds),
            role: 'supplier',
            mustChangePassword: true,
          },
          select: ['supplierProfileId'],
        })
      : [];
    const pendingProfileIdSet = new Set(
      pendingUsers.map((supplier) => supplier.supplierProfileId),
    );
    return profiles.map((profile) => ({
      ...this.toDirectoryRecord(profile),
      categories: profile.categoryRows.map(({ categoryId }) => categoryId),
      initialPasswordPending: Boolean(pendingProfileIdSet.has(profile.id)),
    }));
  }

  async updateDirectoryEntry(
    id: string,
    dto: UpdateDirectoryEntryDto,
    user: RequestUser,
  ): Promise<BuyerSupplierDirectoryRecord> {
    const buyerTenantId = this.requireBuyerTenant(user);
    return this.dataSource.transaction(async (manager) => {
      const profile = await manager.findOne(SupplierProfile, {
        where: { id, buyerTenantId },
        relations: { categoryRows: true },
      });
      if (!profile) throw new NotFoundException('Supplier not found');

      const identityEditable = profile.status !== 'approved';
      if (identityEditable && dto.taxId && dto.taxId.trim() !== profile.taxId) {
        const duplicate = await manager.findOne(SupplierProfile, {
          where: { buyerTenantId, taxId: dto.taxId.trim() },
        });
        if (duplicate) {
          throw new ConflictException('Supplier tax ID already exists');
        }
      }

      const nextBankName = dto.bankName ?? profile.bankName;
      const nextBankNumber = dto.bankAccountNumber ?? profile.bankAccountNumber;
      const nextBankAccountName =
        dto.bankAccountName ?? profile.bankAccountName;
      const bankFields = [nextBankName, nextBankNumber, nextBankAccountName];
      if (
        bankFields.some(Boolean) &&
        bankFields.some((field) => !field?.trim())
      ) {
        throw new BadRequestException('Complete all bank account fields');
      }

      let categoryIds = profile.categoryRows.map((row) => row.categoryId);
      if (dto.categories !== undefined) {
        categoryIds = await this.requireActiveCategories(
          dto.categories,
          buyerTenantId,
        );
        await manager.delete(SupplierProfileCategory, { profileId: id });
        if (categoryIds.length) {
          await manager.save(
            SupplierProfileCategory,
            categoryIds.map((categoryId) =>
              manager.create(SupplierProfileCategory, {
                profileId: id,
                categoryId,
              }),
            ),
          );
        }
        profile.categoryRows = [];
      }

      if (identityEditable) {
        if (dto.legalName) profile.legalName = dto.legalName.trim();
        if (dto.taxId) profile.taxId = dto.taxId.trim();
        if (dto.legalAddress) profile.legalAddress = dto.legalAddress.trim();
      }
      if (dto.contactName) profile.contactName = dto.contactName.trim();
      if (dto.contactEmail) {
        profile.contactEmail = dto.contactEmail.trim().toLowerCase();
      }
      if (dto.contactPhone) profile.contactPhone = dto.contactPhone.trim();
      profile.bankName = nextBankName?.trim() || null;
      profile.bankAccountNumber = nextBankNumber?.trim() || null;
      profile.bankAccountName = nextBankAccountName?.trim() || null;

      const saved = await manager.save(SupplierProfile, profile);
      await manager.save(
        AuditEvent,
        manager.create(AuditEvent, {
          tenantId: buyerTenantId,
          actorUserId: user.sub,
          action: 'buyer_supplier.directory_entry_updated',
          resourceType: 'supplier_profile',
          resourceId: saved.id,
        }),
      );
      return { ...this.toDirectoryRecord(saved), categories: categoryIds };
    });
  }

  async deleteDirectoryEntry(id: string, user: RequestUser) {
    const buyerTenantId = this.requireBuyerTenant(user);
    return this.dataSource.transaction(async (manager) => {
      const profile = await manager.findOne(SupplierProfile, {
        where: { id, buyerTenantId },
      });
      if (!profile) throw new NotFoundException('Supplier not found');
      if (profile.status !== 'draft' && profile.status !== 'rejected') {
        throw new BadRequestException(
          'Only draft or rejected supplier entries can be deleted',
        );
      }
      await manager.delete(SupplierProfileCategory, { profileId: id });
      await manager.delete(SupplierProfile, { id });
      await manager.save(
        AuditEvent,
        manager.create(AuditEvent, {
          tenantId: buyerTenantId,
          actorUserId: user.sub,
          action: 'buyer_supplier.directory_entry_deleted',
          resourceType: 'supplier_profile',
          resourceId: id,
          metadata: { taxId: profile.taxId, status: profile.status },
        }),
      );
      return { id, deleted: true };
    });
  }

  async approveDirectoryEntry(
    id: string,
    user: RequestUser,
  ): Promise<ApprovedSupplierDirectoryRecord> {
    const buyerTenantId = this.requireBuyerTenant(user);
    return this.dataSource.transaction(async (manager) => {
      const profile = await manager.findOne(SupplierProfile, {
        where: { id, buyerTenantId, tenantId: IsNull(), status: 'draft' },
        relations: { categoryRows: true },
      });
      if (!profile) throw new NotFoundException('Supplier draft not found');

      const email = profile.contactEmail!.trim().toLowerCase();
      if (await manager.findOne(User, { where: { email } })) {
        throw new ConflictException(
          'Supplier contact email already registered',
        );
      }

      const tenantName = profile.legalName.trim();
      const tenantSlug = await this.createSupplierSlug(
        manager,
        tenantName,
        profile.taxId,
        profile.id,
      );
      const tenant = await manager.save(
        Tenant,
        manager.create(Tenant, {
          slug: tenantSlug,
          name: tenantName,
          status: 'active',
        }),
      );

      const initialPassword = `${randomBytes(24).toString('base64url')}A1`;
      const passwordHash = await bcrypt.hash(
        initialPassword,
        this.config.get('auth.bcryptRounds', { infer: true }),
      );
      const supplier = await manager.save(
        User,
        manager.create(User, {
          email,
          passwordHash,
          role: 'supplier',
          accountStatus: 'active',
          mustChangePassword: true,
          tenantId: tenant.id,
          supplierProfileId: profile.id,
          supplierPortalRole: 'admin',
        }),
      );
      await manager.save(
        TenantMembership,
        manager.create(TenantMembership, {
          tenantId: tenant.id,
          userId: supplier.id,
        }),
      );

      profile.tenantId = tenant.id;
      profile.status = 'approved';
      const approved = await manager.save(SupplierProfile, profile);
      await manager.save(
        AuditEvent,
        manager.create(AuditEvent, {
          tenantId: buyerTenantId,
          actorUserId: user.sub,
          action: 'buyer_supplier.directory_entry_approved',
          resourceType: 'supplier_profile',
          resourceId: profile.id,
        }),
      );

      return {
        ...this.toDirectoryRecord(approved),
        categories:
          profile.categoryRows?.map(({ categoryId }) => categoryId) ?? [],
        initialPasswordPending: true,
        supplierEmail: email,
        initialPassword,
      };
    });
  }

  async reissueInitialPassword(
    id: string,
    user: RequestUser,
  ): Promise<ApprovedSupplierDirectoryRecord> {
    const buyerTenantId = this.requireBuyerTenant(user);
    return this.dataSource.transaction(async (manager) => {
      const profile = await manager.findOne(SupplierProfile, {
        where: {
          id,
          buyerTenantId,
          tenantId: Not(IsNull()),
          status: 'approved',
        },
        relations: { categoryRows: true },
      });
      if (!profile?.tenantId) {
        throw new NotFoundException('Approved supplier not found');
      }
      const supplier = await manager.findOne(User, {
        where: {
          supplierProfileId: profile.id,
          role: 'supplier',
          mustChangePassword: true,
        },
      });
      if (!supplier) {
        throw new ConflictException(
          'Supplier has already changed the initial password',
        );
      }

      const initialPassword = `${randomBytes(24).toString('base64url')}A1`;
      supplier.passwordHash = await bcrypt.hash(
        initialPassword,
        this.config.get('auth.bcryptRounds', { infer: true }),
      );
      await manager.save(User, supplier);
      await manager.update(
        RefreshSession,
        { userId: supplier.id, revokedAt: IsNull() },
        { revokedAt: new Date() },
      );
      await manager.save(
        AuditEvent,
        manager.create(AuditEvent, {
          tenantId: buyerTenantId,
          actorUserId: user.sub,
          action: 'buyer_supplier.initial_password_reissued',
          resourceType: 'supplier_profile',
          resourceId: profile.id,
        }),
      );
      return {
        ...this.toDirectoryRecord(profile),
        categories: profile.categoryRows.map(({ categoryId }) => categoryId),
        initialPasswordPending: true,
        supplierEmail: supplier.email,
        initialPassword,
      };
    });
  }

  private async createSupplierSlug(
    manager: DataSource['manager'],
    name: string,
    taxId: string,
    profileId: string,
  ): Promise<string> {
    const nameSlug = name
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const taxSuffix =
      taxId
        .replace(/[^a-z0-9]/gi, '')
        .toLowerCase()
        .slice(-8) || 'supplier';
    const suffix = `${taxSuffix}-${profileId.slice(0, 8)}`;
    const base = (nameSlug || 'supplier')
      .slice(0, 64 - suffix.length - 1)
      .replace(/-+$/g, '');
    const slug = `${base}-${suffix}`;
    if (await manager.findOne(Tenant, { where: { slug } })) {
      throw new ConflictException('Could not create a unique supplier tenant');
    }
    return slug;
  }

  private toDirectoryRecord(
    profile: SupplierProfile,
  ): Omit<BuyerSupplierDirectoryRecord, 'categories'> {
    return {
      id: profile.id,
      buyerTenantId: profile.buyerTenantId!,
      legalName: profile.legalName,
      taxId: profile.taxId,
      legalAddress: profile.legalAddress,
      contactName: profile.contactName!,
      contactEmail: profile.contactEmail!,
      contactPhone: profile.contactPhone!,
      bankName: profile.bankName,
      bankAccountNumber: profile.bankAccountNumber,
      bankAccountName: profile.bankAccountName,
      status: profile.status,
      initialPasswordPending: false,
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
    };
  }

  private requireBuyerTenant(user: RequestUser): string {
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  private async requireActiveCategories(
    input: string[],
    buyerTenantId: string,
    allowInactive: string[] = [],
  ): Promise<string[]> {
    const categoryIds = [...new Set(input)];
    if (!categoryIds.length) return categoryIds;
    const rows = await this.categories.find({
      where: {
        id: In(categoryIds),
        tenantId: buyerTenantId,
      },
    });
    if (
      rows.length !== categoryIds.length ||
      rows.some(
        (row) => row.status !== 'active' && !allowInactive.includes(row.id),
      )
    ) {
      throw new BadRequestException('Invalid or inactive supplier category');
    }
    return categoryIds;
  }

  async invite(
    dto: InviteSupplierDto,
    user: RequestUser,
  ): Promise<BuyerSupplierRelationship> {
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    if (!user.tenantId) {
      throw new ForbiddenException('Tenant context required');
    }
    assertTenantAccess(user.tenantId, user);

    if (!dto.supplierTaxId && !dto.supplierTenantId) {
      throw new BadRequestException(
        'supplierTaxId or supplierTenantId required',
      );
    }

    const profile = await this.resolveApprovedProfile(dto);
    if (profile.tenantId === user.tenantId) {
      throw new BadRequestException(
        'Cannot link supplier tenant equal to buyer tenant',
      );
    }

    const existing = await this.links.findOne({
      where: {
        buyerTenantId: user.tenantId,
        supplierTenantId: profile.tenantId,
      },
    });
    if (existing) {
      throw new ConflictException(
        'Relationship already exists for this supplier',
      );
    }

    const categories = await this.requireActiveCategories(
      dto.categories ?? [],
      user.tenantId,
    );

    const link = this.links.create({
      buyerTenantId: user.tenantId,
      supplierTenantId: profile.tenantId,
      supplierProfileId: profile.id,
      status: 'invited',
      categories,
    });
    const saved = await this.links.save(link);

    await this.audit.log({
      tenantId: user.tenantId,
      actorUserId: user.sub,
      action: 'buyer_supplier.invited',
      resourceType: 'buyer_supplier_relationship',
      resourceId: saved.id,
      metadata: {
        supplierTenantId: profile.tenantId,
        supplierProfileId: profile.id,
      },
    });
    return saved;
  }

  async listForBuyer(
    user: RequestUser,
    query?: PaginationQueryDto,
  ): Promise<BuyerSupplierLinkView[] | PaginatedResult<BuyerSupplierLinkView>> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    if (query) {
      const { skip, take, page, limit } = paginationSkipTake(query);
      const [links, total] = await this.links.findAndCount({
        where: { buyerTenantId: user.tenantId },
        order: { createdAt: 'DESC' },
        skip,
        take,
      });
      return toPaginatedResult(
        await this.toLinkViews(links),
        total,
        page,
        limit,
      );
    }
    const links = await this.links.find({
      where: { buyerTenantId: user.tenantId },
      order: { createdAt: 'DESC' },
    });
    return this.toLinkViews(links);
  }

  private async toLinkViews(
    links: BuyerSupplierRelationship[],
  ): Promise<BuyerSupplierLinkView[]> {
    if (links.length === 0) return [];
    const profiles = await this.supplierProfiles.find({
      where: { id: In(links.map((link) => link.supplierProfileId)) },
    });
    const byId = new Map(profiles.map((profile) => [profile.id, profile]));
    const tenantRows = await this.tenants.find({
      where: { id: In(links.map((link) => link.supplierTenantId)) },
    });
    const tenantById = new Map(tenantRows.map((tenant) => [tenant.id, tenant]));
    return links.map((link) => {
      const profile = byId.get(link.supplierProfileId);
      const tenant = tenantById.get(link.supplierTenantId);
      return {
        id: link.id,
        buyerTenantId: link.buyerTenantId,
        supplierTenantId: link.supplierTenantId,
        supplierProfileId: link.supplierProfileId,
        status: link.status,
        categories: link.categories,
        createdAt: link.createdAt,
        updatedAt: link.updatedAt,
        legalName: profile?.legalName ?? '',
        taxId: profile?.taxId ?? '',
        supplierTenantName: tenant?.name ?? '',
        supplierTenantSlug: tenant?.slug ?? '',
      };
    });
  }

  /**
   * Merged links + unlinked directory entries for the Suppliers master
   * table, with the same ordering/search the frontend used to apply
   * client-side, sliced to the requested page.
   */
  async listMerged(
    user: RequestUser,
    query: PaginationQueryDto,
    search?: string,
  ): Promise<PaginatedResult<MergedBuyerSupplierRow>> {
    const { skip, take, page, limit } = paginationSkipTake(query);
    const [links, directory] = await Promise.all([
      this.listForBuyer(user),
      this.listDirectory(user),
    ]);
    const linkRows = Array.isArray(links) ? links : links.data;
    const directoryRows = Array.isArray(directory) ? directory : directory.data;
    let merged = this.mergeSupplierRows(linkRows, directoryRows);
    const q = search?.trim().toLowerCase();
    if (q) {
      merged = merged.filter((row) => {
        const haystack = [
          row.legalName,
          row.taxId,
          row.rowType === 'link' ? row.supplierTenantId : '',
          row.categories.join(' '),
          row.contactEmail,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      });
    }
    return toPaginatedResult(
      merged.slice(skip, skip + take),
      merged.length,
      page,
      limit,
    );
  }

  async getMerged(
    user: RequestUser,
    id: string,
  ): Promise<MergedBuyerSupplierRow> {
    const [links, directory] = await Promise.all([
      this.listForBuyer(user),
      this.listDirectory(user),
    ]);
    const linkRows = Array.isArray(links) ? links : links.data;
    const directoryRows = Array.isArray(directory) ? directory : directory.data;
    const merged = this.mergeSupplierRows(linkRows, directoryRows);
    const row = merged.find(
      (r) =>
        r.id === id || (r.rowType === 'link' && r.directoryProfileId === id),
    );
    if (!row) throw new NotFoundException('Supplier not found');
    return row;
  }

  private mergeSupplierRows(
    links: BuyerSupplierLinkView[],
    directory: BuyerSupplierDirectoryRecord[],
  ): MergedBuyerSupplierRow[] {
    const directoryByTaxId = new Map(
      directory.map((entry) => [entry.taxId, entry]),
    );
    const linkedTaxIds = new Set(links.map((row) => row.taxId).filter(Boolean));
    return [
      ...links.map((row) => {
        const profile = directoryByTaxId.get(row.taxId ?? '');
        return {
          ...profile,
          ...row,
          rowType: 'link' as const,
          directoryProfileId: profile?.id,
          directoryStatus: profile?.status,
        };
      }),
      ...directory
        .filter((row) => !linkedTaxIds.has(row.taxId))
        .map((row) => ({ ...row, rowType: 'directory' as const })),
    ];
  }

  async listForSupplier(
    user: RequestUser,
  ): Promise<BuyerSupplierRelationship[]> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    if (user.role !== 'supplier' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    return this.links.find({
      where: { supplierTenantId: user.tenantId },
      order: { createdAt: 'DESC' },
    });
  }

  async accept(
    linkId: string,
    user: RequestUser,
  ): Promise<BuyerSupplierRelationship> {
    const link = await this.requireLink(linkId);
    if (user.role !== 'supplier' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    assertTenantAccess(link.supplierTenantId, user);
    if (!canSupplierAccept(link.status)) {
      throw new BadRequestException('Invite is not pending');
    }
    link.status = 'active';
    const saved = await this.links.save(link);
    await this.audit.log({
      tenantId: link.supplierTenantId,
      actorUserId: user.sub,
      action: 'buyer_supplier.accepted',
      resourceType: 'buyer_supplier_relationship',
      resourceId: saved.id,
      metadata: { buyerTenantId: link.buyerTenantId },
    });
    return saved;
  }

  async updateStatus(
    linkId: string,
    action: 'suspend' | 'activate' | 'blacklist',
    user: RequestUser,
  ): Promise<BuyerSupplierRelationship> {
    const link = await this.requireLink(linkId);
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    assertTenantAccess(link.buyerTenantId, user);

    try {
      link.status = assertBuyerStatusTransition(action, link.status);
    } catch {
      throw new BadRequestException(`Cannot ${action} in current status`);
    }
    const saved = await this.links.save(link);
    await this.audit.log({
      tenantId: link.buyerTenantId,
      actorUserId: user.sub,
      action: `buyer_supplier.${action}`,
      resourceType: 'buyer_supplier_relationship',
      resourceId: saved.id,
    });
    return saved;
  }

  async updateCategories(
    linkId: string,
    categories: string[],
    user: RequestUser,
  ): Promise<BuyerSupplierRelationship> {
    const link = await this.requireLink(linkId);
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    assertTenantAccess(link.buyerTenantId, user);
    if (link.status === 'blacklisted') {
      throw new BadRequestException(
        'Cannot update categories for blacklisted supplier',
      );
    }
    link.categories = await this.requireActiveCategories(
      categories,
      link.buyerTenantId,
      link.categories,
    );
    const saved = await this.links.save(link);
    await this.audit.log({
      tenantId: link.buyerTenantId,
      actorUserId: user.sub,
      action: 'buyer_supplier.categories_updated',
      resourceType: 'buyer_supplier_relationship',
      resourceId: saved.id,
    });
    return saved;
  }

  private async resolveApprovedProfile(
    dto: InviteSupplierDto,
  ): Promise<SupplierProfile & { tenantId: string }> {
    if (dto.supplierTenantId) {
      const profile = await this.supplierProfiles.findOne({
        where: { tenantId: dto.supplierTenantId, status: 'approved' },
      });
      if (!profile) {
        throw new NotFoundException(
          'Approved supplier profile not found for tenant',
        );
      }
      if (!profile.tenantId) {
        throw new NotFoundException('Registered supplier profile not found');
      }
      if (dto.supplierTaxId && profile.taxId !== dto.supplierTaxId.trim()) {
        throw new BadRequestException(
          'Tax ID does not match supplier tenant profile',
        );
      }
      return profile as SupplierProfile & { tenantId: string };
    }

    const taxId = dto.supplierTaxId!.trim();
    const matches = await this.supplierProfiles.find({
      where: { taxId, tenantId: Not(IsNull()), status: 'approved' },
    });
    if (matches.length === 0) {
      throw new NotFoundException('Approved supplier not found for tax ID');
    }
    if (matches.length > 1) {
      throw new BadRequestException(
        'Multiple suppliers share this tax ID; specify supplierTenantId',
      );
    }
    if (!matches[0].tenantId) {
      throw new NotFoundException('Registered supplier profile not found');
    }
    return matches[0] as SupplierProfile & { tenantId: string };
  }

  private async requireLink(id: string): Promise<BuyerSupplierRelationship> {
    const link = await this.links.findOne({ where: { id } });
    if (!link)
      throw new NotFoundException('Buyer-supplier relationship not found');
    return link;
  }
}
