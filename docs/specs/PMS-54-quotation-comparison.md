# PMS-54 — Quotation comparison (spec snapshot)

**Issue:** PMS-54 — https://huyngovn.atlassian.net/browse/PMS-54  
**Frozen at:** 2026-11-20 · branch `feature/PMS-54-quotation-comparison`

## Scope

- Buyer **opens** quotations (`POST …/open-quotations`) — sets `quotationsOpenedAt`; idempotent.
- **`GET …/quotation-comparison`** only when opened; **supplier** cannot access (no cross-supplier leak).
- Matrix: event lines × **submitted** quotations with unit price, tax, line total, delivery (`leadTimeDays`), currency.
- **Price rank** (lowest `totalAmount` = 1); **score rank** from PMS-53 evaluation results when present.
- Same-currency totals are directly comparable; mixed currencies return `priceRank: null` per quote with `comparableTotals: false`.

## API

| Method | Path |
|--------|------|
| POST | `/sourcing-events/:id/open-quotations` |
| GET | `/sourcing-events/:id/quotation-comparison` |

**Migration:** `1731993300000-SourcingQuotationOpening.ts` (`quotations_opened_at` on `sourcing_events`)

## AC → verification

| AC | Verification |
|----|----------------|
| Cross-supplier comparison accurate | `quotation-comparison.spec.ts` + e2e matrix |
| No leak before permitted opening | e2e 403 before open; supplier 403 on comparison |