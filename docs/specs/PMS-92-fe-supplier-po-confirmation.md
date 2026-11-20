# PMS-92 — FE-17 Supplier PO confirmation (spec snapshot)

**Issue:** [PMS-92](https://huyngovn.atlassian.net/browse/PMS-92)  
**Frozen at:** 2026-11-20 (`feature/PMS-92-fe-supplier-po-confirmation`)  
**Figma:** frame `15:1153` Purchase order management (supplier ACK flow)

## Scope

- Supplier PO detail: submit `acknowledge`, `reject`, `request_date_change` via `POST /purchase-orders/:id/supplier-confirmation`.
- Show confirmation event timeline from `GET /purchase-orders/:id/confirmation-events`.
- Enabled only when PO `status=issued` and `supplierConfirmationStatus=pending`.

## Out of scope

- Buyer respond to `change_requested`; PO amend/cancel UI.

## AC → verification

| # | Criterion | Verification |
|---|-----------|--------------|
| 1 | Acknowledge updates status | UI reload + badge |
| 2 | Reject / date change | API payload + errors surfaced |
| 3 | Event timeline | GET confirmation-events |
| 4 | Build | `npm run build -w frontend` |