import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'node:crypto';
import { MoreThan, Repository } from 'typeorm';
import type { AppConfiguration } from '../../config/configuration';
import { BuyerSupplierRelationship } from '../../database/entities/buyer-supplier-relationship.entity';
import { DemoTrialRequest } from '../../database/entities/demo-trial-request.entity';
import { SupplierProfile } from '../../database/entities/supplier-profile.entity';
import { Tenant } from '../../database/entities/tenant.entity';
import { User } from '../../database/entities/user.entity';
import type { LoginRequestContext } from '../../common/http/client-ip';
import { AuditService } from '../common-services/audit.service';
import { TenantsService } from '../tenants/tenants.service';
import { isDisposableEmail } from './disposable-emails';
import type { RequestPmsTrialDto } from './dto/request-pms-trial.dto';
import { MailService } from './mail/mail.service';
import {
  buildTrialEmail,
  type TrialEmailLocale,
} from './mail/trial-email.templates';
import { TurnstileService } from './turnstile.service';

const PORTFOLIO_BUYER_SLUG = 'portfolio-demo';
const PORTFOLIO_SUPPLIER_SLUG = 'portfolio-demo-ncc';
const PORTFOLIO_SUPPLIER_TAX_ID = 'PORTFOLIO-DEMO-NCC';

const SUCCESS_MESSAGE = 'Demo accounts will be sent to your email shortly.';

@Injectable()
export class PmsTrialService {
  private readonly logger = new Logger(PmsTrialService.name);

  constructor(
    @InjectRepository(DemoTrialRequest)
    private readonly trials: Repository<DemoTrialRequest>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Tenant) private readonly tenants: Repository<Tenant>,
    @InjectRepository(SupplierProfile)
    private readonly supplierProfiles: Repository<SupplierProfile>,
    @InjectRepository(BuyerSupplierRelationship)
    private readonly relationships: Repository<BuyerSupplierRelationship>,
    private readonly tenantsService: TenantsService,
    private readonly config: ConfigService<AppConfiguration, true>,
    private readonly turnstile: TurnstileService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
  ) {}

  async requestTrial(
    dto: RequestPmsTrialDto,
    ctx?: LoginRequestContext,
  ): Promise<{ ok: true; message: string }> {
    const email = dto.email.trim().toLowerCase();
    const locale: TrialEmailLocale = dto.locale === 'vi' ? 'vi' : 'en';
    const token =
      dto.cfTurnstileToken?.trim() ||
      dto['cf-turnstile-response']?.trim() ||
      '';
    const emailHash = this.hashEmail(email);

    this.assertEmailAllowed(email);

    await this.turnstile.verify(token, ctx?.ipAddress ?? null);
    await this.assertNotRateLimited(email, emailHash, ctx?.ipAddress ?? null);

    try {
      const provisioned = await this.provisionOrResend(email, locale, dto, ctx);
      await this.mail.send({
        to: email,
        subject: provisioned.email.subject,
        text: provisioned.email.text,
        html: provisioned.email.html,
      });

      await this.audit.log({
        tenantId: provisioned.buyerTenantId,
        actorUserId: null,
        action: 'pms.trial.sent',
        resourceType: 'demo_trial_request',
        resourceId: provisioned.requestId,
        metadata: {
          emailHash,
          locale,
          source: dto.source ?? 'portfolio',
          project: dto.project ?? 'PMS',
          ip: ctx?.ipAddress ?? null,
          mode: provisioned.mode,
        },
      });

      return { ok: true, message: SUCCESS_MESSAGE };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error(
        `PMS trial provision/mail failed emailHash=${emailHash}: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw new InternalServerErrorException(
        'Unable to provision demo accounts right now. Please try again later.',
      );
    }
  }

  private assertEmailAllowed(email: string): void {
    // class-validator already checks format; extra guard for empty domain etc.
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException('Invalid email');
    }
    const blockDisposable = this.config.get('pmsDemo.blockDisposable', {
      infer: true,
    });
    if (blockDisposable && isDisposableEmail(email)) {
      throw new BadRequestException(
        'Temporary or disposable email addresses are not allowed',
      );
    }
  }

  private async assertNotRateLimited(
    email: string,
    emailHash: string,
    ip: string | null,
  ): Promise<void> {
    const cooldownSec = this.config.get('pmsDemo.rateLimitSeconds', {
      infer: true,
    });
    const maxPerDay = this.config.get('pmsDemo.maxPerDay', { infer: true });
    const now = Date.now();
    const cooldownSince = new Date(now - cooldownSec * 1000);
    const daySince = new Date(now - 24 * 60 * 60 * 1000);

    const recentByEmail = await this.trials.findOne({
      where: { ownerEmail: email, lastSentAt: MoreThan(cooldownSince) },
      order: { lastSentAt: 'DESC' },
    });
    if (recentByEmail) {
      throw new HttpException(
        'Too many requests. Please wait before requesting again.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const dayCountEmail = await this.trials.count({
      where: { ownerEmail: email, lastSentAt: MoreThan(daySince) },
    });
    if (dayCountEmail >= maxPerDay) {
      throw new HttpException(
        'Daily demo request limit reached for this email.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    if (ip) {
      const dayCountIp = await this.trials.count({
        where: { requestIp: ip, lastSentAt: MoreThan(daySince) },
      });
      // Slightly higher IP budget so shared NAT is less painful.
      if (dayCountIp >= maxPerDay * 3) {
        throw new HttpException(
          'Too many requests from this network. Please try again tomorrow.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    // Secondary signal via audit (multi-instance friendly window).
    try {
      const auditCount = await this.audit.countRecent(
        'pms.trial.sent',
        cooldownSince,
        (meta) => meta?.emailHash === emailHash,
      );
      if (auditCount > 0) {
        throw new HttpException(
          'Too many requests. Please wait before requesting again.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.warn(
        `Trial audit rate-check failed: ${(error as Error).message}`,
      );
    }
  }

  private async provisionOrResend(
    email: string,
    locale: TrialEmailLocale,
    dto: RequestPmsTrialDto,
    ctx?: LoginRequestContext,
  ): Promise<{
    requestId: string;
    buyerTenantId: string;
    mode: 'created' | 'resent';
    email: { subject: string; text: string; html: string };
  }> {
    const ttlDays = this.config.get('pmsDemo.ttlDays', { infer: true });
    const now = new Date();

    const active = await this.trials.findOne({
      where: {
        ownerEmail: email,
        status: 'active',
      },
      order: { createdAt: 'DESC' },
    });

    if (active && active.expiresAt.getTime() > now.getTime()) {
      const adminPassword = this.generatePassword();
      const supplierPassword = this.generatePassword();
      await this.resetUserPassword(active.adminUserId, adminPassword);
      await this.resetUserPassword(active.supplierUserId, supplierPassword);
      active.lastSentAt = now;
      active.locale = locale;
      active.source = dto.source?.trim() || active.source || 'portfolio';
      active.project = dto.project?.trim() || active.project || 'PMS';
      if (ctx?.ipAddress) active.requestIp = ctx.ipAddress;
      await this.trials.save(active);

      return {
        requestId: active.id,
        buyerTenantId: active.buyerTenantId,
        mode: 'resent',
        email: this.buildEmailPayload(locale, {
          adminUsername: active.adminLoginEmail,
          adminPassword,
          supplierUsername: active.supplierLoginEmail,
          supplierPassword,
          buyerTenantId: active.buyerTenantId,
          supplierTenantId: active.supplierTenantId,
          expiresAt: active.expiresAt,
        }),
      };
    }

    if (active) {
      active.status = 'expired';
      await this.trials.save(active);
      await this.deactivateUser(active.adminUserId);
      await this.deactivateUser(active.supplierUserId);
    }

    const { buyerTenant, supplierTenant, supplierProfile } =
      await this.ensureDemoTenants();

    const suffix = this.buildSuffix(email);
    const adminLoginEmail = `admin_${suffix}@pms.demo`;
    const supplierLoginEmail = `ncc_${suffix}@pms.demo`;
    const adminPassword = this.generatePassword();
    const supplierPassword = this.generatePassword();
    const rounds = this.config.get('auth.bcryptRounds', { infer: true });

    const adminUser = await this.users.save(
      this.users.create({
        email: adminLoginEmail,
        passwordHash: await bcrypt.hash(adminPassword, rounds),
        role: 'buyer',
        accountStatus: 'active',
        mustChangePassword: false,
        tenantId: buyerTenant.id,
        supplierPortalRole: null,
        supplierProfileId: null,
      }),
    );
    await this.tenantsService.attachUserToTenant(adminUser.id, buyerTenant.id);

    const supplierUser = await this.users.save(
      this.users.create({
        email: supplierLoginEmail,
        passwordHash: await bcrypt.hash(supplierPassword, rounds),
        role: 'supplier',
        accountStatus: 'active',
        mustChangePassword: false,
        tenantId: supplierTenant.id,
        supplierPortalRole: 'admin',
        supplierProfileId: supplierProfile.id,
      }),
    );
    await this.tenantsService.attachUserToTenant(
      supplierUser.id,
      supplierTenant.id,
    );

    const expiresAt = new Date(now.getTime() + ttlDays * 24 * 60 * 60 * 1000);
    const row = await this.trials.save(
      this.trials.create({
        ownerEmail: email,
        ownerEmailHash: this.hashEmail(email),
        locale,
        source: dto.source?.trim() || 'portfolio',
        project: dto.project?.trim() || 'PMS',
        requestIp: ctx?.ipAddress ?? null,
        adminUserId: adminUser.id,
        supplierUserId: supplierUser.id,
        adminLoginEmail,
        supplierLoginEmail,
        buyerTenantId: buyerTenant.id,
        supplierTenantId: supplierTenant.id,
        expiresAt,
        lastSentAt: now,
        status: 'active',
      }),
    );

    await this.audit.log({
      tenantId: buyerTenant.id,
      actorUserId: null,
      action: 'pms.trial.created',
      resourceType: 'demo_trial_request',
      resourceId: row.id,
      metadata: {
        emailHash: row.ownerEmailHash,
        adminUserId: adminUser.id,
        supplierUserId: supplierUser.id,
        expiresAt: expiresAt.toISOString(),
      },
    });

    return {
      requestId: row.id,
      buyerTenantId: buyerTenant.id,
      mode: 'created',
      email: this.buildEmailPayload(locale, {
        adminUsername: adminLoginEmail,
        adminPassword,
        supplierUsername: supplierLoginEmail,
        supplierPassword,
        buyerTenantId: buyerTenant.id,
        supplierTenantId: supplierTenant.id,
        expiresAt,
      }),
    };
  }

  private buildEmailPayload(
    locale: TrialEmailLocale,
    input: {
      adminUsername: string;
      adminPassword: string;
      supplierUsername: string;
      supplierPassword: string;
      buyerTenantId: string;
      supplierTenantId: string;
      expiresAt: Date;
    },
  ) {
    const base = this.config
      .get('pmsDemo.loginUrl', { infer: true })
      .replace(/\/$/, '');
    const adminOverride = this.config
      .get('pmsDemo.adminLoginUrl', { infer: true })
      .trim();
    const supplierOverride = this.config
      .get('pmsDemo.supplierLoginUrl', { infer: true })
      .trim();

    const adminLoginUrl =
      adminOverride ||
      `${base}/${encodeURIComponent(input.buyerTenantId)}/login`;
    const supplierLoginUrl =
      supplierOverride ||
      `${base}/${encodeURIComponent(input.supplierTenantId)}/supplier/login`;
    const loginUrl = base || adminLoginUrl;
    const supportEmail = this.config.get('pmsDemo.supportEmail', {
      infer: true,
    });

    return buildTrialEmail(locale, {
      adminUsername: input.adminUsername,
      adminPassword: input.adminPassword,
      supplierUsername: input.supplierUsername,
      supplierPassword: input.supplierPassword,
      adminLoginUrl,
      supplierLoginUrl,
      loginUrl,
      expiresAt: input.expiresAt,
      supportEmail,
    });
  }

  private async ensureDemoTenants(): Promise<{
    buyerTenant: Tenant;
    supplierTenant: Tenant;
    supplierProfile: SupplierProfile;
  }> {
    const configuredBuyerId = this.config
      .get('pmsDemo.buyerTenantId', { infer: true })
      .trim();
    const configuredSupplierId = this.config
      .get('pmsDemo.supplierTenantId', { infer: true })
      .trim();

    let buyerTenant: Tenant | null = configuredBuyerId
      ? await this.tenants.findOne({ where: { id: configuredBuyerId } })
      : await this.tenants.findOne({ where: { slug: PORTFOLIO_BUYER_SLUG } });

    if (!buyerTenant) {
      if (configuredBuyerId) {
        throw new InternalServerErrorException(
          'Configured PMS_DEMO_BUYER_TENANT_ID was not found',
        );
      }
      buyerTenant = await this.tenants.save(
        this.tenants.create({
          slug: PORTFOLIO_BUYER_SLUG,
          name: 'PMS Portfolio Demo',
          status: 'active',
        }),
      );
    }

    let supplierTenant: Tenant | null = configuredSupplierId
      ? await this.tenants.findOne({ where: { id: configuredSupplierId } })
      : await this.tenants.findOne({
          where: { slug: PORTFOLIO_SUPPLIER_SLUG },
        });

    if (!supplierTenant) {
      if (configuredSupplierId) {
        throw new InternalServerErrorException(
          'Configured PMS_DEMO_SUPPLIER_TENANT_ID was not found',
        );
      }
      supplierTenant = await this.tenants.save(
        this.tenants.create({
          slug: PORTFOLIO_SUPPLIER_SLUG,
          name: 'PMS Portfolio Demo NCC',
          status: 'active',
        }),
      );
    }

    let supplierProfile = await this.supplierProfiles.findOne({
      where: [
        { tenantId: supplierTenant.id },
        { buyerTenantId: buyerTenant.id, taxId: PORTFOLIO_SUPPLIER_TAX_ID },
      ],
    });

    if (!supplierProfile) {
      supplierProfile = await this.supplierProfiles.save(
        this.supplierProfiles.create({
          tenantId: supplierTenant.id,
          buyerTenantId: buyerTenant.id,
          legalName: 'Portfolio Demo Supplier Co.',
          taxId: PORTFOLIO_SUPPLIER_TAX_ID,
          legalAddress: 'Demo address — portfolio trial',
          contactName: 'Demo NCC',
          contactEmail: 'ncc-demo@pms.demo',
          status: 'approved',
        }),
      );
    }

    const existingLink = await this.relationships.findOne({
      where: {
        buyerTenantId: buyerTenant.id,
        supplierTenantId: supplierTenant.id,
      },
    });
    if (!existingLink) {
      await this.relationships.save(
        this.relationships.create({
          buyerTenantId: buyerTenant.id,
          supplierTenantId: supplierTenant.id,
          supplierProfileId: supplierProfile.id,
          status: 'active',
          categories: [],
        }),
      );
    }

    return { buyerTenant, supplierTenant, supplierProfile };
  }

  private async resetUserPassword(
    userId: string,
    password: string,
  ): Promise<void> {
    const rounds = this.config.get('auth.bcryptRounds', { infer: true });
    const passwordHash = await bcrypt.hash(password, rounds);
    await this.users.update(
      { id: userId },
      { passwordHash, accountStatus: 'active', mustChangePassword: false },
    );
  }

  private async deactivateUser(userId: string): Promise<void> {
    await this.users.update({ id: userId }, { accountStatus: 'inactive' });
  }

  private buildSuffix(email: string): string {
    const local = email
      .split('@')[0]
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 12);
    const rand = randomBytes(3).toString('hex');
    return `${local || 'user'}_${rand}`;
  }

  private generatePassword(): string {
    // 16 chars, URL-safe-ish alphabet without ambiguous glyphs.
    const alphabet =
      'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
    const bytes = randomBytes(16);
    let out = '';
    for (let i = 0; i < 16; i += 1) {
      out += alphabet[bytes[i] % alphabet.length];
    }
    return out;
  }

  private hashEmail(email: string): string {
    return createHash('sha256').update(email).digest('hex');
  }
}
