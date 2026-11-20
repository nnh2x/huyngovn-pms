# PMS-102 — Phase 1 UI/UX audit (snapshot)

**Branch:** `feature/PMS-102-phase-2-3-antd-shell`  
**Date:** 2026-11-20

## Findings (executive)

| Area | Issue | Impact | Phase fix |
|------|-------|--------|-------------|
| Shell | Custom grid sidebar + emoji nav | Inconsistent vs enterprise density | **Done phase 2–3** Ant Layout |
| Tokens | CSS vars only, no component lib | Drift across pages | **Done** `antd-theme.ts` |
| Pages | Mixed `ui-table`, `ui-btn` | Hard to maintain | Phase 4 per route table |
| Master hub | Nested layout không Ant | IA OK, styling lệch | Phase 4E |
| A11y | Focus ring in tokens; tables chưa keyboard row actions | M | Phase 4 |
| Mobile | Sidebar always visible pre-Ant | H | Ant collapsible sider |

## Priority (confirmed from foundation §10)

1. Shell + dashboard — **in progress (shell done)**
2. PR list/detail — next Phase 4
3. PO list/detail
4. Approvals
5. Sourcing / quotations
6. GRN / invoice
7. Budget / reports
8. Master data
9. Supplier mirror

## Implementation log

| PR | Scope |
|----|--------|
| #74 | antd theme + shell + PageContainer |
| phase 4 | PR list + detail Ant Table/Form; shared PageHeader, StatusTag, FilterBar |

## Phase 4 — PR (done on branch)

- `BuyerPurchaseRequisitionsPage`: Segmented, Statistic, FilterBar, Table pagination
- `BuyerPurchaseRequisitionDetailPage`: Descriptions, Table lines, Result/Skeleton states
- `PageHeader` → Ant Typography/Flex (all pages using PageHeader benefit)