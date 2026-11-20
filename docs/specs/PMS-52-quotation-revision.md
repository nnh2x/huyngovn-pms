# PMS-52 — Quotation revision & clarification (spec snapshot)

**Issue:** PMS-52 — https://huyngovn.atlassian.net/browse/PMS-52  
**Frozen at:** 2026-11-20 · branch `feature/PMS-52-quotation-revision`

## Scope

- Buyer/supplier **clarification** thread per supplier quotation.
- **Immutable version snapshots** on each submit; list version history.
- Supplier **update draft**; **revise** from submitted (before event deadline).
- Submitted quotations are not editable in place.

## AC → verification

| AC | Verification |
|----|----------------|
| Versions immutable after submission | snapshot on submit; PATCH rejected when `submitted` |
| Revisions auditable | `GET .../versions` + audit on revise/submit |
| Valid deadline policy | revise/submit use `responseDeadline` |
| Buyer clarification | buyer POST/GET clarifications; supplier 403 on wrong tenant |

## API

| Method | Path | Actor |
|--------|------|-------|
| PATCH | `/supplier-quotations/:id` | supplier (draft) |
| POST | `/supplier-quotations/:id/revise` | supplier (submitted) |
| GET | `/supplier-quotations/:id/versions` | buyer, supplier |
| GET/POST | `/supplier-quotations/:id/clarifications` | buyer, supplier |
| GET | `/supplier-quotations/:id` | buyer (read) |

**Migration:** `1731993100000-QuotationRevisionClarification.ts`