# PMS-73 — Notification inbox (FE follow-up)

**Parent:** PMS-73 · **Branch:** `feature/PMS-73-fe-notification-inbox`

## Scope

- Workspace bell opens in-app inbox (`GET /notifications/inbox`).
- Buyer: **Sync outbox** → `POST /notifications/process-outbox`.
- Mark read on click → `PATCH /notifications/inbox/:id/read`.

## Verification

- Manual: buyer portal, bell → list, sync, mark read.
- `npm run build:fe`