# PMS-58 — PO approval & issuance (spec snapshot)

**Frozen at:** 2026-11-20 · branch `feature/PMS-58-59-po-lifecycle`

## Scope

- `draft` + budget committed → `submit` → `pending_approval` (workflow `purchase_order`).
- On approval → `approved`; `POST …/issue` → immutable issued snapshot (version 1) + `issued`, outbox to supplier.
- `GET …/issued-snapshot` — JSON snapshot (PDF source; generation TBD).

**Migration:** `1731993700000-PurchaseOrderApprovalIssue.ts`

## AC → verification

| AC | e2e |
|----|-----|
| Only approved PO can issue | issue 400 before approve |
| Immutable issued version | snapshot lines = PO lines |
| Events recorded | outbox + audit |