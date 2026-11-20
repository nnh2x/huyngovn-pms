# PMS-93 — FE-18 Buyer PO confirmation respond (spec snapshot)

**Issue:** [PMS-93](https://huyngovn.atlassian.net/browse/PMS-93)  
**Frozen at:** 2026-11-20 (`feature/PMS-93-fe-buyer-po-confirmation-respond`)

## Scope

- Buyer PO detail: when `supplierConfirmationStatus=change_requested`, submit buyer response via `POST /purchase-orders/:id/confirmation/respond` (message required).
- Show confirmation-events timeline on buyer PO detail.

## Out of scope

- Supplier ACK UI (PMS-92); PO lifecycle actions.

## AC → verification

| # | Criterion | Verification |
|---|-----------|--------------|
| 1 | Respond form only when change_requested | UI state |
| 2 | Message required | Client + API |
| 3 | Timeline | GET confirmation-events |
| 4 | Build | `npm run build -w frontend` |