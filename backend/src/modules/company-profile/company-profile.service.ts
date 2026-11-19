import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CompanyBankAccount } from '../../database/entities/company-bank-account.entity';
import { CompanyProfile } from '../../database/entities/company-profile.entity';
import { AuditService } from '../common-services/audit.service';
import type { RequestUser } from '../auth/jwt.strategy';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { CreateCompanyProfileDto } from './dto/create-company-profile.dto';
import type { UpdateCompanyProfileDto } from './dto/update-company-profile.dto';
import type { UpsertBankAccountDto } from './dto/upsert-bank-account.dto';

@Injectable()
export class CompanyProfileService {
  constructor(
    @InjectRepository(CompanyProfile)
    private readonly profiles: Repository<CompanyProfile>,
    @InjectRepository(CompanyBankAccount)
    private readonly bankAccounts: Repository<CompanyBankAccount>,
    private readonly audit: AuditService,
  ) {}

  resolveTenantId(user: RequestUser, requested?: string): string {
    if (user.role === 'platform_admin') {
      if (!requested) {
        throw new ForbiddenException('tenantId is required for admin');
      }
      return requested;
    }
    if (!user.tenantId) {
      throw new ForbiddenException('Tenant context required');
    }
    if (requested && requested !== user.tenantId) {
      throw new ForbiddenException('Cross-tenant access denied');
    }
    return user.tenantId;
  }

  async create(
    dto: CreateCompanyProfileDto,
    user: RequestUser,
  ): Promise<CompanyProfile> {
    const tenantId = this.resolveTenantId(user, dto.tenantId);
    assertTenantAccess(tenantId, user);

    const existing = await this.profiles.findOne({ where: { tenantId } });
    if (existing) {
      throw new ConflictException('Company profile already exists for tenant');
    }

    const profile = this.profiles.create({
      tenantId,
      legalName: dto.legalName.trim(),
      taxId: dto.taxId.trim(),
      legalAddressLine1: dto.legalAddressLine1.trim(),
      legalAddressLine2: dto.legalAddressLine2?.trim() ?? null,
      legalCity: dto.legalCity.trim(),
      legalCountry: dto.legalCountry ?? 'VN',
      locale: dto.locale ?? 'vi-VN',
      logoDocumentId: dto.logoDocumentId ?? null,
    });
    const saved = await this.profiles.save(profile);
    await this.audit.log({
      tenantId,
      actorUserId: user.sub,
      action: 'company_profile.created',
      resourceType: 'company_profile',
      resourceId: saved.id,
    });
    return this.getByIdWithBanks(saved.id, user);
  }

  async getMine(user: RequestUser): Promise<CompanyProfile> {
    const tenantId = this.resolveTenantId(user);
    const profile = await this.profiles.findOne({
      where: { tenantId },
      relations: { bankAccounts: true },
    });
    if (!profile) {
      throw new NotFoundException('Company profile not found');
    }
    return profile;
  }

  async getByTenant(
    tenantId: string,
    user: RequestUser,
  ): Promise<CompanyProfile> {
    assertTenantAccess(tenantId, user);
    const profile = await this.profiles.findOne({
      where: { tenantId },
      relations: { bankAccounts: true },
    });
    if (!profile) {
      throw new NotFoundException('Company profile not found');
    }
    return profile;
  }

  async update(
    id: string,
    dto: UpdateCompanyProfileDto,
    user: RequestUser,
  ): Promise<CompanyProfile> {
    const profile = await this.requireProfile(id);
    assertTenantAccess(profile.tenantId, user);

    Object.assign(profile, {
      ...(dto.legalName !== undefined && { legalName: dto.legalName.trim() }),
      ...(dto.taxId !== undefined && { taxId: dto.taxId.trim() }),
      ...(dto.legalAddressLine1 !== undefined && {
        legalAddressLine1: dto.legalAddressLine1.trim(),
      }),
      ...(dto.legalAddressLine2 !== undefined && {
        legalAddressLine2: dto.legalAddressLine2?.trim() ?? null,
      }),
      ...(dto.legalCity !== undefined && { legalCity: dto.legalCity.trim() }),
      ...(dto.legalCountry !== undefined && { legalCountry: dto.legalCountry }),
      ...(dto.locale !== undefined && { locale: dto.locale }),
      ...(dto.logoDocumentId !== undefined && {
        logoDocumentId: dto.logoDocumentId ?? null,
      }),
    });

    await this.profiles.save(profile);
    await this.audit.log({
      tenantId: profile.tenantId,
      actorUserId: user.sub,
      action: 'company_profile.updated',
      resourceType: 'company_profile',
      resourceId: profile.id,
    });
    return this.getByIdWithBanks(id, user);
  }

  async softDelete(id: string, user: RequestUser): Promise<void> {
    const profile = await this.requireProfile(id);
    assertTenantAccess(profile.tenantId, user);
    await this.profiles.softRemove(profile);
    await this.audit.log({
      tenantId: profile.tenantId,
      actorUserId: user.sub,
      action: 'company_profile.deleted',
      resourceType: 'company_profile',
      resourceId: profile.id,
    });
  }

  async addBankAccount(
    profileId: string,
    dto: UpsertBankAccountDto,
    user: RequestUser,
  ): Promise<CompanyBankAccount> {
    const profile = await this.requireProfile(profileId);
    assertTenantAccess(profile.tenantId, user);

    const dup = await this.bankAccounts.findOne({
      where: { profileId, accountNumber: dto.accountNumber.trim() },
    });
    if (dup) {
      throw new ConflictException('Bank account number already exists');
    }

    if (dto.isPrimary) {
      await this.bankAccounts.update(
        { profileId, isPrimary: true },
        { isPrimary: false },
      );
    }

    const account = this.bankAccounts.create({
      profileId,
      bankName: dto.bankName.trim(),
      accountNumber: dto.accountNumber.trim(),
      accountName: dto.accountName.trim(),
      currency: dto.currency ?? 'VND',
      isPrimary: dto.isPrimary ?? false,
    });
    const saved = await this.bankAccounts.save(account);
    await this.audit.log({
      tenantId: profile.tenantId,
      actorUserId: user.sub,
      action: 'company_bank_account.created',
      resourceType: 'company_bank_account',
      resourceId: saved.id,
    });
    return saved;
  }

  async removeBankAccount(
    profileId: string,
    accountId: string,
    user: RequestUser,
  ): Promise<void> {
    const profile = await this.requireProfile(profileId);
    assertTenantAccess(profile.tenantId, user);
    const account = await this.bankAccounts.findOne({
      where: { id: accountId, profileId },
    });
    if (!account) {
      throw new NotFoundException('Bank account not found');
    }
    await this.bankAccounts.softRemove(account);
    await this.audit.log({
      tenantId: profile.tenantId,
      actorUserId: user.sub,
      action: 'company_bank_account.deleted',
      resourceType: 'company_bank_account',
      resourceId: account.id,
    });
  }

  private async requireProfile(id: string): Promise<CompanyProfile> {
    const profile = await this.profiles.findOne({ where: { id } });
    if (!profile) {
      throw new NotFoundException('Company profile not found');
    }
    return profile;
  }

  private async getByIdWithBanks(
    id: string,
    user: RequestUser,
  ): Promise<CompanyProfile> {
    const profile = await this.profiles.findOne({
      where: { id },
      relations: { bankAccounts: true },
    });
    if (!profile) {
      throw new NotFoundException('Company profile not found');
    }
    assertTenantAccess(profile.tenantId, user);
    return profile;
  }
}
