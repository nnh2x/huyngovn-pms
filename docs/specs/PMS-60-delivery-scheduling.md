# PMS-60 — Delivery Scheduling & Tracking (spec snapshot)

**Issue:** PMS-60 — https://huyngovn.atlassian.net/browse/PMS-60  
**Frozen at:** 2026-11-20 (branch `feature/PMS-58-59-po-lifecycle`)  
**Author:** Cursor agent

## Scope (in / out)

**In scope:**

- Delivery shipments linked to issued POs (supplier plans + buyer read).
- Shipment lines with quantities per PO line; cumulative ship qty ≤ ordered qty.
- Carrier, waybill, tracking status fields; idempotent create.

**Out of scope:**

- Live carrier API integration; GPS maps.

## API & data

| Method | Path | Notes |
|--------|------|-------|
| POST | `/purchase-orders/:id/delivery-shipments` | Supplier or buyer |
| GET | `/purchase-orders/:id/delivery-shipments` | Buyer / supplier |
| PATCH | `/delivery-shipments/:id/tracking` | Update tracking |

**Migration:** `1731993800000-PoDeliveryAndGrn.ts`

## Acceptance criteria → verification

| # | Criterion | Verification |
|---|-----------|--------------|
| 1 | Partial shipments attributed; no over-ship | Service validation + e2e |
| 2 | Idempotent create | e2e duplicate POST |
| 3 | Tenant isolation | Forbidden cross-tenant |