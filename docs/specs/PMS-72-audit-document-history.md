# PMS-72 — Audit trail & document history (spec snapshot)

**Issue:** PMS-72 — https://huyngovn.atlassian.net/browse/PMS-72  
**Frozen at:** 2026-11-20 (branch `feature/PMS-72-74-audit-notify-e2e`)

## Scope

- Paginated audit list with filters: `resourceType`, `resourceId`, `action`, `createdFrom`, `createdTo`.
- Document timeline: chronological audit for one resource.
- Tenant scoping unchanged for non–`platform_admin`.

## API

| Method | Path | Notes |
|--------|------|-------|
| GET | `/common/audit-events` | Query filters on `ListAuditEventsQueryDto` |
| GET | `/common/document-history/:resourceType/:resourceId` | Ascending timeline (max 200) |

## Acceptance criteria → verification

| # | Criterion | Verification |
|---|-----------|--------------|
| 1 | Buyer sees only own-tenant audit when filtering | `audit-notifications.e2e-spec.ts` cross-tenant case |
| 2 | Document history returns events for resource | e2e spec + `e2e-smoke` after company profile |
| 3 | FE can pass filter query params | `frontend/src/api/audit.ts` |