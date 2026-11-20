# PMS-102 — Enterprise React + Ant Design UI/UX redesign

**Issue:** [PMS-102](https://huyngovn.atlassian.net/browse/PMS-102)  
**Title:** FE-27 | Enterprise React + Ant Design 5 UI/UX redesign  
**Owner lane:** **Codex** (`frontend/` only)

> File này ~480 dòng: **đầu = spec vận hành (tiếng Việt)**, **cuối = MASTER PROMPT tiếng Anh**.  
> `PMS-102-sourcing-lifecycle-fe.md` là snapshot cũ — **không** phải ticket này.

---

## Tóm tắt điều hành (đọc trước)

**Mục tiêu:** Đổi UI sang **Ant Design 5** nhất quán, **giữ** toàn bộ API `frontend/src/api/*`, auth, route, nghiệp vụ.

**Nguồn thiết kế:** **Figma frame 18:424** + màu/spacing trong `frontend/src/styles/tokens.css` — không dùng theme Ant mặc định xanh.

**Deliverable theo phase:**

| Phase | Kết quả cụ thể |
|-------|----------------|
| 1 | File audit: bảng route, pain points, ưu tiên H/M/L |
| 2 | `antd` + `antd-theme.ts` map token § foundation |
| 3 | Shell: Sider 238px/64px, Header, PageContainer 24px padding |
| 4 | Từng nhóm màn theo template List/Detail/Form/Dashboard/Master |
| 5 | `npm run build -w frontend` + smoke buyer/supplier |

**Đọc bắt buộc (layout & template — không chỉ master prompt):**

1. **[`PMS-102-design-foundation.md`](./PMS-102-design-foundation.md)** — bố cục, map token Ant, ma trận component, bảng route, icon  
2. [`docs/design/FIGMA.md`](../design/FIGMA.md) — file key, MCP  
3. [`CODEX-PMS-102-ANT-DESIGN.md`](../CODEX-PMS-102-ANT-DESIGN.md) — prompt copy-paste  

---

## RTM

| Artifact | Location |
|----------|----------|
| **Design foundation (layout/tokens)** | **`docs/specs/PMS-102-design-foundation.md`** |
| Figma | `docs/design/FIGMA.md` · frame `18:424` |
| Master prompt (kỹ thuật) | § MASTER PROMPT bên dưới |
| Codex lane | `docs/CODEX-PMS-102-ANT-DESIGN.md` |
| Phase 1 output | `docs/specs/PMS-102-phase-1-audit.md` (Codex tạo) |
| Code | `frontend/src/` |
| APIs | `frontend/src/api/*` — **không đổi contract** |

## Repo context (đọc trước khi code)

| Path | Ghi chú |
|------|---------|
| `frontend/src/layout/` | AppShell, Buyer/Supplier workspace |
| `frontend/src/components/ui/` | ui.css, StatCard, PageHeader (migrate sang Ant dần) |
| `frontend/src/pages/buyer/*` | PR, PO, sourcing, GRN, invoice, master data, reports |
| `frontend/src/pages/supplier/*` | Invitations, quotations, PO |
| `frontend/src/api/*` | Giữ nguyên hàm gọi API |
| `frontend/src/context/AuthContext.tsx` | Auth session — không đổi logic |

**Stack hiện tại:** React 19, Vite, react-router 7, custom CSS (`ui.css`, tokens). **Chưa có** `antd` — thêm trong Phase 2.

## Phases & PR strategy

| Phase | Branch example | Deliverable |
|-------|----------------|-------------|
| 1 Audit | `feature/PMS-102-phase-1-audit` | `docs/specs/PMS-102-phase-1-audit.md` (findings + priority) |
| 2 Tokens | `feature/PMS-102-phase-2-antd-tokens` | `antd`, `ConfigProvider`, theme file |
| 3 Shell | `feature/PMS-102-phase-3-app-shell` | Layout, Menu, Breadcrumb, PageContainer |
| 4 Pages | `feature/PMS-102-phase-4-pr-po-...` | Từng nhóm màn (1 PR / nhóm nhỏ) |
| 5 QA | trên từng PR | `npm run build -w frontend`, lint |

**Quy tắc:** Một PR FE mở tại một thời điểm. Commit: `PMS-102: ...`

## Acceptance criteria → verification

| # | Given / When / Then | Verify |
|---|---------------------|--------|
| 1 | Buyer/supplier login → shell Ant Layout + Menu + token nhất quán | Manual + screenshot |
| 2 | PR/PO list → Table pagination/filter giống API cũ | Network tab + types |
| 3 | Form submit lỗi → Ant Form message, không mất input | Manual |
| 4 | Mỗi PR → `npm run build -w frontend` pass | CI local |

---

# MASTER PROMPT — ENTERPRISE REACT + ANT DESIGN UI/UX REDESIGN

Act as a **Principal UI/UX Designer, Enterprise Product Designer, Senior React Architect, and Ant Design Expert** with 15+ years of experience building production-grade Enterprise SaaS applications.

Your mission is to **audit, redesign, refactor, and significantly improve the existing application's UI/UX** using React, TypeScript, and Ant Design 5.x.

The final result must be a modern, consistent, scalable, accessible, and production-ready enterprise application.

## 1. Analyze the Existing Application First

Before making any changes:

- Inspect the existing React project structure.
- Understand the business domain, user roles, and workflows.
- Review all existing pages, layouts, components, forms, tables, modals, and navigation.
- Identify UI/UX inconsistencies, usability problems, technical debt, and duplicated components.
- Analyze existing Ant Design usage and customization.
- Identify reusable UI patterns and shared design components.

**Critical requirements:**

- Do not blindly redesign existing functionality.
- Do not remove or modify business logic.
- Do not break existing API integrations.
- Preserve existing validation, permissions, and workflows.
- Do not introduce unnecessary dependencies.
- Prioritize improving existing components over rewriting them.

## 2. Enterprise Visual Design Direction

Create a premium, modern enterprise interface inspired by:

- Linear — clean layouts and visual hierarchy.
- Stripe Dashboard — professional data presentation.
- Vercel — minimal and polished UI.
- Notion — clarity and usability.
- Atlassian — complex enterprise workflows.
- Ant Design Pro — enterprise application patterns.

### Design principles

- Clean, minimal, professional.
- Consistent spacing and alignment.
- Strong visual hierarchy.
- High information density without clutter.
- Clear navigation and discoverability.
- Consistent component behavior.
- Accessibility and keyboard usability.
- Responsive layouts.
- Subtle interactions and transitions.

Avoid excessive shadows, unnecessary gradients, oversized cards, inconsistent border radii, decorative icons, and excessive whitespace.

The application should look like a **premium enterprise SaaS product**, not a generic admin template.

## 3. Ant Design Architecture and Design System

Use **Ant Design 5.x** as the primary component library.

Prefer official Ant Design components:

- Layout, Menu, Breadcrumb, Tabs
- Table, Form, Input, Select, DatePicker
- Modal, Drawer, Popconfirm
- Button, Dropdown, Tooltip
- Card, Descriptions, Statistic
- Tag, Badge, Alert, Result
- Skeleton, Spin, Empty
- Steps, Timeline, Segmented

### Design tokens

Centralize the design system using `ConfigProvider` and Ant Design theme tokens.

Standardize:

- Primary and semantic colors.
- Typography and font weights.
- Border radius.
- Spacing.
- Component heights.
- Background and surface colors.
- Border colors.
- Hover, focus, active, and disabled states.

Use a consistent spacing system based on 4px increments.

Prefer Ant Design theme tokens and component-level theme configuration over scattered CSS overrides.

Do not use hardcoded colors and arbitrary spacing throughout the application.

Do not mix multiple UI libraries unless absolutely necessary.

## 4. Enterprise Application Layout

Improve the global application shell.

### Sidebar

- Clear navigation hierarchy.
- Consistent icons.
- Collapsible navigation.
- Active route highlighting.
- Logical menu grouping.
- Support nested navigation.
- Proper handling of long menu labels.

### Header

- Clean, compact application header.
- Breadcrumb navigation.
- Page context and user actions.
- Consistent alignment.
- Appropriate responsive behavior.

### Main content

- Consistent page padding.
- Clear page titles and descriptions.
- Standardized action toolbar.
- Proper content width and spacing.
- Responsive content layout.
- Avoid excessive nested cards.

Create reusable layout components such as:

- AppLayout
- AppSidebar
- AppHeader
- PageHeader
- PageContainer
- PageToolbar
- FilterBar

## 5. Enterprise Data Table UX

Tables are critical in enterprise applications.

Improve all data-heavy tables using Ant Design Table.

Requirements:

- Clear column hierarchy.
- Consistent column alignment.
- Appropriate column widths.
- Numeric values right-aligned.
- Consistent date and currency formatting.
- Sorting and filtering where applicable.
- Search functionality.
- Pagination.
- Row selection.
- Bulk actions where supported.
- Horizontal scrolling for wide datasets.
- Sticky headers when appropriate.
- Clear status indicators.
- Loading, empty, and error states.
- Accessible row actions.

Use compact or middle table density depending on the workflow.

Avoid excessive action buttons in every row.

Use Dropdown menus for secondary actions.

Do not truncate important business data without providing a way to inspect the complete value.

Preserve existing server-side pagination, filtering, sorting, and query contracts.

## 6. Forms and Data Entry Experience

Improve forms using Ant Design Form.

Requirements:

- Consistent label placement.
- Logical field grouping.
- Clear required indicators.
- Helpful validation messages.
- Appropriate input widths.
- Proper spacing between fields.
- Clear primary and secondary actions.
- Loading and disabled states.
- Preserve user input when validation fails.
- Prevent accidental data loss.

Use:

- Modal for short, focused interactions.
- Drawer for contextual editing.
- Dedicated pages for complex workflows.

Do not place large, complicated forms inside small modals.

Ensure validation remains consistent with existing backend rules.

## 7. Dashboard and Information Architecture

For dashboards:

- Prioritize actionable information.
- Display KPIs with clear labels.
- Use meaningful charts and summaries.
- Group related metrics logically.
- Provide clear filtering controls.
- Maintain consistent card sizes.
- Avoid unnecessary visual decoration.

Design dashboards for business decision-making rather than visual appearance alone.

## 8. UX States and Interaction Feedback

Every interactive component must support appropriate states:

- Default
- Hover
- Focus
- Active
- Disabled
- Loading
- Empty
- Error
- Success

Use Ant Design `message`, `notification`, `Alert`, `Result`, and `Skeleton` appropriately.

Provide confirmation for destructive operations.

Ensure users understand whether an action succeeded or failed.

Avoid unnecessary confirmation dialogs for low-risk actions.

## 9. React + TypeScript Code Quality

Follow production-grade React engineering standards.

- Use functional components and hooks.
- Maintain strict TypeScript typing.
- Extract reusable components where appropriate.
- Separate business logic from presentation.
- Avoid unnecessary re-renders.
- Avoid duplicated UI implementations.
- Preserve existing state management.
- Preserve existing API service architecture.
- Keep components maintainable and testable.

Use established project conventions.

Do not introduce new state management libraries, routing libraries, or CSS frameworks without a justified requirement.

Avoid overengineering.

## 10. Responsive Design and Accessibility

Support desktop, laptop, tablet, and mobile layouts where required.

Prioritize enterprise desktop workflows while ensuring smaller screens remain usable.

Implement:

- Keyboard navigation.
- Visible focus indicators.
- Appropriate contrast.
- Semantic labels.
- Accessible form validation.
- Proper modal focus management.
- Responsive tables and navigation.

Follow WCAG 2.2 AA principles where practical.

## 11. Performance Optimization

Optimize rendering performance, especially for data-heavy enterprise screens.

- Avoid unnecessary component re-renders.
- Memoize expensive calculations when justified.
- Use virtualization for large datasets when necessary.
- Preserve efficient server-side data fetching.
- Avoid redundant API requests.
- Reduce unnecessary component nesting.
- Keep loading states responsive.

Do not sacrifice code readability for premature optimization.

## 12. Implementation Strategy

Work incrementally.

### Phase 1 — UI/UX Audit

Inspect the existing application and identify:

- Critical usability issues.
- Design inconsistencies.
- Reusable component opportunities.
- Accessibility problems.
- Responsive issues.

Prioritize findings by business impact and implementation effort.

### Phase 2 — Design System

Define shared Ant Design theme tokens, layout standards, typography, spacing, and component conventions.

### Phase 3 — Application Shell

Improve sidebar, header, navigation, page layout, and shared page components.

### Phase 4 — Page-by-Page Redesign

Refactor existing screens while preserving their business functionality.

Prioritize high-usage screens and complex workflows.

### Phase 5 — Quality Assurance

Validate:

- Visual consistency.
- Functional correctness.
- Responsive behavior.
- Accessibility.
- TypeScript correctness.
- Existing tests.
- Loading and error states.
- Business workflow integrity.

## 13. Strict Constraints

**MUST:**

- Use React + TypeScript + Ant Design 5.x.
- Reuse existing architecture where practical.
- Preserve all existing business logic.
- Preserve API contracts.
- Preserve role-based permissions.
- Preserve existing functionality.
- Use reusable components.
- Follow enterprise design standards.
- Deliver production-quality code.

**MUST NOT:**

- Replace Ant Design with another UI library.
- Redesign business workflows without approval.
- Remove existing functionality.
- Invent API endpoints.
- Introduce unnecessary dependencies.
- Use excessive custom CSS.
- Create inconsistent component styles.
- Rewrite the entire application unnecessarily.
- Change backend behavior as part of visual refactoring.

## 14. Expected Deliverables

Provide:

1. UI/UX audit findings.
2. Prioritized improvement plan.
3. Proposed design system and theme tokens.
4. Refactored React components.
5. Improved application layouts.
6. Updated pages and interactions.
7. Summary of modified files.
8. Validation and regression test results.
9. Remaining issues and recommendations.

## 15. Execution Instructions

Start by analyzing the existing codebase.

Do not immediately rewrite the application.

First understand the current architecture, workflows, components, and design patterns.

Then implement improvements incrementally, starting with shared design foundations and high-impact usability issues.

For each major change:

- Explain the existing problem.
- Explain the proposed improvement.
- Implement the change.
- Verify that existing functionality still works.

**Final objective:** Transform the existing application into a polished, cohesive, high-performance Enterprise SaaS platform using React and Ant Design, while preserving business correctness and long-term maintainability.

## Additional Execution Directive

You are authorized to implement UI/UX improvements directly in the existing React codebase.

Do not stop after providing an audit or recommendations.

After completing the initial analysis, proceed with implementation in small, verifiable steps.

Prioritize the following enterprise workflows:

1. Procurement and purchase order management.
2. Approval workflows and status tracking.
3. Inventory and warehouse management.
4. Data tables, filtering, and bulk operations.
5. Forms, validation, and data entry.
6. Dashboards and operational reporting.

Use Ant Design components and centralized theme tokens consistently across all modules.

Maintain consistent page layouts, action placement, table density, form structure, and interaction patterns.

Do not change business logic, API contracts, permissions, or database schemas.

Run available linting, TypeScript checks, and relevant tests after each major refactoring step.

When finished, report which files were modified, what UX problems were solved, which checks passed, and what still needs attention.

The goal is not simply to make the application visually attractive. The goal is to make it **more efficient, intuitive, consistent, and reliable for daily enterprise operations**.

## PMS screen inventory (Codex — audit seed)

Dùng làm checklist Phase 1; đánh dấu priority H/M/L khi audit.

**Buyer:** dashboard, purchase-requisitions (list/create/detail), approvals, sourcing (hub/event/create RFQ), supplier-quotations, evaluation, purchase-orders (list/detail/cancel/amend), goods-receipts (list/create/detail), invoice-matching, supplier invoice detail, budget, reports/audit, master data (items, UOM, locations, org, employees, fiscal, suppliers, workflows, company, procurement config).

**Supplier:** dashboard, invitations, quotations (list/editor), purchase-orders (list/detail/confirm).

**Shared:** login, app shell, notification inbox bell, nav-config.