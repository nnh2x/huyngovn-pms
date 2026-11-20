# PMS-51 — Supplier quotation submission (spec snapshot)

**Frozen at:** 2026-11-20 · branch `feature/PMS-51-supplier-quotations`

## Scope

- Supplier draft/submit/withdraw quotation tied to **accepted** sourcing invitation.
- Header: currency, validity date, lead time; lines: unit price, qty, tax, line total.
- Submit blocked after event `responseDeadline`; idempotent submit.
- Attachments via `stored_documents` (optional link API).

## AC → verification

| AC | Verification |
|----|----------------|
| Supplier scoped to invite | auth + invitation check + e2e |
| Quotation total accurate | `quote-line-total.spec.ts` + e2e |
| Late submission | submit after deadline → 400 |