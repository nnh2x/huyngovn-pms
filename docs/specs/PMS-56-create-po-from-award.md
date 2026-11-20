# PMS-56 — Create PO from award (spec snapshot)

**Issue:** PMS-56 — https://huyngovn.atlassian.net/browse/PMS-56  
**Frozen at:** 2026-11-20 · branch `feature/PMS-56-create-po-from-award`

## Scope

- From **approved** award: create **one PO per supplier** (idempotent batch via `idempotencyKey`).
- Lines snapshot unit price, tax, totals; trace PR line + award line + quotation line.
- Optional `deliveryLocationId`, `paymentTerms` on batch.
- Prevent duplicate PO generation for same award lines.

## API

| Method | Path |
|--------|------|
| POST | `/sourcing-events/:id/purchase-orders` |
| GET | `/sourcing-events/:id/purchase-orders` |
| GET | `/purchase-orders/:id` |

**Migration:** `1731993500000-PurchaseOrderFromAward.ts`

## AC → verification

| AC | Verification |
|----|----------------|
| One RFQ → multiple POs | e2e N suppliers when applicable; 1 PO in current smoke |
| PR-line traceability | PO lines carry `purchaseRequisitionLineId`, `awardLineId` |
| Idempotent batch | e2e duplicate POST same key |