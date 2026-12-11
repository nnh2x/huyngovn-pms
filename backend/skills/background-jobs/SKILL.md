---
name: background-jobs
description: Use whenever adding or changing queued/background work in huyngovn-pms — Excel imports (master-data or transaction-data), exports, report/sync jobs, BullMQ workers, import progress/history UI. MUST be used when the user mentions queue, background job, import job, worker, BullMQ, tiến độ import, or wants a new importable entity (items, locations, suppliers, PR, PO...). It defines the shared BackgroundJobsModule provider, handler-by-job_type dispatch, generic jobs tables, and the exact checklist for wiring a new import/job type without rewriting the pipeline.
---

# Background Jobs (huyngovn-pms)

One shared queue provider serves every background job in the system.
Feature modules never implement their own queue, lifecycle, logging or
retry logic — they call `JobsService` and supply only their business hooks.

## When to use

- Adding a new importable entity (master data: items, locations, suppliers,
  currencies...; transaction data: purchase requisitions, purchase orders...)
- Adding any other queued action (export, report generation, sync, bulk
  recompute) that needs progress, history, retry or cancellation
- Touching import validate/execute, job files, preview, or the worker
- Debugging stuck/failed import jobs

Do NOT use a queue for ordinary synchronous CRUD — only work that is
long-running, retryable, or needs user-visible progress/history.

## Architecture (do not deviate)

```
backend/src/infrastructure/queue/        # redisConnection(), registerQueue(), QUEUE_NAMES
backend/src/infrastructure/storage/      # S3ObjectStorage (put/get/delete/checksum)

backend/src/modules/background-jobs/     # THE shared provider — import this, call JobsService
  background-jobs.module.ts              # producer side: queue + JobsService + registry
  background-jobs-worker.module.ts       # worker side: generic processor
  jobs.service.ts                        # ALL lifecycle logic (see below)
  background-jobs.processor.ts           # dispatch by job_type + action
  job-handler.registry.ts                # job_type -> handler map
  background-jobs.types.ts               # BackgroundJob, statuses, validate hooks

backend/src/modules/master-data-imports/ # feature module: master-data import APIs
  master-data-imports.controller.ts      # all /master-data/* routes
  master-data-imports.module.ts
  master-data-import.types.ts            # MASTER_DATA_IMPORT_JOB_TYPE + aliases
  shared/excel-safety.ts (+ spec)        # formula-injection guard for generated workbooks
  items/                                 # entity-specific import logic
    item-import.service.ts               # create wrapper, template, validate hooks, execute delegate
    item-import.handler.ts               # registers handler for master_data_import
  locations/                             # (future) same shape per entity

backend/src/modules/items/               # domain module owns DB writes for items
  item-import-writer.service.ts          # @Injectable writer: applyRow + private helpers
  item-import.types.ts                   # ItemImportRow, ExistingItem
```

Later, `transaction-data-imports/` mirrors `master-data-imports/` (own
controller/handler/entity folders) and reuses the same provider. Domain
writers live in their domain modules (`purchase-requisitions/`,
`purchase-orders/`, `delivery-locations/`, ...).

## Generic tables (never prefix per feature)

| Table | Purpose |
|---|---|
| `jobs` | One row per job. `job_type` discriminates the handler (`master_data_import`, future `transaction_data_import`, ...); `entity_type`, `status`, `stage`, progress/counters, `next_action`, `queue_generation`, `preview_version`, `idempotency_key` (unique per tenant), `expires_at` |
| `job_files` | Artifacts per job: `ORIGINAL` upload + generated `PREVIEW`/`VALIDATION`/`RESULT`/`ERROR` |
| `job_events` | Append-only job log (status/stage/message/metadata) — the Activity Log UI reads this |
| `import_job_rows` | Preview rows for import jobs only (source/planned/before JSON, action, row status) |

Rules:

- Never create `xxx_import_jobs` tables per feature and never rename
  generic tables with a business prefix (that is how `master_data_*`
  happened and why it had to be migrated away).
- Schema changes go in a NEW migration (timestamp +100000 over the newest
  migration). Never edit a migration that has already run.
- PostgreSQL is the source of truth; Redis/BullMQ only schedules. Losing a
  queue message must be recoverable by reconciliation (see JobsService).

## What JobsService already provides (call these, don't rewrite)

Queue/lifecycle: `schedule(jobId, action?)`, `createJob({...})`,
`withJobLock(jobId, work)`, `syncJobCounters(jobId)`, `logEvent(...)`,
`failJob(...)`, `notifyJob(...)`, `cancel`, `retry`, plus the 5s
reconcile timer and expiry cleanup in `onModuleInit`.

Import pipeline: `validateImportJob(jobId, tenantId, hooks)` and
`executeImportJob(jobId, tenantId, { applyRow, generateArtifacts, notifyRoute })`
— status transitions, batched row processing, counter sync (including the
retry-with-no-PREVIEW-rows case), artifact generation step, terminal
status, event log and notification are all handled there.

Queries/files: `list`, `get`, `events`, `files`, `download`, `previewFile`,
`previewRows`, `confirmJob`, `updateFilePreview` (edit ORIGINAL cells +
reset job for revalidation), `saveArtifact`.

If a feature needs something from this list, call it. If it is genuinely
missing, add it to `JobsService` once — never copy it into a feature service.

## Adding a new import type — checklist

Example: delivery locations next; PR/PO later follows the same steps.

1. **Domain writer** in the domain module (`modules/delivery-locations/`):
   an `@Injectable() class LocationImportWriterService` with one public
   method `applyRow(rowId, tenantId, jobId)` that runs ONE transaction:
   lock the import row (`FOR UPDATE`, skip if not `PREVIEW`), handle
   `SKIP`, advisory-lock by tenant+business key, load the target row
   `FOR UPDATE`, stale-check against `before_updated_at` (changed after
   preview -> row `ERROR/PREVIEW_STALE`), INSERT or UPDATE (COALESCE so
   only provided fields overwrite), mark row `COMPLETED`, write the audit
   event. Constraint violations (PG codes 23503/23505/23514/22P02/22001)
   become row `ERROR/BUSINESS_RULE`; anything else rethrows for retry.
   Register + export it from the domain module. Row/existing shapes go in
   `<entity>-import.types.ts` next to the writer.
2. **Feature service** in `master-data-imports/<entity>/`:
   - `create(entity, file, key, user)` — guard `entity === '<entity>'`,
     then delegate to `jobs.createJob({ user, entityType, jobType, file,
     idempotencyKey: key, storageKeyPrefix, maxActivePerTenant,
     retentionDays, lockKey })` (feature env vars stay feature-side).
   - `template(entity)` — sample workbook with the entity's exact headers.
   - `validate(jobId, tenantId)` — thin wrapper:
     `jobs.withJobLock(jobId, () => jobs.validateImportJob(jobId, tenantId, hooks))`
     where hooks provide `requiredColumns`, `businessKey(raw)`,
     `fetchExisting(tenantId, keys)`, `mapRow({rowNumber, raw, hasFormula,
     existing})` (per-row nghiệp vụ: validate fields, build planned row,
     before snapshot, INSERT/UPDATE/SKIP/ERROR), `createArtifacts`
     (entity-shaped PREVIEW/VALIDATION workbooks via `jobs.saveArtifact`),
     `notifyRoute`.
   - `execute(jobId, tenantId)` — delegate:
     `jobs.withJobLock(jobId, () => jobs.executeImportJob(jobId, tenantId, {
     applyRow: (row) => writer.applyRow(row.id, tenantId, jobId),
     generateArtifacts: (j, t) => jobs.generateImportArtifacts(j, t),
     notifyRoute }))`. Write a custom `generateArtifacts` only if the
     generic result/errors workbooks don't fit the entity.
3. **Handler**: `@Injectable() class XxxImportHandler implements
   OnModuleInit` registering `{ validate, execute }` for its `job_type`
   (e.g. `master_data_import` — one job type may cover several entities of
   the same feature module; keep a single handler per feature and branch
   inside on `entity_type` only when a second entity actually lands).
4. **Controller/routes**: add to the feature controller. Generic endpoints
   (list/get/events/files/download/previewFile/cancel/retry/confirm/
   previewRows/updateFilePreview) call `JobsService`; upload, template and
   entity confirm-flow specifics call the feature service. Keep the
   `/master-data/...` URL shape; transaction-data gets its own prefix.
5. **Module wiring**: feature module imports `BackgroundJobsModule` + the
   domain module, provides its service + handler. `AppModule` worker list
   (gated on `PMS_ROLE=worker`) contains only `BackgroundJobsWorkerModule`
   — it is already there; do not add per-feature worker modules.
6. **Frontend**: upload via the feature's RTK mutation, progress/history
   via the existing job APIs and `ImportJobDetailModal` /
   `ImportFilePreviewModal` components. Do not build new job UI.

## Invariants (learned the hard way — keep them)

- **Never rewrite the pipeline per feature.** If you copy execute/validate
  logic into a new service, stop and extract instead.
- **Counters are recomputed from `import_job_rows`** (`syncJobCounters`)
  after every batch AND once more before artifacts — a retry that finds
  zero `PREVIEW` rows must still finish with correct counters, never 0.
- **Cast reused SQL parameters explicitly** (`$2::int::numeric`,
  `$3::text`). Postgres deduces one type per parameter; a parameter used
  both as int column and in a numeric expression (or text column and a
  `CASE WHEN` condition) fails with "inconsistent types deduced".
- **Log before failing, and never let failure-handling mask the cause.**
  The processor logs the original error with stack, then `failJobSafe`
  ensures a broken `failJob` cannot hide it.
- **Log appends inside a business transaction stay inline** (same
  transaction as the rows they describe); standalone appends go through
  `jobs.logEvent`.
- **Checksum-verify files** read from storage before trusting them;
  re-checksum after any rewrite and update `job_files` size/checksum.
- **Generate Excel safely**: run every system-written cell through
  `safeExcelValue` (formula-injection), reject formula cells on upload.
- **Idempotency + dedupe**: jobs unique per (tenant, idempotency_key);
  BullMQ job ids include `queue_generation` so a rescheduled generation
  never collides with a dead one.
- **Env**: `REDIS_URL` must be `redis://` (not `http://`); `S3_*` follows
  `docker-compose.yml` locally. Local worker uses `WORKER_PORT`
  (default 8080) — sharing the API's `PORT` crashes it; production uses
  the platform-injected `PORT`. `start:worker` must point at
  `dist/worker-main.js` (extensionless entry fails to resolve).
- **Webhook keys are reserved, not implemented:** `WEBHOOK_SECRET` exists
  in `.env.example` (empty) and local `backend/.env` (generated) for future
  HMAC signing of outbound webhook payloads delivered as background jobs.
  Generate with `openssl rand -hex 32`; never commit a real value, and do
  not build webhook delivery until a feature needs it.
- **Startup order**: build to a complete `dist`, start API, wait for
  health, then start the worker. Starting the worker while
  `nest start --watch` is mid-compile (or running a manual build
  concurrently with watch) races on `dist/` and crashes with
  `MODULE_NOT_FOUND`.

## Verify after any queue/import change

1. `npm run build` (backend) and lint on touched folders — but do not run
   a manual build while `nest start --watch` is active; use
   `tsc --noEmit` + eslint, let watch rebuild, then check `/api/v1/health`.
2. `npm run migration:run` if you added a migration; confirm table names
   via `pg_tables` (no `master_data_*` tables should remain).
3. Restart worker; `GET http://127.0.0.1:8080/healthz` -> 200.
4. End-to-end with a real small file: upload -> `AWAITING_CONFIRMATION`
   -> confirm -> `COMPLETED` with correct counters; files list contains
   ORIGINAL/PREVIEW/VALIDATION/RESULT (via `saveArtifact`); items/rows
   actually persisted; worker log has no `ERROR`.
5. Run the touched unit specs (e.g. `shared/excel-safety.spec.ts`).

## Anti-patterns

- New queue per feature, or a new `master_data_xxx`/`xxx_import_jobs` table
- Copying counters/lock/notify/fail logic into a feature service
- Hand-rolled function bags where a domain `@Injectable` writer service belongs
- Editing generated artifacts (PREVIEW/RESULT/ERROR) — only `ORIGINAL` is editable
- Saving a truncated preview (first 100 rows) over the original file
- Adding a per-feature processor instead of registering a handler
