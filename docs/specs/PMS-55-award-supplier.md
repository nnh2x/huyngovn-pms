# PMS-55 — Award supplier / split award (spec snapshot)

**Issue:** PMS-55 — https://huyngovn.atlassian.net/browse/PMS-55  
**Frozen at:** 2026-11-20 · branch `feature/PMS-55-award-supplier`

## Scope

- Buyer drafts **allocations** per sourcing event line → supplier quotation line (`awardedAmount`).
- **Split award:** multiple suppliers per event line; Σ `awardedAmount` per line ≤ event line `amount` (PR cap).
- **Approve** (idempotent): locks award; outbox `sourcing_award.approved` + `sourcing_award.supplier_notified` per supplier.
- **`GET …/award/po-input`**: grouped PO-ready payload after approval.

Preconditions: `quotations_opened_at` set; only **submitted** quotations.

## API

| Method | Path |
|--------|------|
| GET | `/sourcing-events/:id/award` |
| PUT | `/sourcing-events/:id/award` |
| POST | `/sourcing-events/:id/award/approve` |
| GET | `/sourcing-events/:id/award/po-input` |

**Migration:** `1731993400000-SourcingEventAward.ts`

## AC → verification

| AC | Verification |
|----|----------------|
| Allocations ≤ PR/event line | `award-allocation.spec.ts` + e2e reject over-allocate |
| Approval / locking | e2e approve idempotent; PUT rejected when approved |
| Valid PO input | e2e `po-input` structure after approve |