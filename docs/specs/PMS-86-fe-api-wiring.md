# PMS-86 — FE-11 Replace mocks with APIs (closure checklist)

**Issue:** [PMS-86](https://huyngovn.atlassian.net/browse/PMS-86)  
**Updated:** 2026-11-20

| Area | API wired | Mock fallback (`VITE_USE_MOCKS`) |
|------|-----------|----------------------------------|
| Auth / login | Yes | — |
| Buyer dashboard KPIs | Partial (procurement-dashboard) | Yes |
| PR list/detail | Yes | Yes |
| Approval inbox | Yes | No |
| Sourcing list | Yes | Yes |
| Supplier invitations / quotations | Yes | Yes |
| Buyer/supplier PO list/detail | Yes | Yes (buyer list) |
| Supplier PO confirmation | Yes (PMS-92) | No |
| Buyer PO date-change respond | Yes (PMS-93) | No |
| Goods receipts workspace | Yes (PMS-94) | No |
| Invoice matching workspace | Yes (PMS-95) | No |
| Placeholders | evaluation, budget, reports, suppliers, supplier-quotations compare | — |

**Remaining for future tickets:** evaluation/award UI, GRN create/post forms, supplier dashboard real KPIs, quotation editor, payment requests UI.