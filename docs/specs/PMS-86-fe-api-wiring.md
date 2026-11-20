# PMS-86 — FE-11 Replace mocks with APIs (closure)

**Issue:** [PMS-86](https://huyngovn.atlassian.net/browse/PMS-86)  
**Status:** List pages API-only after PMS-45 FE (Nov 2026). `VITE_USE_MOCKS` no longer swaps list/dashboard data.

| Area | API wired |
|------|-----------|
| Auth, PR (filters/export), approvals, sourcing list | Yes |
| Sourcing detail / eval / compare / award | Yes (PMS-96) |
| Supplier portal invitations, quotes, PO, ACK | Yes |
| PO buyer/supplier, confirmations | Yes |
| GRN workspace + create/post | Yes |
| Invoice matching | Yes |
| Budget ledger, suppliers, reports | Yes |
| Supplier dashboard counts | Yes |

**PMS-97–101:** RFQ create, quotation editor, award, payments, audit export (done).

**PMS-102:** Invite suppliers, open quotations, PO from award on event detail.

**PMS-103:** PR create wizard + GRN compose from issued PO list.

**PMS-104:** Item catalog + PR item picker (PMS-27).

**PMS-105:** Master data hub `/buyer/master/*` — UOM, locations, cost centers, org, fiscal/budget, company, procurement, suppliers.

**Still optional:** Employees UI, approval workflow defs UI, fiscal year create, item edit/inactivate, UOM conversions UI.