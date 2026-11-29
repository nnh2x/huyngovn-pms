import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { Tenant } from '../../database/entities/tenant.entity';
import {
  TenantSeedRun,
  type TenantSeedRunStatus,
} from '../../database/entities/tenant-seed-run.entity';
import {
  PMS_DEMO_TENANT_SLUG,
  PMS_DEFAULT_SEED_VERSION,
  PMS_FMCG_DEMO_TENANT_ID,
  PMS_FMCG_DEMO_TENANT_SLUG,
} from './tenant-seed.constants';

function bootstrapTenantMeta(tenantId: string): { slug: string; name: string } {
  if (tenantId === PMS_FMCG_DEMO_TENANT_ID) {
    return {
      slug: PMS_FMCG_DEMO_TENANT_SLUG,
      name: 'PMS FMCG AI demo',
    };
  }
  return {
    slug: PMS_DEMO_TENANT_SLUG,
    name: 'PMS full E2E demo tenant',
  };
}
import { assertSeedEnvironmentAllowed } from './tenant-seed.guards';

export type StartTenantSeedInput = {
  tenantId: string;
  seedKey: string;
  scenario: string;
  seedVersion?: number;
  allowBootstrap?: boolean;
  existingTenantOnly?: boolean;
  force?: boolean;
};

@Injectable()
export class TenantSeedService {
  constructor(
    @InjectRepository(Tenant) private readonly tenants: Repository<Tenant>,
    @InjectRepository(TenantSeedRun)
    private readonly runs: Repository<TenantSeedRun>,
  ) {}

  assertEnvironment(): void {
    assertSeedEnvironmentAllowed();
  }

  async ensureTenant(
    tenantId: string,
    options: { allowBootstrap: boolean; existingTenantOnly: boolean },
  ): Promise<Tenant> {
    const existing = await this.tenants.findOne({ where: { id: tenantId } });
    if (existing) {
      if (existing.status !== 'active') {
        throw new ConflictException(`Tenant ${tenantId} is not active`);
      }
      return existing;
    }
    if (options.existingTenantOnly) {
      throw new NotFoundException(
        `Tenant ${tenantId} does not exist (--existing-tenant-only)`,
      );
    }
    if (!options.allowBootstrap) {
      throw new NotFoundException(
        `Tenant ${tenantId} does not exist. Pass --allow-bootstrap to create demo tenant`,
      );
    }
    const meta = bootstrapTenantMeta(tenantId);
    return this.tenants.save(
      this.tenants.create({
        id: tenantId,
        slug: meta.slug,
        name: meta.name,
        status: 'active',
      }),
    );
  }

  async findCompletedRun(
    tenantId: string,
    seedKey: string,
    seedVersion: number,
  ): Promise<TenantSeedRun | null> {
    return this.runs.findOne({
      where: { tenantId, seedKey, seedVersion, status: 'completed' },
    });
  }

  async startRun(input: StartTenantSeedInput): Promise<TenantSeedRun> {
    this.assertEnvironment();
    const seedVersion = input.seedVersion ?? PMS_DEFAULT_SEED_VERSION;
    if (!input.force) {
      const done = await this.findCompletedRun(
        input.tenantId,
        input.seedKey,
        seedVersion,
      );
      if (done) {
        throw new ConflictException(
          `Seed already completed for ${input.tenantId}/${input.seedKey}/v${seedVersion}`,
        );
      }
    }
    await this.ensureTenant(input.tenantId, {
      allowBootstrap: input.allowBootstrap ?? false,
      existingTenantOnly: input.existingTenantOnly ?? false,
    });

    const correlationId = randomUUID();
    let run = await this.runs.findOne({
      where: {
        tenantId: input.tenantId,
        seedKey: input.seedKey,
        seedVersion,
      },
    });
    if (run && run.status === 'completed' && input.force) {
      run.status = 'pending';
      run.report = null;
      run.completedAt = null;
    }
    if (!run) {
      run = this.runs.create({
        tenantId: input.tenantId,
        seedKey: input.seedKey,
        seedVersion,
        scenario: input.scenario,
        status: 'pending',
        correlationId,
      });
    }
    run.status = 'running';
    run.startedAt = new Date();
    run.correlationId = correlationId;
    return this.runs.save(run);
  }

  async finishRun(
    runId: string,
    status: TenantSeedRunStatus,
    report: Record<string, unknown>,
  ): Promise<TenantSeedRun> {
    const run = await this.runs.findOne({ where: { id: runId } });
    if (!run) {
      throw new NotFoundException('Seed run not found');
    }
    run.status = status;
    run.report = report;
    run.completedAt = new Date();
    return this.runs.save(run);
  }
}
