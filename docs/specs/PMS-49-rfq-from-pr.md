# PMS-49 — Create RFQ/RFP from approved PR (spec snapshot)

**Frozen at:** 2026-11-20 · branch `feature/PMS-49-sourcing-from-pr`

## Scope

- Draft **sourcing event** (`rfq` | `rfp`) from **approved** PR lines (multi-PR).
- Fields: title, response deadline, sourcing criteria; RFP requires evaluation criteria.
- Line allocation validated against remaining PR line amount (prior sourcing events).
- Attachments via `stored_documents`; idempotent create.

## Out of scope

- Supplier invitations (PMS-50), quotations (PMS-51).

## AC → verification

| AC | Verification |
|----|----------------|
| No unauthorized / non-approved source | service validation + e2e |
| Line allocation validated | `line-allocation.spec.ts` + e2e over-allocation 400 |
| RFQ vs RFP fields | DTO + e2e RFQ create; RFP requires evaluationCriteria |