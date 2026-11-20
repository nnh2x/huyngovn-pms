# PMS-59 — Supplier PO confirmation (spec snapshot)

**Frozen at:** 2026-11-20 · branch `feature/PMS-58-59-po-lifecycle`

## Scope

- Supplier on **issued** PO only: acknowledge / reject / request date change (idempotent).
- Timeline `GET …/confirmation-events`; buyer `POST …/confirmation/respond` for date-change counter.
- Supplier `GET /purchase-orders/:id` when `supplierTenantId` matches.

**Migration:** fields on `purchase_orders` + `purchase_order_confirmation_events`

## AC → verification

| AC | e2e |
|----|-----|
| Only invited supplier | buyer 403 on supplier endpoints; supplier 403 on other's PO |
| State + notifications | outbox on acknowledge; status `acknowledged` |