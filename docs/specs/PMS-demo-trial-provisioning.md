# Demo trial provisioning — spec snapshot

**Issue:** portfolio trial + `backend/tasks/dump-data-demo.md`  
**Frozen at:** 2026-12-19

## Scope (this increment)

**In:**

- `POST /api/pms/trial` creates an isolated suspended buyer tenant and supplier tenant.
- Background job builds an industry blueprint (AI, or seeded fallback if `AI_API_KEY` is missing).
- Backend calculates prices, tax and totals, then writes master data, budgets, PR, RFQ, quotations, PO, goods receipts and invoices.
- Users stay inactive until validation passes. Credentials are emailed only then.
- Platform-admin read/retry/cancel: `/api/v1/demo-tenants`.

**Out (honest coverage gaps):**

- Admin wizard UI and demo badge.
- Approval-inbox instances, information surveys, payments, goods returns.
- Spec reference volumes (thousands of documents). Public trials use resource caps (`light` by default).

## Acceptance

| # | Criterion | Verification |
|---|-----------|--------------|
| 1 | Trial HTTP returns without waiting for generation | `PmsTrialService` enqueues and returns the existing success message |
| 2 | Blueprint has no future completed documents | `demo-blueprint.builder.spec.ts` |
| 3 | Catalog size cannot exceed the volume cap | same spec |
| 4 | Login is blocked until activation | users created `inactive`, tenants `suspended` |
