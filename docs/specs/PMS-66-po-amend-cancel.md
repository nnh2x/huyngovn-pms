# PMS-66 — PO Amendment Request (spec snapshot)

**Issue:** PMS-66 — https://huyngovn.atlassian.net/browse/PMS-66  
**Related:** PMS-67 PO Cancellation (same PR, minimal whole-PO cancel)  
**Frozen at:** 2026-11-20 (branch `feature/PMS-66-po-amend-cancel`)

## Traceability

| Artifact | Link / ID | Read? |
|----------|-----------|-------|
| Jira | PMS-66, PMS-67 | ☑ |
| Parent | PMS-14 | ☐ |

## Scope (in / out)

**In scope:**

- Versioned PO amendment request (draft → approval → supplier accept → apply).
- New issued snapshot version on apply; baseline line values retained on amendment record.
- Whole-PO cancel with reason when no posted GRN, submitted invoice, or posted payment.

**Out of scope:**

- Partial PO cancellation lines (PMS-67 extended), budget release automation, PDF regeneration.

## Business rules

1. Only **issued**, non-cancelled POs; supplier must have **acknowledged** the PO before amend.
2. Proposed quantity cannot fall below **posted GRN** quantity per line.
3. One in-flight amendment per PO (`draft` … `pending_supplier`).
4. Apply creates **issued version N+1** and updates PO lines / total atomically.
5. Cancel blocked if any posted GRN, non-draft supplier invoice, or posted payment on PO invoices.

## API

| Method | Path | Notes |
|--------|------|-------|
| POST | `/purchase-orders/:id/amendments` | Create draft |
| GET | `/purchase-orders/:id/amendments` | List |
| GET | `/purchase-orders/amendments/:amendmentId` | Detail + lines |
| POST | `/purchase-orders/amendments/:id/submit` | Approval (`purchase_order` workflow) |
| POST | `/purchase-orders/amendments/:id/supplier-response` | Supplier accept/reject |
| POST | `/purchase-orders/amendments/:id/apply` | Buyer apply after supplier accept |
| POST | `/purchase-orders/:id/cancel` | Whole PO cancel (PMS-67) |

**Migration:** `1731994300000-PoAmendmentRequest.ts`

## Acceptance criteria → verification

| # | Criterion | Verification |
|---|-----------|--------------|
| 1 | Amendment retains baseline; apply bumps issued version | e2e after supplier ack |
| 2 | Cannot amend below GRN qty | e2e 400 after GRN (optional) / unit path |
| 3 | Cancel blocked after GRN/invoice/payment | e2e on second PO or negative path |
| 4 | Idempotent submit/apply/cancel | e2e duplicate keys |