# PMS-73 — In-app notification engine (spec snapshot)

**Issue:** PMS-73 — https://huyngovn.atlassian.net/browse/PMS-73  
**Frozen at:** 2026-11-20 (branch `feature/PMS-72-74-audit-notify-e2e`)

## Scope

- `in_app_notifications` table + entity.
- Batch processor: pending outbox → in-app row (idempotent via `source_outbox_id`) → mark outbox sent.
- Inbox list (tenant + broadcast or user-targeted), mark read.

**Entities / migration:** `1731994400000-InAppNotification.ts`

## API

| Method | Path | Roles |
|--------|------|-------|
| GET | `/notifications/inbox` | buyer, supplier, platform_admin |
| PATCH | `/notifications/inbox/:id/read` | buyer, supplier, platform_admin |
| POST | `/notifications/process-outbox` | buyer, platform_admin |

## Acceptance criteria → verification

| # | Criterion | Verification |
|---|-----------|--------------|
| 1 | Outbox pending with `buyerTenantId` creates inbox row | `audit-notifications.e2e-spec.ts` |
| 2 | Duplicate process does not duplicate inbox (unique outbox id) | service idempotency check |
| 3 | Mark read sets `readAt` | e2e spec |