# PMS-103 — Tenant E2E seed runner (backend)

Jira: [PMS-103](https://huyngovn.atlassian.net/browse/PMS-103)

## Prerequisites

- Postgres with migrations applied (`npm run migration:run` from `backend/`)
- `NODE_ENV` in `development`, `test`, or `staging` (production is blocked)
- For first run on demo tenant UUID, pass `--allow-bootstrap`

## Commands

From `backend/`:

```bash
# Preflight + schema inventory + plan (no business writes beyond inventory files)
npm run seed:tenant -- \
  --dry-run \
  --tenant-id=32f5e8bd-2150-4f8b-9b33-2177689c5f4b \
  --scenario=full-procurement \
  --seed-key=pms-full-e2e-v1 \
  --allow-bootstrap

# Execute: registry + bootstrap tenant + full HTTP flow via e2e-smoke (Postgres)
npm run seed:tenant -- \
  --execute \
  --tenant-id=32f5e8bd-2150-4f8b-9b33-2177689c5f4b \
  --scenario=full-procurement \
  --seed-key=pms-full-e2e-v1 \
  --allow-bootstrap

`--execute` sets `PMS_SEED_USE_POSTGRES=1` so e2e-smoke uses your `.env` database (not in-memory SQLite).

`--force` also **purges all rows** for that `tenant_id` in Postgres (dev/staging only), then re-runs the flow.

# FMCG end-to-end (fixture → … → PO / GRN / hóa đơn match)
npm run seed:tenant -- \
  --execute \
  --scenario=fmcg-ai-v1 \
  --allow-bootstrap \
  --force

# Partial fulfillment (giao nhận một phần + goods return + payment một phần)
npm run seed:tenant -- \
  --execute \
  --scenario=partial-fulfillment \
  --allow-bootstrap \
  --force

# Coverage gate on artifacts (fails if required tables empty)
npm run seed:coverage-gate -- seed-artifacts/coverage-report.json

# Defaults: tenant `f1c8e7d6-5b4a-493f-9e2d-1a0b9c8d7e6f`, seed_key `pms-fmcg-ai-v1`

# Verify row counts per tenant-scoped table (read-only)
npm run seed:tenant:verify -- \
  --tenant-id=32f5e8bd-2150-4f8b-9b33-2177689c5f4b \
  --seed-key=pms-full-e2e-v1
```

Artifacts default to `backend/seed-artifacts/` (`schema-inventory.json`, `seed-coverage.csv`, `coverage-report.json`).

## Idempotency

Re-running `--execute` with the same `tenant_id` + `seed_key` + `seed_version` fails unless `--force` (registry `tenant_seed_runs`).

## Current scope (increment 1)

- ENV guard, tenant bootstrap for demo UUID, seed run registry
- Schema inventory from live Postgres + entity metadata
- **Full procurement documents** created through existing domain APIs in `scripts/e2e-smoke.ts` (not raw SQL)
- Coverage report with per-table row counts for `tenant_id`

`--execute` fails if **coverage gate** không đạt (`coverage_gate` trong `coverage-report.json`). Postgres seed gate: chạy tay **Actions → PMS E2E Smoke → workflow_dispatch** (job `seed-tenant-coverage`, scenario `full-procurement`); không chạy trên mọi PR.