# PMS-43 — Approval Actions (spec snapshot)

**Frozen at:** 2026-11-20 · branch `feature/PMS-43-approval-actions`

## Scope

- **Actions:** approve, reject, return (instance → `returned`), recall (requester → `cancelled`), delegate (reassign pending task role).
- Eligible actor: JWT `role` matches task `approverRole` or `delegatedToRole`; instance `in_progress`; task `pending`.
- Idempotent `idempotencyKey` per action via `approval_instance_events` (unique per tenant).
- Advance tiers when all tasks at `currentStepIndex` are `approved`; final tier → instance `approved`.
- Reject → instance `rejected`, peer tasks `skipped`.
- Outbox: `approval.instance.completed`, `approval.task.action` notifications.
- **Out of scope:** UI (PMS-44), document status sync on source PR/PO.

## AC → verification

| AC | Verification |
|----|----------------|
| Only authorized approver | 403 wrong role; e2e |
| Idempotent retry | same key → same outcome; e2e |
| Revision / resubmit | `returned` allows new instance | unit + e2e |
| History | GET `/:id/events` | e2e |