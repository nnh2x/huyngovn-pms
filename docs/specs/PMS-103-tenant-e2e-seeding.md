# PMS-103 — Tenant E2E data seeding (spec snapshot)

**Issue:** [PMS-103](https://huyngovn.atlassian.net/browse/PMS-103)  
**Frozen at:** 2026-11-30 (branch `feature/PMS-103-tenant-seed-runner`)  
**Demo tenant UUID:** `32f5e8bd-2150-4f8b-9b33-2177689c5f4b`  
**Default:** `seed_key=pms-full-e2e-v1`, `scenario=full-procurement`, `seed_version=1`

## Scope (this increment)

**In:**

- CLI `npm run seed:tenant` (`--dry-run`, `--execute`, `--verify`)
- `tenant_seed_runs` registry + `TenantSeedModule`
- Schema inventory artifacts from DB
- Execute path delegates procurement flow to `e2e-smoke` with fixed `PMS_SEED_TENANT_ID`

**Increment 2 (branch):**

- Scenario `fmcg-ai-v1` via `seed:tenant --execute` (fixture + `fmcg-e2e.ts`)
- `document-chain.json`, `dependency-dag.json`, `budget_reconciliation_ok` on coverage report
- Demo FMCG tenant `f1c8e7d6-5b4a-493f-9e2d-1a0b9c8d7e6f`

**Increment 3 (follow-up — branch):**

- FMCG + `partial-fulfillment`: PR → RFQ → award → PO → GRN → invoice (match)
- Coverage gate (`coverage-gate.ts`) — `full-procurement` = 100% tenant business tables; FMCG manifest + multi-tenant row counts
- CI job `seed-tenant-coverage` in `pms-e2e.yml` (Postgres + three scenarios)

**Still out:**

- Internal HTTP admin API for seed (optional)

## Acceptance criteria → verification

| # | Criterion | Verification |
|---|-----------|--------------|
| AC-7 | `dry_run` produces no business writes | `--dry-run` + inspect DB / plan JSON |
| AC-8 | Production blocked | `NODE_ENV=production` → error |
| AC-3 | Same seed_key no duplicate run | registry unique index; second `--execute` → 409 unless `--force` |
| AC-1 | Happy path data via services | `e2e-smoke` passes under `--execute` |
| AC-10 | Blocked modules reported honestly | coverage report `run_status`; missing modules TBD in verify |

## API & migration

- Migration: `1731994700000-TenantSeedRun.ts`
- Entity: `TenantSeedRun`

## Open questions

- Staging tenant allowlist env var name
- Whether `e2e-smoke` should be split into importable scenario modules