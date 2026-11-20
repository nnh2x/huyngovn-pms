# PMS-61 — Goods Receipt / GRN (spec snapshot)

**Issue:** PMS-61 — https://huyngovn.atlassian.net/browse/PMS-61  
**Frozen at:** 2026-11-20 (branch `feature/PMS-58-59-po-lifecycle`)  
**Author:** Cursor agent

## Scope (in / out)

**In scope:**

- GRN against issued PO; optional link to delivery shipment.
- Accepted / rejected quantities per PO line; warehouse (`delivery_location_id`).
- Post GRN (immutable); tolerance from `procurement_configs.settings.receivingTolerancePercent` (default 0).

**Out of scope:**

- Inspection attachment upload (stored document link) — defer.

## API & data

| Method | Path | Notes |
|--------|------|-------|
| POST | `/purchase-orders/:id/goods-receipts` | Buyer draft |
| POST | `/goods-receipts/:id/post` | Buyer post |
| GET | `/purchase-orders/:id/goods-receipts` | List |
| GET | `/goods-receipts/:id` | Detail |

**Migration:** `1731993800000-PoDeliveryAndGrn.ts`

## Acceptance criteria → verification

| # | Criterion | Verification |
|---|-----------|--------------|
| 1 | Cannot over-receive beyond tolerance | e2e 400 |
| 2 | Posted GRN auditable | audit + e2e |
| 3 | Idempotent post | e2e |