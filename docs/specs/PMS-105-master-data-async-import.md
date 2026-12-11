# PMS-105 — Master Data asynchronous import (implementation snapshot)

**Issue:** PMS-105 — user-provided task specification (Jira lookup unavailable)  
**Frozen at:** 2026-12-11 (branch `feature/PMS-105-mdm-async-import`)  
**Author:** Codex

> This snapshot records the supplied task because the remote PMS-105 issue could not be read. The user prompt is the implementation acceptance source for this work.

## Scope

**In scope:** Master Data Excel upload, durable job metadata, separate validation and confirmed execution, background processing, progress/history/detail UI, notifications, tenant scoped file storage, result/error artifacts, cancellation/retry, and infrastructure configuration.

**Out of scope:** changing existing Master Data CRUD rules or adding unrelated Master Data entities/fields. Import must call/reuse the existing entity validation and persistence rules.

## Architecture decisions

- PostgreSQL remains the authoritative job/history store; a transactional outbox/reconciliation path prevents a DB/queue dual-write from losing accepted jobs.
- BullMQ + Redis schedules validation and execution work. Worker runs as a separate process.
- Shared queue/storage infrastructure lives under `backend/src/infrastructure/` (`queue-names.ts`, `register-queue.ts`, `redis-connection.ts`, `storage/s3-object-storage.service.ts`); a new queue only adds a name there, a processor, and a worker module registered in `app.module.ts` under `PMS_ROLE=worker`.
- S3-compatible storage holds original and generated artifacts. Local development uses MinIO.
- Progress is persisted per actual row/batch; client polls only nonterminal jobs through one shared RTK Query subscription.
- Validation is read-only and execution requires an explicit confirmation token tied to the preview version.

## Acceptance criteria → verification

| # | Criterion | Verification |
|---|---|---|
| 1 | Upload returns an accepted job and is durable across API/worker restart. | API and worker integration tests |
| 2 | Validation creates a preview without changing Master Data data; execution requires confirmation. | Import service tests |
| 3 | Retries do not duplicate records and tenant/file access is isolated. | Idempotency/security tests |
| 4 | Job Center/history/detail recover after route change and reload. | Frontend tests/manual smoke |
| 5 | Result artifact failure does not rerun committed upserts. | Worker failure-injection test |
