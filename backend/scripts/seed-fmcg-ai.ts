/**
 * FMCG demo seed: AI-generated master data on a dedicated tenant (no e2e-smoke).
 * Requires AI_API_KEY in .env for --execute.
 */
import 'dotenv/config';
import 'reflect-metadata';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Test, type TestingModule } from '@nestjs/testing';
import bcrypt from 'bcrypt';
import { ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { AppModule } from '../src/app.module';
import { AppDataSource } from '../src/database/data-source';
import { Tenant } from '../src/database/entities/tenant.entity';
import { User } from '../src/database/entities/user.entity';
import { readFile } from 'node:fs/promises';
import { FmcgAiService } from '../src/modules/ai/fmcg/fmcg-ai.service';
import { FmcgDatasetApplierService } from '../src/modules/ai/fmcg/fmcg-dataset-applier.service';
import { validateFmcgDataset } from '../src/modules/ai/fmcg/fmcg-dataset.validator';
import {
  clampFmcgItemCount,
  expandFmcgDatasetItems,
} from './fmcg/expand-fmcg-dataset';
import {
  PMS_FMCG_DEMO_TENANT_ID,
  PMS_FMCG_DEMO_TENANT_SLUG,
  PMS_FMCG_SUPPLIER_TENANT_ID,
} from '../src/modules/tenant-seed/tenant-seed.constants';
import {
  purgeOrphanE2eTenants,
  purgeTenantScopedData,
} from './seed-tenant/purge-tenant';

const BUYER_EMAIL = 'fmcg-buyer@pms.demo';
const PASSWORD = 'SecurePass123!';

const CURATED_FIXTURE = path.join(
  process.cwd(),
  'scripts/fmcg/vn-fmcg-curated.fixture.json',
);

function parseArgs(): {
  execute: boolean;
  dryRun: boolean;
  force: boolean;
  useFixture: boolean;
  itemCount: number;
  hint?: string;
} {
  const argv = process.argv.slice(2);
  return {
    execute: argv.includes('--execute'),
    dryRun: argv.includes('--dry-run'),
    force: argv.includes('--force'),
    useFixture: argv.includes('--use-fixture'),
    itemCount: clampFmcgItemCount(
      Number(
        argv.find((a) => a.startsWith('--item-count='))?.split('=')[1] ?? 12,
      ),
    ),
    hint: argv.find((a) => a.startsWith('--hint='))?.split('=').slice(1).join('='),
  };
}

async function ensureTenant(moduleRef: TestingModule): Promise<void> {
  const repo = moduleRef.get<Repository<Tenant>>(getRepositoryToken(Tenant));
  const existing = await repo.findOne({ where: { id: PMS_FMCG_DEMO_TENANT_ID } });
  if (existing) return;
  await repo.save(
    repo.create({
      id: PMS_FMCG_DEMO_TENANT_ID,
      slug: PMS_FMCG_DEMO_TENANT_SLUG,
      name: 'PMS FMCG AI demo',
      status: 'active',
    }),
  );
}

async function ensureBuyer(moduleRef: TestingModule): Promise<string> {
  const users = moduleRef.get<Repository<User>>(getRepositoryToken(User));
  const config = moduleRef.get(ConfigService);
  let user = await users.findOne({ where: { email: BUYER_EMAIL } });
  if (!user) {
    const rounds = config.get('auth.bcryptRounds', { infer: true }) ?? 12;
    const passwordHash = await bcrypt.hash(PASSWORD, rounds);
    user = await users.save(
      users.create({
        email: BUYER_EMAIL,
        passwordHash,
        role: 'buyer',
        accountStatus: 'active',
        tenantId: PMS_FMCG_DEMO_TENANT_ID,
        supplierPortalRole: null,
      }),
    );
  }
  return user.id;
}

async function main(): Promise<void> {
  const args = parseArgs();
  if (!args.execute && !args.dryRun) {
    console.error('Use --dry-run or --execute');
    process.exit(1);
  }
  if (!args.useFixture && !process.env.AI_API_KEY?.trim()) {
    console.error('AI_API_KEY is required (or pass --use-fixture for curated data)');
    process.exit(1);
  }

  if (args.force) {
    await AppDataSource.initialize();
    try {
      await purgeTenantScopedData(AppDataSource, PMS_FMCG_DEMO_TENANT_ID);
      await purgeTenantScopedData(AppDataSource, PMS_FMCG_SUPPLIER_TENANT_ID);
      await purgeOrphanE2eTenants(AppDataSource, [
        PMS_FMCG_DEMO_TENANT_ID,
        PMS_FMCG_SUPPLIER_TENANT_ID,
      ]);
    } finally {
      await AppDataSource.destroy();
    }
  }

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  try {
    await ensureTenant(moduleRef);
    const actorUserId = await ensureBuyer(moduleRef);
    let dataset = args.useFixture
      ? validateFmcgDataset(
          JSON.parse(await readFile(CURATED_FIXTURE, 'utf8')) as unknown,
        )
      : await moduleRef.get(FmcgAiService).generateDataset({
          itemCount: args.itemCount,
          hint: args.hint,
        });
    if (args.useFixture && args.itemCount > dataset.items.length) {
      dataset = expandFmcgDatasetItems(dataset, args.itemCount);
      validateFmcgDataset(dataset);
    }

    const artifactsDir = path.join(process.cwd(), 'seed-artifacts');
    await mkdir(artifactsDir, { recursive: true });
    const datasetPath = path.join(artifactsDir, 'fmcg-ai-dataset.json');
    await writeFile(datasetPath, JSON.stringify(dataset, null, 2));
    console.log(`Wrote ${datasetPath}`);

    if (args.dryRun) {
      console.log(JSON.stringify({ ok: true, mode: 'dry-run', kpis: dataset.kpis }, null, 2));
      return;
    }

    const applier = moduleRef.get(FmcgDatasetApplierService);
    const summary = await applier.apply(
      PMS_FMCG_DEMO_TENANT_ID,
      dataset,
      actorUserId,
    );
    console.log(
      JSON.stringify(
        {
          ok: true,
          tenantId: PMS_FMCG_DEMO_TENANT_ID,
          buyerEmail: BUYER_EMAIL,
          summary,
          suppliersInDataset: dataset.suppliers,
        },
        null,
        2,
      ),
    );
  } finally {
    await moduleRef.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});