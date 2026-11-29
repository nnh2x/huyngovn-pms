import {
  PMS_DEFAULT_SCENARIO,
  PMS_DEFAULT_SEED_KEY,
  PMS_DEFAULT_SEED_VERSION,
  PMS_DEMO_TENANT_ID,
  PMS_FMCG_DEFAULT_SEED_KEY,
  PMS_FMCG_DEMO_TENANT_ID,
  PMS_FMCG_SCENARIO,
  PMS_PARTIAL_FULFILLMENT_SCENARIO,
  PMS_PARTIAL_FULFILLMENT_SEED_KEY,
  PMS_FMCG_VOLUME_SCENARIO,
  PMS_FMCG_VOLUME_SEED_KEY,
} from '../../src/modules/tenant-seed/tenant-seed.constants';

const FMCG_FAMILY = new Set<string>([
  PMS_FMCG_SCENARIO,
  PMS_PARTIAL_FULFILLMENT_SCENARIO,
  PMS_FMCG_VOLUME_SCENARIO,
]);

const SUPPORTED_SCENARIOS = [
  PMS_DEFAULT_SCENARIO,
  PMS_FMCG_SCENARIO,
  PMS_PARTIAL_FULFILLMENT_SCENARIO,
  PMS_FMCG_VOLUME_SCENARIO,
] as const;

export type SeedTenantCommand = 'dry-run' | 'execute' | 'verify';

export type SeedTenantArgs = {
  command: SeedTenantCommand;
  tenantId: string;
  scenario: string;
  seedKey: string;
  seedVersion: number;
  allowBootstrap: boolean;
  existingTenantOnly: boolean;
  force: boolean;
  artifactsDir: string;
  fmcgItemCount: number | null;
  fmcgPrLines: number | null;
  fmcgExtraDraftPrs: number | null;
};

export function parseSeedTenantArgs(argv: string[]): SeedTenantArgs {
  let command: SeedTenantCommand | null = null;
  let tenantId = PMS_DEMO_TENANT_ID;
  let scenario = PMS_DEFAULT_SCENARIO;
  let seedKey = PMS_DEFAULT_SEED_KEY;
  let seedVersion = PMS_DEFAULT_SEED_VERSION;
  let allowBootstrap = false;
  let existingTenantOnly = false;
  let force = false;
  let artifactsDir = 'seed-artifacts';
  let fmcgItemCount: number | null = null;
  let fmcgPrLines: number | null = null;
  let fmcgExtraDraftPrs: number | null = null;

  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') command = 'dry-run';
    else if (arg === '--execute') command = 'execute';
    else if (arg === '--verify') command = 'verify';
    else if (arg === '--allow-bootstrap') allowBootstrap = true;
    else if (arg === '--existing-tenant-only') existingTenantOnly = true;
    else if (arg === '--force') force = true;
    else if (arg === '--tenant-id' && argv[i + 1]) {
      tenantId = argv[++i];
    } else if (arg.startsWith('--tenant-id=')) {
      tenantId = arg.slice('--tenant-id='.length);
    } else if (arg === '--scenario' && argv[i + 1]) {
      scenario = argv[++i];
    } else if (arg.startsWith('--scenario=')) {
      scenario = arg.slice('--scenario='.length);
    } else if (arg === '--seed-key' && argv[i + 1]) {
      seedKey = argv[++i];
    } else if (arg.startsWith('--seed-key=')) {
      seedKey = arg.slice('--seed-key='.length);
    } else if (arg === '--seed-version' && argv[i + 1]) {
      seedVersion = Number(argv[++i]);
    } else if (arg.startsWith('--seed-version=')) {
      seedVersion = Number(arg.slice('--seed-version='.length));
    } else if (arg === '--artifacts-dir' && argv[i + 1]) {
      artifactsDir = argv[++i];
    } else if (arg.startsWith('--artifacts-dir=')) {
      artifactsDir = arg.slice('--artifacts-dir='.length);
    } else if (arg === '--item-count' && argv[i + 1]) {
      fmcgItemCount = Number(argv[++i]);
    } else if (arg.startsWith('--item-count=')) {
      fmcgItemCount = Number(arg.slice('--item-count='.length));
    } else if (arg === '--pr-lines' && argv[i + 1]) {
      fmcgPrLines = Number(argv[++i]);
    } else if (arg.startsWith('--pr-lines=')) {
      fmcgPrLines = Number(arg.slice('--pr-lines='.length));
    } else if (arg === '--extra-draft-prs' && argv[i + 1]) {
      fmcgExtraDraftPrs = Number(argv[++i]);
    } else if (arg.startsWith('--extra-draft-prs=')) {
      fmcgExtraDraftPrs = Number(arg.slice('--extra-draft-prs='.length));
    }
  }

  if (!command) {
    throw new Error(
      'Specify one of --dry-run, --execute, or --verify (see docs/seed/PMS-103-README.md)',
    );
  }
  if (!SUPPORTED_SCENARIOS.includes(scenario as (typeof SUPPORTED_SCENARIOS)[number])) {
    throw new Error(
      `Unsupported scenario: ${scenario} (supported: ${SUPPORTED_SCENARIOS.join(', ')})`,
    );
  }

  let resolvedTenantId = tenantId;
  let resolvedSeedKey = seedKey;
  if (FMCG_FAMILY.has(scenario)) {
    const hasTenantId = argv.some(
      (a, i) =>
        a === '--tenant-id' ||
        a.startsWith('--tenant-id=') ||
        (a === '--tenant-id' && Boolean(argv[i + 1])),
    );
    const hasSeedKey = argv.some(
      (a) => a === '--seed-key' || a.startsWith('--seed-key='),
    );
    if (!hasTenantId) resolvedTenantId = PMS_FMCG_DEMO_TENANT_ID;
    if (!hasSeedKey) {
      resolvedSeedKey =
        scenario === PMS_PARTIAL_FULFILLMENT_SCENARIO
          ? PMS_PARTIAL_FULFILLMENT_SEED_KEY
          : scenario === PMS_FMCG_VOLUME_SCENARIO
            ? PMS_FMCG_VOLUME_SEED_KEY
            : PMS_FMCG_DEFAULT_SEED_KEY;
    }
  }

  return {
    command,
    tenantId: resolvedTenantId,
    scenario,
    seedKey: resolvedSeedKey,
    seedVersion,
    allowBootstrap,
    existingTenantOnly,
    force,
    artifactsDir,
    fmcgItemCount,
    fmcgPrLines,
    fmcgExtraDraftPrs,
  };
}