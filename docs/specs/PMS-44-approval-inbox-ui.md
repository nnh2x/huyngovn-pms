# PMS-44 — Approval Inbox UI (spec snapshot)

**Frozen at:** 2026-11-20 · branch `feature/PMS-44-approval-inbox-ui`

## Scope

- Buyer login (register/login against existing auth API) with token in `sessionStorage`.
- **Inbox:** `GET /approval-instances/tasks/inbox` — user-specific pending queue.
- **Detail:** instance + tasks + `GET /:id/events` timeline.
- **Actions:** approve, reject, return with comment + idempotency key (server-side permission).
- Loading, empty, and error states.

## AC → verification

| AC | Verification |
|----|----------------|
| User-specific queue | inbox list after buyer login |
| Loading/error/empty | manual UI + build |
| Permissions server-side | API returns 403 without role; UI surfaces errors |