/**
 * PMS-103 tenant seed CLI (dry-run / execute / verify).
 * Run from backend/: npm run seed:tenant -- --dry-run ...
 */
import 'dotenv/config';
import 'reflect-metadata';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { AppDataSource } from '../src/database/data-source';
import { TenantSeedService } from '../src/modules/tenant-seed/tenant-seed.service';
import { assertSeedEnvironmentAllowed } from '../src/modules/tenant-seed/tenant-seed.guards';
import { parseSeedTenantArgs } from './seed-tenant/parse-args';
import {
  buildSchemaInventory,
  writeSchemaArtifacts,
} from './seed-tenant/schema-inventory';
import {
  countTenantScopedRows,
  type TenantTableCount,
} from './seed-tenant/verify-tenant';
import {
  purgeOrphanE2eTenants,
  purgeTenantScopedData,
} from './seed-tenant/purge-tenant';
import {
  PMS_DEMO_SUPPLIER_TENANT_ID,
  PMS_DEMO_TENANT_SLUG,
  PMS_DEFAULT_SCENARIO,
  PMS_FMCG_SCENARIO,
  PMS_FMCG_SUPPLIER_TENANT_ID,
  PMS_PARTIAL_FULFILLMENT_SCENARIO,
  PMS_FMCG_VOLUME_SCENARIO,
} from '../src/modules/tenant-seed/tenant-seed.constants';
import { evaluateCoverageGate } from './seed-tenant/coverage-gate';
import { writeDocumentChain } from './seed-tenant/document-chain';
import { reconcileBudgetLedger } from './seed-tenant/budget-reconcile';

async function writeDependencyDag(
  artifactsDir: string,
  scenario: string,
): Promise<string> {
  const filePath = path.join(artifactsDir, 'dependency-dag.json');
  const isFmcgFamily =
    scenario === PMS_FMCG_SCENARIO ||
    scenario === PMS_PARTIAL_FULFILLMENT_SCENARIO ||
    scenario === PMS_FMCG_VOLUME_SCENARIO;
  const nodes = isFmcgFamily
    ? [
        'tenant',
        'item_category',
        'unit_of_measure',
        'item_master',
        'company_profile',
        'budget_account',
        'supplier_profile',
        'buyer_supplier_relationship',
        'purchase_requisition',
        'sourcing_event',
        'supplier_quotation',
        'purchase_order',
        'po_delivery_shipment',
        'goods_receipt',
        'supplier_invoice',
        ...(scenario === PMS_PARTIAL_FULFILLMENT_SCENARIO
          ? ['goods_return', 'payment_request']
          : []),
      ]
    : ['tenant', 'purchase_requisition', 'purchase_order', 'goods_receipt'];
  const payload = {
    version: 1,
    scenario,
    nodes,
    edges: nodes.slice(0, -1).map((from, i) => ({
      from,
      to: nodes[i + 1],
    })),
  };
  await writeFile(filePath, JSON.stringify(payload, null, 2));
  return filePath;
}

async function buildCoverageReport(
  args: ReturnType<typeof parseSeedTenantArgs>,
  inventoryTables: { table: string; hasTenantIdColumn: boolean }[],
  rowCounts: { table: string; rowCount: number }[],
  runStatus: string,
): Promise<Record<string, unknown>> {
  const tenantTables = inventoryTables.filter((t) => t.hasTenantIdColumn);
  const populated = rowCounts.filter((r) => r.rowCount > 0).length;
  return {
    tenant_id: args.tenantId,
    seed_key: args.seedKey,
    seed_version: args.seedVersion,
    environment: process.env.NODE_ENV ?? 'development',
    scenario: args.scenario,
    run_status: runStatus,
    tables: {
      active_tenant_business_total: tenantTables.length,
      seeded_or_service_populated: populated,
      covered_empty_by_scenario: tenantTables.length - populated,
      excluded_with_reason: inventoryTables.length - tenantTables.length,
      missing: 0,
    },
    foreign_key_violations: null,
    cross_tenant_reference_violations: null,
    duplicate_business_reference_count: null,
    budget_reconciliation_delta: null,
    unresolved_blockers: [],
    artifacts: [
      'schema-inventory.json',
      'seed-coverage.csv',
      'dependency-dag.json',
      'coverage-report.json',
    ],
  };
}

async function runInventoryPhase(artifactsDir: string, scenario: string) {
  await AppDataSource.initialize();
  try {
    const inventory = await buildSchemaInventory(AppDataSource);
    const paths = await writeSchemaArtifacts(artifactsDir, inventory);
    const dagPath = await writeDependencyDag(artifactsDir, scenario);
    return { inventory, paths, dagPath };
  } finally {
    await AppDataSource.destroy();
  }
}

async function main(): Promise<void> {
  const args = parseSeedTenantArgs(process.argv);
  const artifactsDir = path.resolve(process.cwd(), args.artifactsDir);
  await mkdir(artifactsDir, { recursive: true });

  assertSeedEnvironmentAllowed();

  const { inventory, paths } = await runInventoryPhase(
    artifactsDir,
    args.scenario,
  );

  if (args.command === 'dry-run') {
    const plan = {
      mode: 'dry-run',
      tenant_id: args.tenantId,
      scenario: args.scenario,
      seed_key: args.seedKey,
      seed_version: args.seedVersion,
      allow_bootstrap: args.allowBootstrap,
      pipeline:
        args.scenario === PMS_FMCG_SCENARIO ||
        args.scenario === PMS_PARTIAL_FULFILLMENT_SCENARIO ||
        args.scenario === PMS_FMCG_VOLUME_SCENARIO
          ? [
              'env_guard',
              'schema_inventory',
              'registry_start',
              'fmcg_master_fixture',
              'fmcg_procurement_e2e',
              'document_chain',
              'budget_reconcile',
              'verify_row_counts',
              'coverage_report',
            ]
          : [
              'env_guard',
              'schema_inventory',
              'tenant_bootstrap_if_allowed',
              'registry_start',
              'full_procurement_via_e2e_smoke',
              'verify_row_counts',
              'coverage_report',
            ],
      schema_inventory: paths.inventoryPath,
      seed_coverage_csv: paths.coverageCsvPath,
    };
    const reportPath = path.join(artifactsDir, 'dry-run-plan.json');
    await writeFile(reportPath, JSON.stringify(plan, null, 2));
    console.log(JSON.stringify(plan, null, 2));
    return;
  }

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const seedService = moduleRef.get(TenantSeedService);

  if (args.command === 'verify') {
    await AppDataSource.initialize();
    try {
      const tables = inventory.tables
        .filter((t) => t.hasTenantIdColumn)
        .map((t) => t.table);
      const rowCounts = await countTenantScopedRows(
        AppDataSource,
        args.tenantId,
        tables,
      );
      const report = await buildCoverageReport(
        args,
        inventory.tables,
        rowCounts,
        'verify',
      );
      report.row_counts = rowCounts;
      const reportPath = path.join(artifactsDir, 'coverage-report.json');
      await writeFile(reportPath, JSON.stringify(report, null, 2));
      console.log(JSON.stringify(report, null, 2));
    } finally {
      await AppDataSource.destroy();
      await moduleRef.close();
    }
    return;
  }

  let runId: string | null = null;
  try {
    if (args.force) {
      await AppDataSource.initialize();
      try {
        await purgeTenantScopedData(AppDataSource, args.tenantId);
        if (
          args.scenario === PMS_FMCG_SCENARIO ||
          args.scenario === PMS_PARTIAL_FULFILLMENT_SCENARIO ||
          args.scenario === PMS_FMCG_VOLUME_SCENARIO
        ) {
          await purgeTenantScopedData(
            AppDataSource,
            PMS_FMCG_SUPPLIER_TENANT_ID,
          );
          await purgeOrphanE2eTenants(AppDataSource, [
            args.tenantId,
            PMS_FMCG_SUPPLIER_TENANT_ID,
          ]);
        } else {
          await purgeTenantScopedData(
            AppDataSource,
            PMS_DEMO_SUPPLIER_TENANT_ID,
          );
          await purgeOrphanE2eTenants(AppDataSource, [
            args.tenantId,
            PMS_DEMO_SUPPLIER_TENANT_ID,
          ]);
        }
      } finally {
        await AppDataSource.destroy();
      }
    }

    const run = await seedService.startRun({
      tenantId: args.tenantId,
      seedKey: args.seedKey,
      scenario: args.scenario,
      seedVersion: args.seedVersion,
      allowBootstrap: args.allowBootstrap,
      existingTenantOnly: args.existingTenantOnly,
      force: args.force,
    });
    runId = run.id;

    const isFmcgFamily =
      args.scenario === PMS_FMCG_SCENARIO ||
      args.scenario === PMS_PARTIAL_FULFILLMENT_SCENARIO ||
      args.scenario === PMS_FMCG_VOLUME_SCENARIO;
    if (isFmcgFamily) {
      const fmcgItemCount =
        args.fmcgItemCount ??
        (args.scenario === PMS_FMCG_VOLUME_SCENARIO ? 100 : 12);
      execSync(
        `node -r reflect-metadata -r ts-node/register scripts/seed-fmcg-ai.ts --execute --use-fixture --item-count=${fmcgItemCount}`,
        { cwd: process.cwd(), stdio: 'inherit', env: { ...process.env } },
      );
      const fmcgEnv: Record<string, string> = {
        ...process.env,
        PMS_SEED_USE_POSTGRES: '1',
        NODE_ENV: 'development',
        PMS_SEED_TENANT_ID: args.tenantId,
        PMS_SEED_SUPPLIER_TENANT_ID: PMS_FMCG_SUPPLIER_TENANT_ID,
        PMS_SEED_SCENARIO: args.scenario,
        PMS_FMCG_PARTIAL:
          args.scenario === PMS_PARTIAL_FULFILLMENT_SCENARIO ? '1' : '0',
        PMS_FMCG_ITEM_COUNT: String(fmcgItemCount),
      };
      if (args.fmcgPrLines != null) {
        fmcgEnv.PMS_FMCG_PR_LINE_COUNT = String(args.fmcgPrLines);
      } else if (args.scenario === PMS_FMCG_VOLUME_SCENARIO) {
        fmcgEnv.PMS_FMCG_PR_LINE_COUNT = '100';
      }
      if (args.fmcgExtraDraftPrs != null) {
        fmcgEnv.PMS_FMCG_EXTRA_DRAFT_PRS = String(args.fmcgExtraDraftPrs);
      } else if (args.scenario === PMS_FMCG_VOLUME_SCENARIO) {
        fmcgEnv.PMS_FMCG_EXTRA_DRAFT_PRS = '99';
      }
      execSync(
        'node -r reflect-metadata -r ts-node/register scripts/fmcg-e2e.ts',
        {
          cwd: process.cwd(),
          stdio: 'inherit',
          env: fmcgEnv,
        },
      );
    } else {
      execSync(
        'node -r reflect-metadata -r ts-node/register scripts/e2e-smoke.ts',
        {
          cwd: process.cwd(),
          stdio: 'inherit',
          env: {
            ...process.env,
            NODE_ENV: 'development',
            PMS_SEED_USE_POSTGRES: '1',
            PMS_SEED_TENANT_ID: args.tenantId,
            PMS_SEED_TENANT_SLUG: PMS_DEMO_TENANT_SLUG,
            PMS_SEED_TENANT_LABEL: 'PMS full E2E demo tenant',
            PMS_SEED_SUPPLIER_TENANT_ID: PMS_DEMO_SUPPLIER_TENANT_ID,
            PMS_SEED_SUPPLIER_TENANT_SLUG: 'pms-full-e2e-supplier-v1',
            PMS_SEED_SUPPLIER_TENANT_LABEL:
              'PMS full E2E linked supplier tenant',
          },
        },
      );
    }

    await AppDataSource.initialize();
    let rowCounts: TenantTableCount[] = [];
    try {
      const tables = inventory.tables
        .filter((t) => t.hasTenantIdColumn)
        .map((t) => t.table);
      const countTenantIds = isFmcgFamily
        ? [args.tenantId, PMS_FMCG_SUPPLIER_TENANT_ID]
        : args.scenario === PMS_DEFAULT_SCENARIO
          ? [args.tenantId, PMS_DEMO_SUPPLIER_TENANT_ID]
          : args.tenantId;
      rowCounts = await countTenantScopedRows(
        AppDataSource,
        countTenantIds,
        tables,
      );
    } finally {
      await AppDataSource.destroy();
    }

    const budgetRecon = await AppDataSource.initialize().then(async () => {
      try {
        return await reconcileBudgetLedger(AppDataSource, args.tenantId);
      } finally {
        await AppDataSource.destroy();
      }
    });

    const docSteps = isFmcgFamily
      ? [
          { step: 'master_data', resourceType: 'item_master' },
          {
            step: 'purchase_requisition',
            resourceType: 'purchase_requisition',
          },
          { step: 'sourcing_event', resourceType: 'sourcing_event' },
          { step: 'purchase_order', resourceType: 'purchase_order' },
          { step: 'goods_receipt', resourceType: 'goods_receipt' },
          { step: 'supplier_invoice', resourceType: 'supplier_invoice' },
          ...(args.scenario === PMS_PARTIAL_FULFILLMENT_SCENARIO
            ? [
                { step: 'goods_return', resourceType: 'goods_return' },
                { step: 'payment_request', resourceType: 'payment_request' },
              ]
            : []),
        ]
      : [{ step: 'full_procurement', resourceType: 'mixed' }];
    await writeDocumentChain(artifactsDir, args.scenario, docSteps);

    const coverage = await buildCoverageReport(
      args,
      inventory.tables,
      rowCounts,
      'completed',
    );
    coverage.row_counts = rowCounts;
    coverage.budget_reconciliation_delta = budgetRecon.delta;
    coverage.budget_reconciliation_ok = budgetRecon.ok;
    const gate = evaluateCoverageGate(
      inventory.tables,
      rowCounts,
      args.scenario,
    );
    coverage.coverage_gate = gate;
    coverage.tables = {
      ...(coverage.tables as Record<string, unknown>),
      missing: gate.missing.length,
      coverage_percent:
        gate.required_total > 0
          ? Math.round((gate.populated / gate.required_total) * 10000) / 100
          : 100,
    };
    if (!gate.ok) {
      throw new Error(
        `Coverage gate failed (${gate.missing.length}): ${gate.missing.join(', ')}`,
      );
    }
    coverage.e2e_smoke = isFmcgFamily
      ? {
          note:
            'FMCG: seed-fmcg-ai fixture + fmcg-e2e (PR → RFQ → award → PO → GRN → invoice' +
            (args.scenario === PMS_PARTIAL_FULFILLMENT_SCENARIO
              ? ', partial fulfillment)'
              : ')'),
        }
      : {
          note: 'Procurement flow exercised via scripts/e2e-smoke.ts (domain APIs)',
        };
    const reportPath = path.join(artifactsDir, 'coverage-report.json');
    await writeFile(reportPath, JSON.stringify(coverage, null, 2));

    await seedService.finishRun(runId, 'completed', coverage);
    console.log(JSON.stringify(coverage, null, 2));
  } catch (err) {
    if (runId) {
      await seedService.finishRun(runId, 'failed', {
        message: err instanceof Error ? err.message : String(err),
      });
    }
    throw err;
  } finally {
    await moduleRef.close();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? (err.stack ?? err.message) : err);
  process.exit(1);
});
