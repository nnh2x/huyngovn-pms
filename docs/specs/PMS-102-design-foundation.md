# PMS-102 — Design foundation (layout, tokens, Figma)

**Bắt buộc đọc cùng:** `PMS-102-fe-ant-design-redesign.md` (master prompt kỹ thuật).  
**Ticket:** [PMS-102](https://huyngovn.atlassian.net/browse/PMS-102)

## 1. Quyết định thị giác (PO — đã chốt cho implementation)

| Câu hỏi | Quyết định |
|---------|------------|
| Nguồn màu / brand? | **`frontend/src/styles/tokens.css`** (Procura navy + warm neutrals) |
| Figma? | **Figma-first cho shell & spacing** — frame [`18:424`](https://www.figma.com/design/WSo5AAyaBBgDAkOQYkkxtM/PMS-%E2%80%94-Enterprise-Procurement-UX-UI-%C2%B7-Buyer---Supplier-Portal?node-id=18-424) · chi tiết `docs/design/FIGMA.md` |
| Thư viện UI? | **Ant Design 5.x** — implement pattern enterprise, **không** copy Ant Pro template nguyên khối |
| Tham chiếu UX? | Density cao vừa phải (Atlassian/Stripe), không admin template rỗng |

**Nguyên tắc:** Ant Design là **lớp component**; màu/layout/spacing lấy từ tokens + Figma 18:424. Không hardcode màu mới ngoài bảng map §3.

---

## 2. Bố cục ứng dụng (target shell)

```
┌──────────────────────────────────────────────────────────────┐
│ Sider 238px (collapsible → 64px) │ Header utility bar 52px │
│  - Brand procura                   │  portal · health · 🔔   │
│  - Menu groups                     ├──────────────────────────┤
│  - User / sign out                 │ Breadcrumb (optional)    │
│                                    │ PageHeader + actions      │
│                                    │ ┌─ FilterBar (lists)     │
│                                    │ │  Table / Form / Tabs   │
│                                    │ └─────────────────────── │
└──────────────────────────────────────────────────────────────┘
```

| Vùng | Token / số đo | Ant Design |
|------|----------------|------------|
| Sidebar expanded | `--sidebar-width: 14.875rem` (~238px) | `Layout.Sider` `width={238}` `collapsedWidth={64}` |
| Sidebar collapsed | 64px | icons only + `Tooltip` label |
| Top utility | `--topbar-height: 3.25rem` (52px) | nằm trong `Layout.Header` hoặc row trên content |
| Content canvas | `--color-workspace-bg: #f6f8fb` | `Layout.Content` style background |
| Content max width | `--content-max: 72rem` | wrapper `maxWidth: 1152` centered **hoặc** full-bleed table |
| Page padding | **24px** (6×4px grid) | `padding: 24` trên PageContainer |
| Gap sections | **16px** giữa header / filter / table | `marginBottom: 16` |

**Master data hub** (`/buyer/master/*`): giữ **2 cột** — sub-nav trái (tabs/Menu inline) + panel phải; migrate sang `Layout` + `Menu` dọc trong content, không đổi route.

---

## 3. Map CSS tokens → Ant Design `ThemeConfig`

File implement: `frontend/src/theme/antd-theme.ts` (Phase 2).

| `tokens.css` | Ant Design 5 token | Giá trị |
|--------------|-------------------|---------|
| `--color-primary` | `colorPrimary` | `#1d4f6f` |
| `--color-primary-hover` | `colorPrimaryHover` | `#163d57` |
| `--color-danger` | `colorError` | `#a61b2e` |
| `--color-warning` | `colorWarning` | `#9a6700` |
| `--color-success` | `colorSuccess` | `#1f6b4d` |
| `--color-ink` | `colorText` | `#0f1c2e` |
| `--color-ink-muted` | `colorTextSecondary` | `#3d4f63` |
| `--color-ink-subtle` | `colorTextTertiary` | `#6b7c91` |
| `--color-workspace-bg` | `colorBgLayout` | `#f6f8fb` |
| `--color-surface-raised` | `colorBgContainer` | `#ffffff` |
| `--color-border` | `colorBorder` | `#d8d0c4` |
| `--radius-md` | `borderRadius` | `10` |
| `--radius-sm` | `borderRadiusSM` | `6` |
| `--radius-lg` | `borderRadiusLG` | `16` |
| `--font-ui` | `fontFamily` | `'IBM Plex Sans', system-ui, sans-serif` |
| `--sidebar-bg` | `Sider` custom via `token.colorBgElevated` hoặc `algorithm` + `components.Menu` | `#111e34` |
| `--color-chip-brand-text` | `colorInfo` (link accent) | `#285ee8` |

**Table component token (gợi ý):**

- `headerBg`: `#f9f6f1` (`--table-header-bg`)
- `cellPaddingBlock`: 10 (middle density)
- `cellPaddingInline`: 12

**Form:** `labelCol` span 24 stack trên mobile; desktop `horizontal` label 6 / wrapper 18 cho form dài.

---

## 4. Bố cục theo loại màn (template)

### A — `ListWorkspace` (PR, PO, GRN list, sourcing list, …)

1. `PageHeader`: kicker (breadcrumb text), title, mô tả 1 dòng, **actions** phải (Primary: Create / Export).
2. `FilterBar`: một hàng — `Input.Search` + `Select` status + optional date; nút **Reset** ghost.
3. `Table`: server pagination (giữ `page`/`limit` API); `loading` | `empty` (`Empty`); lỗi → `Alert` trên table.
4. Row actions: tối đa **1 primary link** + `Dropdown` “More” cho cancel/amend/…

### B — `DetailWorkspace` (PR/PO/GRN/invoice detail)

1. `PageHeader` + status `Tag` cạnh title.
2. `Tabs` hoặc `Anchor` cho sections (Lines, History, Attachments, Budget).
3. Read-only: `Descriptions` bordered `column={2}` desktop.
4. Actions nguy hiểm: `Popconfirm` + `danger` button; sticky footer bar trên mobile.

### C — `FormWorkspace` (create PR, create RFQ, GRN compose, quotation editor)

1. Full page (không modal) nếu > 6 fields hoặc có line items.
2. `Steps` khi wizard (PR create nhiều bước).
3. `Form` `layout="vertical"` cho mobile-first; `onFinishFailed` scroll to field.
4. Footer: **Save draft** (secondary) + **Submit** (primary) — giữ handler hiện tại.

### D — `DashboardWorkspace`

1. Hàng `Statistic` / `Card` KPI (4 cột desktop, 2 tablet, 1 mobile).
2. Không chart trang trí nếu không có data API — ưu tiên số liệu từ `procurement-dashboard`.
3. Secondary panel: lists “needs attention” (approvals, open PO).

### E — `MasterDataWorkspace`

1. Sub-menu trái 200px — mirror routes `/buyer/master/*`.
2. Panel phải dùng template A hoặc C tùy panel.
3. Tables master data: `size="small"` nếu > 8 cột.

---

## 5. Ma trận component (migrate dần)

| Hiện tại | Ant Design 5 | Ghi chú |
|----------|--------------|---------|
| `AppShell` + `shell.css` | `Layout` + `Sider` + `Menu` | Phase 3 |
| `WorkspaceUtilityBar` | `Layout.Header` + `Space` | giữ notification panel |
| `PageHeader` | `Flex` + `Typography.Title` level 4 **hoặc** wrapper giữ API props, render Ant bên trong | giữ props `kicker/title/description/actions` |
| `StatCard` | `Card` + `Statistic` | dashboard |
| `Badge` (ui) | `Tag` / `Badge` | map status PR/PO |
| `ui-table` classes | `Table` | giữ column defs, đổi markup |
| `ui-btn` | `Button` `type` primary/default/dashed | |
| `ui-chip` | `Tag` hoặc `Button` size small | filter chips |
| `ui-alert` | `Alert` | |
| `ui-data-panel` | `Card` `variant="borderless"` hoặc không Card nếu thừa lồng | giảm nested cards |
| `TabStrip` | `Tabs` | |
| Nav emoji icons | `@ant-design/icons` | map trong Phase 3 (bảng §7) |

**Không xóa** `ui.css` một lần — shadow DOM từng page sang Ant, cuối cùng deprecate.

---

## 6. Bảng route → file → layout (buyer)

| Route | File | Template | Priority |
|-------|------|----------|----------|
| `/buyer/dashboard` | `BuyerDashboardPage.tsx` | D | H |
| `/buyer/purchase-requisitions` | `BuyerPurchaseRequisitionsPage.tsx` | A | H |
| `/buyer/purchase-requisitions/new` | `BuyerCreatePurchaseRequisitionPage.tsx` | C | H |
| `/buyer/purchase-requisitions/:id` | `BuyerPurchaseRequisitionDetailPage.tsx` | B | H |
| `/buyer/approvals` | `BuyerApprovalsPage.tsx` | A + inbox | H |
| `/buyer/sourcing` | `BuyerSourcingPage.tsx` | A | M |
| `/buyer/sourcing/:id` | `BuyerSourcingEventDetailPage.tsx` | B | M |
| `/buyer/purchase-orders` | `BuyerPurchaseOrdersPage.tsx` | A | H |
| `/buyer/purchase-orders/:id` | `BuyerPurchaseOrderDetailPage.tsx` | B | H |
| `/buyer/goods-receipts` | `BuyerGoodsReceiptsPage.tsx` | A | M |
| `/buyer/goods-receipts/new` | `BuyerCreateGrnPage.tsx` | C | M |
| `/buyer/invoice-matching` | `BuyerInvoiceMatchingPage.tsx` | A | M |
| `/buyer/budget` | `BuyerBudgetPage.tsx` | A + D | M |
| `/buyer/reports` | `BuyerReportsPage.tsx` | D + table | M |
| `/buyer/master/*` | `MasterDataPanels` + layouts | E | L (sau core) |

## 6b. Supplier

| Route | File | Template | Priority |
|-------|------|----------|----------|
| `/supplier/dashboard` | `SupplierDashboardPage.tsx` | D | M |
| `/supplier/invitations` | `SupplierInvitationsPage.tsx` | A | M |
| `/supplier/quotations` | `SupplierQuotationsPage.tsx` | A | M |
| `/supplier/quotations/:id` | `SupplierQuotationEditorPage.tsx` | C | M |
| `/supplier/purchase-orders` | `SupplierPurchaseOrdersPage.tsx` | A | H |
| `/supplier/purchase-orders/:id` | `SupplierPurchaseOrderDetailPage.tsx` | B | H |

---

## 7. Icon map (nav → Ant Design Icons)

| Label | Icon đề xuất |
|-------|----------------|
| Overview | `DashboardOutlined` |
| Purchase requisitions | `FileTextOutlined` |
| Approvals | `AuditOutlined` |
| RFQ / RFP | `SearchOutlined` |
| Quotations | `SwapOutlined` |
| Evaluation & award | `TrophyOutlined` |
| Purchase orders | `ShoppingOutlined` |
| Goods receipts | `InboxOutlined` |
| Invoice matching | `ReconciliationOutlined` |
| Master data | `DatabaseOutlined` |
| Budget | `FundOutlined` |
| Reports & audit | `BarChartOutlined` |
| Sourcing invitations (supplier) | `MailOutlined` |

---

## 8. Trạng thái UX (bắt buộc mỗi màn)

| State | Pattern Ant |
|-------|-------------|
| Loading list | `Table` `loading` hoặc `Skeleton` 3 rows |
| Empty list | `Empty` + CTA “Create …” nếu có quyền |
| Error fetch | `Result status="error"` + nút Retry |
| Success action | `message.success` |
| Destructive | `Modal.confirm` / `Popconfirm` |
| Pagination | `Table` `pagination={{ showSizeChanger: true }}` chỉ khi API hỗ trợ `limit` |

---

## 9. A11y & responsive

- Breakpoint: `<768px` — Sider `collapsed` mặc định; Menu drawer overlay.
- Focus: dùng token focus Ant; không gỡ `focus-ring` CSS cho đến khi migrate xong.
- Table mobile: `scroll={{ x: 'max-content' }}`.
- Ngôn ngữ UI: tiếng Anh trên shell (hiện tại); copy tiếng Việt chỉ format số/tiền (`vi-VN`) — không đổi i18n framework Phase 1–3.

---

## 10. Phase 4 thứ tự migrate (đề xuất PO)

1. Login (Ant Form đơn giản) — optional early  
2. Shell + dashboard  
3. PR list + detail  
4. PO list + detail  
5. Approvals  
6. Sourcing + quotations  
7. GRN + invoice  
8. Budget + reports  
9. Master data hub  
10. Supplier portal (mirror buyer patterns)

Phase 1 audit **phải** xác nhận hoặc điều chỉnh bảng priority này; ghi lệch vào `PMS-102-phase-1-audit.md`.