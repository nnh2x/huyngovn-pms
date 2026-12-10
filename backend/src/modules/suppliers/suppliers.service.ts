import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { StoredDocument } from '../../database/entities/stored-document.entity';
import { SupplierBankAccount } from '../../database/entities/supplier-bank-account.entity';
import { SupplierContact } from '../../database/entities/supplier-contact.entity';
import { SupplierDocumentLink } from '../../database/entities/supplier-document-link.entity';
import { SupplierProfile } from '../../database/entities/supplier-profile.entity';
import { AuditService } from '../common-services/audit.service';
import type { RequestUser } from '../auth/jwt.strategy';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { RegisterSupplierDto } from './dto/register-supplier.dto';

@Injectable()
export class SuppliersService {
  constructor(
    @InjectRepository(SupplierProfile)
    private readonly profiles: Repository<SupplierProfile>,
    @InjectRepository(SupplierContact)
    private readonly contacts: Repository<SupplierContact>,
    @InjectRepository(SupplierBankAccount)
    private readonly banks: Repository<SupplierBankAccount>,
    @InjectRepository(SupplierDocumentLink)
    private readonly docLinks: Repository<SupplierDocumentLink>,
    @InjectRepository(StoredDocument)
    private readonly documents: Repository<StoredDocument>,
    private readonly audit: AuditService,
  ) {}

  async register(
    dto: RegisterSupplierDto,
    user: RequestUser,
  ): Promise<SupplierProfile> {
    if (user.role !== 'supplier' && user.role !== 'platform_admin') {
      throw new ForbiddenException('Supplier role required');
    }
    if (!user.tenantId) {
      throw new ForbiddenException('Tenant context required');
    }
    assertTenantAccess(user.tenantId, user);

    const dup = await this.profiles.findOne({
      where: { tenantId: user.tenantId, taxId: dto.taxId.trim() },
    });
    if (dup) {
      throw new ConflictException('Supplier with this tax ID already exists');
    }

    const existing = await this.profiles.findOne({
      where: { tenantId: user.tenantId },
    });
    if (existing) {
      throw new ConflictException('Supplier profile already exists for tenant');
    }

    const profile = this.profiles.create({
      tenantId: user.tenantId,
      legalName: dto.legalName.trim(),
      taxId: dto.taxId.trim(),
      legalAddress: dto.legalAddress.trim(),
      status: 'draft',
    });
    const saved = await this.profiles.save(profile);

    if (dto.contacts?.length) {
      await this.contacts.save(
        dto.contacts.map((c) =>
          this.contacts.create({
            profileId: saved.id,
            name: c.name.trim(),
            email: c.email.toLowerCase(),
            phone: c.phone?.trim() ?? null,
            isPrimary: c.isPrimary ?? false,
          }),
        ),
      );
    }

    if (dto.bankAccounts?.length) {
      await this.banks.save(
        dto.bankAccounts.map((b) =>
          this.banks.create({
            profileId: saved.id,
            bankName: b.bankName.trim(),
            accountNumber: b.accountNumber.trim(),
            accountName: b.accountName.trim(),
          }),
        ),
      );
    }

    if (dto.documentIds?.length) {
      const docs = await this.documents.find({
        where: { id: In(dto.documentIds), tenantId: user.tenantId },
      });
      if (docs.length !== dto.documentIds.length) {
        throw new BadRequestException('Invalid or cross-tenant document IDs');
      }
      await this.docLinks.save(
        docs.map((d) =>
          this.docLinks.create({ profileId: saved.id, documentId: d.id }),
        ),
      );
    }

    await this.audit.log({
      tenantId: user.tenantId,
      actorUserId: user.sub,
      action: 'supplier_profile.registered',
      resourceType: 'supplier_profile',
      resourceId: saved.id,
    });
    return this.getMine(user);
  }

  async getMine(user: RequestUser): Promise<SupplierProfile> {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    const profile = await this.profiles.findOne({
      where: { tenantId: user.tenantId },
      relations: { contacts: true, bankAccounts: true, documents: true },
    });
    if (!profile) throw new NotFoundException('Supplier profile not found');
    return profile;
  }

  async submit(user: RequestUser): Promise<SupplierProfile> {
    const profile = await this.getEditableProfile(user);
    if (!profile.tenantId)
      throw new NotFoundException('Supplier profile not found');
    profile.status = 'pending_review';
    profile.rejectionReason = null;
    await this.profiles.save(profile);
    await this.audit.log({
      tenantId: profile.tenantId,
      actorUserId: user.sub,
      action: 'supplier_profile.submitted',
      resourceType: 'supplier_profile',
      resourceId: profile.id,
    });
    return profile;
  }

  async approve(
    profileId: string,
    user: RequestUser,
  ): Promise<SupplierProfile> {
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    const profile = await this.requireProfile(profileId);
    if (!profile.tenantId)
      throw new NotFoundException('Supplier profile not found');
    assertTenantAccess(profile.tenantId, user);
    if (profile.status !== 'pending_review') {
      throw new BadRequestException('Profile is not pending review');
    }
    profile.status = 'approved';
    await this.profiles.save(profile);
    await this.audit.log({
      tenantId: profile.tenantId,
      actorUserId: user.sub,
      action: 'supplier_profile.approved',
      resourceType: 'supplier_profile',
      resourceId: profile.id,
    });
    return profile;
  }

  async reject(
    profileId: string,
    reason: string,
    user: RequestUser,
  ): Promise<SupplierProfile> {
    if (user.role !== 'buyer' && user.role !== 'platform_admin') {
      throw new ForbiddenException();
    }
    const profile = await this.requireProfile(profileId);
    if (!profile.tenantId)
      throw new NotFoundException('Supplier profile not found');
    assertTenantAccess(profile.tenantId, user);
    profile.status = 'rejected';
    profile.rejectionReason = reason.trim();
    await this.profiles.save(profile);
    await this.audit.log({
      tenantId: profile.tenantId,
      actorUserId: user.sub,
      action: 'supplier_profile.rejected',
      resourceType: 'supplier_profile',
      resourceId: profile.id,
    });
    return profile;
  }

  private async getEditableProfile(
    user: RequestUser,
  ): Promise<SupplierProfile> {
    const profile = await this.getMine(user);
    if (profile.status !== 'draft' && profile.status !== 'rejected') {
      throw new BadRequestException('Cannot edit in current status');
    }
    return profile;
  }

  private async requireProfile(id: string): Promise<SupplierProfile> {
    const profile = await this.profiles.findOne({ where: { id } });
    if (!profile) throw new NotFoundException('Supplier profile not found');
    return profile;
  }
}
