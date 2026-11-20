# PMS-68 — Release budget on PO cancellation / reduction (spec snapshot)

**Issue:** PMS-68 — https://huyngovn.atlassian.net/browse/PMS-68  
**Frozen at:** 2026-11-20 (branch `feature/PMS-68-po-cancel-budget-release`)

## Scope

**In:** Release unconsumed PO commitment on whole-PO cancel and on amendment apply when total decreases.

**Out:** Partial line cancel, ERP export.

## Rules

1. Release amount = `openCommitmentAmount` per linked `po_budget_commitment` (not exceeding open).
2. Idempotency keys derived from caller key + commitment id.
3. Cancel + release in one DB transaction.
4. Amendment apply releases `baselineTotal − proposedTotal` across commitments with open balance (greedy).

## Verification

| AC | Check |
|----|-------|
| Duplicate cancel safe | idempotent release keys |
| Refund ≤ open commitment | unit `po-cancel-budget-release.spec.ts` |
| Ledger committed decreases | `appendBudgetLedger` on release |