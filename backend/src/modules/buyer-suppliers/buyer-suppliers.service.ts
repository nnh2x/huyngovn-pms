import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { BuyerSupplierRelationship } from '../../database/entities/buyer-supplier-relationship.entity';
import { SupplierProfile } from '../../database/entities/supplier-profile.entity';
import { Tenant } from '../../database/entities/tenant.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { AuditService } from '../common-services/audit.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import {
  assertBuyerStatusTransition,
  canSupplierAccept,
} from './buyer-supplier-status';
import type { InviteSupplierDto } from './dto/invite-supplier.dto';

@Injectable()
export class BuyerSuppliersService {
  constructor(
    @InjectRepository(BuyerSupplierRelationship)
    private readonly links: Repository<BuyerSupplierRelationship>,
    @InjectRepository(SupplierProfile)
    private readonly supplierProfiles: Repository<SupplierProfile>,
    @InjectRepository(Tenant)
    private readonly tenants: Repository<Tenant>,
    private readonly audit: AuditService,
  ) {}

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

    const categories = (dto.categories ?? [])
      .map((c) => c.trim())
      .filter(Boolean);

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

  async listForBuyer(user: RequestUser): Promise<
    Array<
      Pick<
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
      }
    >
  > {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    const links = await this.links.find({
      where: { buyerTenantId: user.tenantId },
      order: { createdAt: 'DESC' },
    });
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
    link.categories = categories.map((c) => c.trim()).filter(Boolean);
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
  ): Promise<SupplierProfile> {
    if (dto.supplierTenantId) {
      const profile = await this.supplierProfiles.findOne({
        where: { tenantId: dto.supplierTenantId, status: 'approved' },
      });
      if (!profile) {
        throw new NotFoundException(
          'Approved supplier profile not found for tenant',
        );
      }
      if (dto.supplierTaxId && profile.taxId !== dto.supplierTaxId.trim()) {
        throw new BadRequestException(
          'Tax ID does not match supplier tenant profile',
        );
      }
      return profile;
    }

    const taxId = dto.supplierTaxId!.trim();
    const matches = await this.supplierProfiles.find({
      where: { taxId, status: 'approved' },
    });
    if (matches.length === 0) {
      throw new NotFoundException('Approved supplier not found for tax ID');
    }
    if (matches.length > 1) {
      throw new BadRequestException(
        'Multiple suppliers share this tax ID; specify supplierTenantId',
      );
    }
    return matches[0];
  }

  private async requireLink(id: string): Promise<BuyerSupplierRelationship> {
    const link = await this.links.findOne({ where: { id } });
    if (!link)
      throw new NotFoundException('Buyer-supplier relationship not found');
    return link;
  }
}
