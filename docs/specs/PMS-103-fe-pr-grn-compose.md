# PMS-103 — PR create & GRN compose entry points

| Flow | Route | APIs |
|------|-------|------|
| Create PR | `/buyer/purchase-requisitions/new` | `GET fiscal/years`, `GET budget-accounts`, `POST purchase-requisitions`, optional `POST …/submit` |
| Create GRN | `/buyer/goods-receipts/new` | `GET purchase-orders`, `GET delivery-locations`, `POST …/goods-receipts` |

**AC:** Buyer can draft a PR from open fiscal period + budget account; buyer can start GRN from issued PO list.