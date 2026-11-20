# PMS-91 — FE-16 PO & fulfillment (spec snapshot)

**Issue:** [PMS-91](https://huyngovn.atlassian.net/browse/PMS-91)  
**Frozen at:** 2026-11-20 (`feature/PMS-91-fe-po-fulfillment`)  
**Figma:** frame `15:1153` Purchase order management (file `WSo5AAyaBBgDAkOQYkkxtM`)

## Scope

- Buyer `/buyer/purchase-orders` + `/:id` — list, detail, lines, change-history timeline, shipments, GRNs.
- Supplier `/supplier/purchase-orders` + `/:id` — issued PO list (`/purchase-orders/mine`), detail read-only.
- BE: `GET /purchase-orders`, `GET /purchase-orders/mine`.

## Out of scope

- PO issue/submit/ACK/amend/cancel actions from UI; GRN create forms.

## AC → verification

| # | Criterion | Verification |
|---|-----------|--------------|
| 1 | Buyer PO list | API + table |
| 2 | PO detail + change history | GET PO + change-history |
| 3 | Fulfillment panels | delivery-shipments + goods-receipts |
| 4 | Supplier issued list | GET mine |
| 5 | Build + e2e list asserts | CI |