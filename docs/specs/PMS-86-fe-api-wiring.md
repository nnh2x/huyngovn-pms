# PMS-86 — FE-11 Replace mocks with APIs (closure)

**Issue:** [PMS-86](https://huyngovn.atlassian.net/browse/PMS-86)  
**Status:** Complete after PMS-96 (mock flag optional for demos only)

| Area | API wired | Mock (`VITE_USE_MOCKS`) |
|------|-----------|---------------------------|
| Auth, PR, approvals, sourcing list | Yes | Partial PR/sourcing/dashboard |
| Sourcing detail / eval / compare / award | Yes (PMS-96) | No on detail |
| Supplier portal invitations, quotes, PO, ACK | Yes | Partial list |
| PO buyer/supplier, confirmations | Yes | Partial PO list |
| GRN workspace + create/post | Yes | No |
| Invoice matching | Yes | No |
| Budget ledger, suppliers, reports | Yes (PMS-96) | No |
| Supplier dashboard counts | Yes (PMS-96) | Mock KPIs when flag on |

**PMS-97–101:** RFQ create, quotation editor, award, payments, audit export (done).

**PMS-102:** Invite suppliers, open quotations, PO from award on event detail.

**PMS-103:** PR create wizard + GRN compose from issued PO list.

**PMS-104:** Item catalog + PR item picker (PMS-27).

**PMS-105:** Master data hub `/buyer/master/*` — UOM, locations, cost centers, org, fiscal/budget, company, procurement, suppliers.

**Still optional:** Employees UI, approval workflow defs UI, fiscal year create, item edit/inactivate, UOM conversions UI.