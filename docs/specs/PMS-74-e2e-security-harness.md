# PMS-74 — E2E / security harness (spec snapshot)

**Issue:** PMS-74 — https://huyngovn.atlassian.net/browse/PMS-74  
**Frozen at:** 2026-11-20 (branch `feature/PMS-72-74-audit-notify-e2e`)

## Scope

- HTTP harness: `backend/scripts/security-smoke.ts` (audit filters, tenant isolation, notification flow).
- Jest mirror: `backend/test/audit-notifications.e2e-spec.ts` (same scenarios when Jest ESM config allows).
- Root script `npm run test:security`.
- Extend `backend/scripts/e2e-smoke.ts` with audit + notification steps.

## Acceptance criteria → verification

| # | Criterion | Verification |
|---|-----------|--------------|
| 1 | Dedicated security e2e runnable in CI | `npm run test:security` |
| 2 | Smoke covers audit filters + notifications | `npm run e2e:smoke` |
| 3 | Cross-tenant audit list returns empty for foreign resource | `audit-notifications.e2e-spec.ts` |