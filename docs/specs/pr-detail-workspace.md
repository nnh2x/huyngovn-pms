# PR Detail Workspace — spec snapshot

Source task: `backend/tasks/pr_update.md` (branch `feature/pr-detail-workspace`).
No Jira issue key was supplied with the task; this snapshot records the
implemented scope against that file. Confluence/Jira traceability: N/A.

## Implemented surface

Page: `frontend/src/pages/buyer/BuyerPurchaseRequisitionDetailPage.tsx`
(workspace shell: breadcrumb via `DetailWorkspace`, document header with
Approval / Lifecycle / Procurement dimensions, summary cards, sticky tab
bar, lazy tab panels). Panels live in
`frontend/src/components/purchase-requisitions/pr-detail/`.

Backend: `GET /purchase-requisitions/:id/workspace|budget|related-documents|lines/:lineId`
in `purchase-requisitions.{controller,service}.ts`; pure derivations in
`pr-workspace.ts` (unit-tested in `pr-workspace.spec.ts`).

## AC → verification

| Task section | Implementation | Verification |
|---|---|---|
| §3 Workspace layout + 6 tabs, lazy load | `DetailWorkspace` + sticky `.pr-workspace__tabs`; panels `React.lazy`, mounted only when active; budget/related/activity/line-detail fetch on demand | `npm run build` (code-split chunks), `impeccable detect` clean |
| §4 Header + actions | Backend `availableActions` (status/rules driven); disabled + localized tooltip reasons; no invalid actions rendered | `pr-workspace.spec.ts` action cases |
| §5 Three status dimensions | Approval = stored `approvalStatus`; Lifecycle/Procurement derived backend-side in `pr-workspace.ts`; approval never rewritten to Cancelled on partial cancel | unit tests for lifecycle/procurement derivation |
| §6 Financial summary | Cards: original / cancelled / active, reserved / committed / released (ledger-derived), procurement progress; original preserved for audit | backend build; summary math in `getWorkspace` |
| §7 Overview tab | Facts with empty fields omitted, procurement progress, quantity summary, collapsible exchange-rate snapshot | build |
| §8 Item management | `EnterpriseTable` grouped columns (Item / Quantity Tracking / Financial / Status & Actions); cancelled qty own column; cancelled lines retained; `formatQuantity` trims `10.0000` → `10` | build |
| §9 Item drawer | `PrItemDetailDrawer` fetches `GET /:id/lines/:lineId` only on open (delivery split, requirements, reservations, RFQs/POs, cancellation records) | build |
| §10 Quantity integrity | Allocated = live sourcing (draft/sent incl. awarded); ordered ⊆ allocated (no double count); available = active − max(allocated, ordered); RFQ create already validates cancelled amounts + pending cancellation (existing) | code review of `buildPrCancellationImpact` + sourcing create validation |
| §11 Budget tab | Reservations + immutable ledger transactions (server-paginated); no ledger UPDATE/DELETE | build |
| §12 Related documents | Real relations only: RFQ/RFP, quotations, awards, POs, GRNs, cancellation request; type/status/search filters; cancelled docs visible | build |
| §13 Approval tab | Original PR approval and cancellation approval as separate `ApprovalProgress` workflows | build |
| §14 Activity history | Localized audit-event labels (no raw enum), Actor/Event time wording, metadata enrichment (scope, qty, amount, released), type/actor/date filters, newest first | build |
| §15 Cancel UX | Existing impact-preview dialog reused; per-item cancel preselects the line (`initialScope`/`initialLineId`); success refetches workspace (no app reload) | build |
| §16 Create RFQ | Existing eligible-lines API is authoritative (excludes cancelled amount, pending cancellation, expired); header button disabled with reason when unavailable | code review |
| §17 Table infra | `EnterpriseTable` (column settings, resize, sticky header, internal scroll) with explicit `tableId`s; server pagination for budget transactions | build |
| §18 Semantic system | `StatusTag` domain tones for new statuses, `status.*` i18n en+vi, currency/qty/date formatting shared utils | `tsc -b` (vi parity enforced by `Record<MessageKey, string>`) |
| §19 Performance | Lazy panels + lazy drawer data, RTK Query tags selective invalidation | build chunk check |
| §20 API integrity | Backend is source of truth for statuses/amounts/actions; tenant-scoped queries via existing `requireTenant`/manager patterns | backend build + jest |

## Explicit non-goals / gaps (no fabricated capability)

- **Edit PR / Duplicate PR / Withdraw cancellation request**: no existing
  frontend edit route, duplicate endpoint, or direct withdraw-cancellation
  endpoint exists in the codebase; actions are omitted rather than faked.
  (Withdraw of the *original* approval uses existing `POST /:id/recall`.)
- **Drawer attachments**: PR attachments are header-scoped in the data
  model (no line relation), so the drawer does not misattribute them.
- **Budget "original reservation" per line**: reservations store current
  amount (partial cancel reduces it in place); released totals are
  ledger-derived at PR level instead of being reconstructed per line.
- Live visual verification of an authenticated PR detail was not possible
  in this environment (no credentials); app boot verified via
  `impeccable shot` on the login page. Backend must be restarted to serve
  the new workspace endpoints.
