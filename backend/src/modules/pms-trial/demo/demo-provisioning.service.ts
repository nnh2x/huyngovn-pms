import {
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { LessThan, Repository } from 'typeorm';
import type { AppConfiguration } from '../../../config/configuration';
import { BuyerSupplierRelationship } from '../../../database/entities/buyer-supplier-relationship.entity';
import {
  DemoTrialRequest,
  type DemoGenerationStatus,
} from '../../../database/entities/demo-trial-request.entity';
import { SupplierProfile } from '../../../database/entities/supplier-profile.entity';
import { Tenant } from '../../../database/entities/tenant.entity';
import { User } from '../../../database/entities/user.entity';
import { AuditService } from '../../common-services/audit.service';
import { TenantsService } from '../../tenants/tenants.service';
import { MailService } from '../mail/mail.service';
import {
  buildTrialEmail,
  type TrialEmailLocale,
} from '../mail/trial-email.templates';
import type { DemoBlueprint } from './demo-blueprint';
import { DemoBlueprintGenerator } from './demo-blueprint.generator';
import {
  DemoDataApplierService,
  type DemoApplyContext,
} from './demo-data-applier.service';

const TERMINAL = new Set<DemoGenerationStatus>([
  'READY',
  'CANCELLED',
  'EXPIRED',
]);
const LOCK_MS = 2 * 60 * 1000;

@Injectable()
export class DemoProvisioningService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DemoProvisioningService.name);
  private readonly inflight = new Set<string>();
  private timer?: NodeJS.Timeout;

  constructor(
    @InjectRepository(DemoTrialRequest)
    private readonly trials: Repository<DemoTrialRequest>,
    @InjectRepository(Tenant) private readonly tenants: Repository<Tenant>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(SupplierProfile)
    private readonly profiles: Repository<SupplierProfile>,
    @InjectRepository(BuyerSupplierRelationship)
    private readonly relationships: Repository<BuyerSupplierRelationship>,
    private readonly tenantsService: TenantsService,
    private readonly config: ConfigService<AppConfiguration, true>,
    private readonly mail: MailService,
    private readonly audit: AuditService,
    private readonly blueprints: DemoBlueprintGenerator,
    private readonly applier: DemoDataApplierService,
  ) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test') return;
    if (process.env.PMS_DEMO_AUTO_RESUME === 'false') return;
    this.timer = setInterval(() => void this.resumeStale(), 60_000);
    this.timer.unref();
    void this.resumeStale();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  enqueue(requestId: string): void {
    setImmediate(() => {
      void this.run(requestId);
    });
  }

  async run(requestId: string): Promise<void> {
    if (this.inflight.has(requestId)) {
      this.logger.warn(`Demo ${requestId} already running in this process`);
      return;
    }
    const acquired = await this.acquire(requestId);
    if (!acquired) {
      this.logger.warn(`Demo ${requestId} lock not acquired`);
      return;
    }
    this.inflight.add(requestId);
    try {
      await this.execute(requestId);
    } catch (error) {
      await this.fail(requestId, error);
    } finally {
      this.inflight.delete(requestId);
    }
  }

  async retry(requestId: string): Promise<DemoTrialRequest> {
    const row = await this.require(requestId);
    if (row.generationStatus === 'READY') return row;
    row.status = 'provisioning';
    row.generationStatus = 'PENDING';
    row.generationError = null;
    row.generationLock = null;
    await this.trials.save(row);
    this.enqueue(requestId);
    return row;
  }

  async cancel(requestId: string): Promise<DemoTrialRequest> {
    const row = await this.require(requestId);
    if (row.generationStatus === 'READY') return row;
    row.generationStatus = 'CANCELLED';
    row.status = 'cancelled';
    row.generationLock = null;
    return this.trials.save(row);
  }

  private async execute(requestId: string): Promise<void> {
    let row = await this.require(requestId);
    if (await this.stopped(row)) return;

    await this.stage(row, 'ANALYZING_INDUSTRY');
    await this.stage(row, 'GENERATING_BLUEPRINT');
    const generated = await this.blueprints.generate({
      seed: row.generationSeed ?? requestId,
      companyName: row.companyName ?? undefined,
      industries: row.industries ?? ['FMCG'],
      industryOther:
        typeof row.config?.industryOther === 'string'
          ? row.config.industryOther
          : undefined,
      companySize: row.companySize ?? undefined,
      businessDescription:
        typeof row.config?.businessDescription === 'string'
          ? row.config.businessDescription
          : undefined,
      dataVolume: row.dataVolume ?? undefined,
      historicalYears:
        typeof row.config?.historicalYears === 'number'
          ? row.config.historicalYears
          : undefined,
      annualBudget:
        typeof row.config?.annualBudget === 'number'
          ? row.config.annualBudget
          : undefined,
      currency:
        typeof row.config?.currency === 'string'
          ? row.config.currency
          : undefined,
      country:
        typeof row.config?.country === 'string'
          ? row.config.country
          : undefined,
      additionalInstructions:
        typeof row.config?.additionalInstructions === 'string'
          ? row.config.additionalInstructions
          : undefined,
    });
    row.blueprint = generated.blueprint as unknown as Record<string, unknown>;
    row.aiModel = generated.model;
    row.progress = {
      ...(row.progress ?? {}),
      model: generated.model,
      source: generated.blueprint.source,
      tokenUsage: generated.usage,
    };
    await this.stage(row, 'VALIDATING_BLUEPRINT');
    if (await this.stopped(row)) return;

    await this.stage(row, 'PROVISIONING_TENANT');
    const blueprint = generated.blueprint;
    await this.tenants.update(
      { id: row.buyerTenantId },
      { name: blueprint.company.name },
    );
    const supplierUsers = await this.ensureSuppliers(row, blueprint);
    if (await this.stopped(row)) return;

    await this.stage(row, 'GENERATING_MASTER_DATA');
    await this.stage(row, 'GENERATING_TRANSACTION_DATA');
    const summary = await this.applier.apply(blueprint, {
      buyerTenantId: row.buyerTenantId,
      adminUserId: row.adminUserId,
      supplierUsers,
    } satisfies DemoApplyContext);
    row.progress = {
      ...(row.progress ?? {}),
      counts: summary.counts,
      coverage: summary.coverage,
      scenarios: blueprint.scenarios.length,
    };
    await this.trials.save(row);

    await this.stage(row, 'VALIDATING_DATA');
    this.assertUsable(summary.counts);
    if (await this.stopped(row)) return;

    await this.activate(row, blueprint);
  }

  private async ensureSuppliers(
    row: DemoTrialRequest,
    blueprint: DemoBlueprint,
  ): Promise<DemoApplyContext['supplierUsers']> {
    const primary = blueprint.suppliers[0];
    const primaryProfile = await this.profiles.findOne({
      where: { tenantId: row.supplierTenantId },
    });
    if (primaryProfile && primary) {
      primaryProfile.legalName = primary.legalName;
      primaryProfile.taxId = primary.taxId;
      primaryProfile.legalAddress = primary.address;
      primaryProfile.contactName = 'Demo supplier contact';
      primaryProfile.contactEmail = row.supplierLoginEmail;
      await this.profiles.save(primaryProfile);
    }
    const out: DemoApplyContext['supplierUsers'] = [
      {
        code: primary?.code ?? 'SUP-001',
        userId: row.supplierUserId,
        tenantId: row.supplierTenantId,
        profileId: primaryProfile?.id ?? '',
      },
    ];
    const rounds = this.config.get('auth.bcryptRounds', { infer: true });
    for (const [index, supplier] of blueprint.suppliers.slice(1).entries()) {
      const slug = `demo-ncc-${(row.generationSeed ?? 'x').slice(0, 8)}-${index + 2}`;
      let tenant = await this.tenants.findOne({ where: { slug } });
      if (!tenant) {
        tenant = await this.tenants.save(
          this.tenants.create({
            slug,
            name: supplier.legalName,
            status: 'suspended',
          }),
        );
      }
      const email = `ncc_${(row.generationSeed ?? 'x').slice(0, 8)}_${index + 2}@pms.demo`;
      let user = await this.users.findOne({ where: { email } });
      if (!user) {
        user = await this.users.save(
          this.users.create({
            email,
            passwordHash: await bcrypt.hash(
              randomBytes(18).toString('hex'),
              rounds,
            ),
            role: 'supplier',
            accountStatus: 'inactive',
            mustChangePassword: false,
            tenantId: tenant.id,
            supplierPortalRole: 'admin',
            supplierProfileId: null,
          }),
        );
        await this.tenantsService.attachUserToTenant(user.id, tenant.id);
      }
      let profile = await this.profiles.findOne({
        where: { buyerTenantId: row.buyerTenantId, taxId: supplier.taxId },
      });
      if (!profile) {
        profile = await this.profiles.save(
          this.profiles.create({
            tenantId: tenant.id,
            buyerTenantId: row.buyerTenantId,
            legalName: supplier.legalName,
            taxId: supplier.taxId,
            legalAddress: supplier.address,
            contactName: 'Demo supplier contact',
            contactEmail: email,
            status: 'approved',
          }),
        );
      }
      if (!user.supplierProfileId) {
        user.supplierProfileId = profile.id;
        await this.users.save(user);
      }
      const link = await this.relationships.findOne({
        where: {
          buyerTenantId: row.buyerTenantId,
          supplierTenantId: tenant.id,
        },
      });
      if (!link) {
        await this.relationships.save(
          this.relationships.create({
            buyerTenantId: row.buyerTenantId,
            supplierTenantId: tenant.id,
            supplierProfileId: profile.id,
            status: 'active',
            categories: [],
          }),
        );
      }
      out.push({
        code: supplier.code,
        userId: user.id,
        tenantId: tenant.id,
        profileId: profile.id,
      });
    }
    return out;
  }

  private async activate(
    row: DemoTrialRequest,
    blueprint: DemoBlueprint,
  ): Promise<void> {
    const adminPassword = generatePassword();
    const supplierPassword = generatePassword();
    const rounds = this.config.get('auth.bcryptRounds', { infer: true });
    await this.users.update(
      { id: row.adminUserId },
      {
        passwordHash: await bcrypt.hash(adminPassword, rounds),
        accountStatus: 'active',
      },
    );
    await this.users.update(
      { id: row.supplierUserId },
      {
        passwordHash: await bcrypt.hash(supplierPassword, rounds),
        accountStatus: 'active',
      },
    );
    await this.tenants.update({ id: row.buyerTenantId }, { status: 'active' });
    await this.tenants.update(
      { id: row.supplierTenantId },
      { status: 'active' },
    );
    const extras = await this.relationships.find({
      where: { buyerTenantId: row.buyerTenantId },
    });
    for (const link of extras) {
      await this.tenants.update(
        { id: link.supplierTenantId },
        { status: 'active' },
      );
      await this.users.update(
        { tenantId: link.supplierTenantId, accountStatus: 'inactive' },
        { accountStatus: 'active' },
      );
    }

    row.status = 'active';
    row.generationStatus = 'READY';
    row.generationLock = null;
    row.generationError = null;
    row.activatedAt = new Date();
    row.lastSentAt = new Date();
    row.progress = {
      ...(row.progress ?? {}),
      stage: 'READY',
      companyName: blueprint.company.name,
    };
    await this.trials.save(row);

    const locale: TrialEmailLocale = row.locale === 'vi' ? 'vi' : 'en';
    try {
      const email = buildTrialEmail(locale, {
        ...this.urls(row),
        adminUsername: row.adminLoginEmail,
        adminPassword,
        supplierUsername: row.supplierLoginEmail,
        supplierPassword,
        expiresAt: row.expiresAt,
      });
      await this.mail.send({
        to: row.ownerEmail,
        subject: email.subject,
        text: email.text,
        html: email.html,
      });
    } catch (error) {
      this.logger.error(
        `Demo credentials mail failed request=${row.id}: ${(error as Error).message}`,
      );
      row.progress = {
        ...(row.progress ?? {}),
        mailError: 'credentials_email_failed',
      };
      await this.trials.save(row);
    }

    await this.audit.log({
      tenantId: row.buyerTenantId,
      actorUserId: null,
      action: 'pms.trial.ready',
      resourceType: 'demo_trial_request',
      resourceId: row.id,
      metadata: {
        model: row.aiModel,
        seed: row.generationSeed,
        industries: row.industries,
      },
    });
  }

  private async fail(requestId: string, error: unknown): Promise<void> {
    const message =
      error instanceof Error ? error.message : 'Demo generation failed';
    this.logger.error(`Demo provisioning ${requestId} failed: ${message}`);
    const row = await this.trials.findOne({ where: { id: requestId } });
    if (!row || row.generationStatus === 'CANCELLED') return;
    row.status = 'failed';
    row.generationStatus = 'FAILED';
    row.generationError = message.slice(0, 1000);
    row.generationLock = null;
    await this.trials.save(row);
    const locale: TrialEmailLocale = row.locale === 'vi' ? 'vi' : 'en';
    try {
      await this.mail.send({
        to: row.ownerEmail,
        subject:
          locale === 'vi'
            ? 'Chưa tạo được demo PMS'
            : 'PMS demo could not be prepared',
        text:
          locale === 'vi'
            ? 'Hệ thống chưa hoàn tất dữ liệu demo. Vui lòng gửi lại yêu cầu sau ít phút.'
            : 'We could not finish preparing your demo data. Please submit the request again in a few minutes.',
      });
    } catch {
      // Mail failure must not hide the provisioning error already stored.
    }
  }

  private assertUsable(counts: Record<string, number>): void {
    if (
      (counts.items ?? 0) < 1 ||
      (counts.prs ?? 0) < 1 ||
      (counts.suppliers ?? 0) < 1
    ) {
      throw new Error('Demo data failed coverage checks');
    }
  }

  private async stage(
    row: DemoTrialRequest,
    status: DemoGenerationStatus,
  ): Promise<void> {
    row.generationStatus = status;
    row.generationLock = new Date();
    row.progress = { ...(row.progress ?? {}), stage: status };
    await this.trials.save(row);
  }

  private async stopped(row: DemoTrialRequest): Promise<boolean> {
    const fresh = await this.trials.findOne({ where: { id: row.id } });
    return (
      !fresh ||
      fresh.generationStatus === 'CANCELLED' ||
      fresh.status === 'cancelled'
    );
  }

  private async acquire(requestId: string): Promise<boolean> {
    const stale = new Date(Date.now() - LOCK_MS);
    const result = await this.trials
      .createQueryBuilder()
      .update(DemoTrialRequest)
      .set({
        generationLock: new Date(),
        generationStatus: 'ANALYZING_INDUSTRY',
      })
      .where('id = :id', { id: requestId })
      .andWhere('generation_status NOT IN (:...terminal)', {
        terminal: ['READY', 'CANCELLED', 'EXPIRED'],
      })
      .andWhere('(generation_lock IS NULL OR generation_lock < :stale)', {
        stale,
      })
      .execute();
    return (result.affected ?? 0) > 0;
  }

  private async resumeStale(): Promise<void> {
    const stale = new Date(Date.now() - LOCK_MS);
    const rows = await this.trials.find({
      where: [
        { status: 'provisioning', generationLock: LessThan(stale) },
        { status: 'provisioning', generationStatus: 'PENDING' },
      ],
      take: 5,
    });
    for (const row of rows) {
      if (TERMINAL.has(row.generationStatus)) continue;
      this.enqueue(row.id);
    }
  }

  private async require(id: string): Promise<DemoTrialRequest> {
    const row = await this.trials.findOne({ where: { id } });
    if (!row) throw new NotFoundException('Demo request not found');
    return row;
  }

  private urls(row: DemoTrialRequest) {
    const base = this.config
      .get('pmsDemo.loginUrl', { infer: true })
      .replace(/\/$/, '');
    const adminOverride = this.config
      .get('pmsDemo.adminLoginUrl', { infer: true })
      .trim();
    const supplierOverride = this.config
      .get('pmsDemo.supplierLoginUrl', { infer: true })
      .trim();
    return {
      adminLoginUrl:
        adminOverride ||
        `${base}/${encodeURIComponent(row.buyerTenantId)}/login`,
      supplierLoginUrl:
        supplierOverride ||
        `${base}/${encodeURIComponent(row.supplierTenantId)}/supplier/login`,
      loginUrl: base,
      supportEmail: this.config.get('pmsDemo.supportEmail', { infer: true }),
    };
  }
}

function generatePassword(): string {
  const alphabet =
    'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
  const bytes = randomBytes(16);
  let out = '';
  for (let i = 0; i < 16; i += 1) out += alphabet[bytes[i] % alphabet.length];
  return out;
}
