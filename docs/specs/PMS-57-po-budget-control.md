# PMS-57 — PO budget control (spec snapshot)

**Issue:** PMS-57 — https://huyngovn.atlassian.net/browse/PMS-57  
**Frozen at:** 2026-11-20 · branch `feature/PMS-57-po-budget-control`

## Scope

- **`POST /purchase-orders/:id/commit-budget`** transfers PR **reserve → PO commitment** per PO line (reuses PMS-37 engine).
- Links commitments to `purchase_order_id` (no double-count on replay).
- Supports partial amounts per PR line (PO line `lineTotal`); optional `finalize` releases unused PR reserve on touched PRs.
- Idempotent via `idempotencyKey`.

## API

| Method | Path |
|--------|------|
| POST | `/purchase-orders/:id/commit-budget` |
| GET | `/purchase-orders/:id/budget-commitments` |

**Migration:** `1731993600000-PoBudgetPurchaseOrderLink.ts`

## AC → verification

| AC | Verification |
|----|----------------|
| No double counted budget | unique PO+PR line; e2e idempotent POST |
| Multi-PO / partial | reuses split commit logic; e2e full PO 800 on 2×400 lines |