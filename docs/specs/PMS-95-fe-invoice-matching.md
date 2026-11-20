# PMS-95 — FE-20 Invoice matching (spec snapshot)

**Issue:** [PMS-95](https://huyngovn.atlassian.net/browse/PMS-95)  
**Branch:** `feature/PMS-95-fe-invoice-matching`

## Scope

- `GET /supplier-invoices` paginated (buyer).
- Buyer `/buyer/invoice-matching` list + `/:id` detail.
- View match runs; run 3-way match when `status=submitted`.

## Out of scope

- Payment requests UI; supplier invoice create/submit.

## AC → verification

| # | Criterion | Verification |
|---|-----------|--------------|
| 1 | Invoice list | GET + table |
| 2 | Run match | POST match-runs |
| 3 | Match history | GET match-runs |
| 4 | e2e | supplier-invoices-list |