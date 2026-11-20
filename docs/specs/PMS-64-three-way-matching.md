# PMS-64 — Three-Way Matching (spec snapshot)

**Issue:** PMS-64 — https://huyngovn.atlassian.net/browse/PMS-64  
**Frozen at:** 2026-11-20 (branch `feature/PMS-64-three-way-matching`)

## Scope

Compare submitted supplier invoice vs PO lines vs posted GRN accepted qty; tolerance from `procurement_configs.settings` (`invoiceQtyTolerancePercent`, `invoicePriceTolerancePercent`).

## API

| Method | Path |
|--------|------|
| POST | `/supplier-invoices/:id/match-runs` |
| GET | `/supplier-invoices/:id/match-runs` |

**Migration:** `1731994100000-InvoiceMatchRun.ts`

## AC → verification

| Criterion | Verification |
|-----------|--------------|
| Mismatch → exception | e2e |
| Idempotent run | e2e |
| Partial GRN ok when qty within tolerance | e2e matched |