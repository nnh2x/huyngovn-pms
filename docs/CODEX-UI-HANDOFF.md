# Codex — UI/UX (copy-paste)

## Ưu tiên hiện tại — PMS-102 Ant Design redesign

**Owner:** Codex · **Spec đầy đủ:** [`docs/specs/PMS-102-fe-ant-design-redesign.md`](./specs/PMS-102-fe-ant-design-redesign.md) (MASTER PROMPT nguyên văn)  
**Lane:** [`docs/CODEX-PMS-102-ANT-DESIGN.md`](./CODEX-PMS-102-ANT-DESIGN.md) — prompt Phase 1–3 copy-paste

PMS-87…101 Done. Tiếp theo: **PMS-102** theo phase audit → tokens → shell → pages.

---

# Codex — UI/UX theo Figma (lịch sử PMS-75 / 87–91)

**Owner lane:** **Codex** (frontend only) · Cursor giữ backend **PR #46** đến khi merge.

**Epic:** [PMS-75](https://huyngovn.atlassian.net/browse/PMS-75)  
**Figma:** frame [`18:424`](https://www.figma.com/design/WSo5AAyaBBgDAkOQYkkxtM/PMS-%E2%80%94-Enterprise-Procurement-UX-UI-%C2%B7-Buyer---Supplier-Portal?node-id=18-424) (`fileKey=WSo5AAyaBBgDAkOQYkkxtM`); catalog `1:260` · `docs/design/FIGMA.md`
**FE trên `main`:** shell buyer/supplier (#40) · mocks · `npm run dev:fe`

## Quy tắc Codex (UI)

1. **Không** sửa `backend/` trừ khi ticket bắt buộc (ưu tiên chỉ `frontend/`).
2. **Một PR FE** tại một thời điểm — nếu **#46** vẫn open: làm trên branch `feature/PMS-87-...` local, **chưa** `gh pr create` (hoặc đợi #46 merge rồi rebase `main`).
3. Figma MCP: Cursor/Codex connect Figma trong MCP; không MCP thì bám `tokens.css` + frame list trong spec PMS-75.
4. API: `VITE_API_BASE_URL` → proxy Vite tới backend `3000`; feature flag tắt mock từng module.
5. Xong slice: `npm run build -w frontend` + smoke thủ công (login buyer/supplier).

## Hàng đợi Jira (Codex)

| Key | Việc | Phụ thuộc |
|-----|------|-----------|
| **PMS-87** | Figma token + shell parity | — |
| **PMS-88** | Auth login + PR list/detail API | BE có sẵn |
| **PMS-89** | Approval inbox API | BE PMS-42–43 |
| **PMS-90** | Sourcing + supplier quotations API | BE PMS-49–51 |
| **PMS-91** | PO + fulfillment UI (Figma FE-10) | BE #46 merge |
| **PMS-86** | FE-11 umbrella — đóng khi 87–91 xong | |

---

## Prompt 1 — PMS-87 (Figma parity)

```
Repo: /Users/huy.ngo/Documents/Project/huyngovn-pms
Jira: PMS-87 — đọc npm run jira:show -- PMS-87
Docs: docs/design/FIGMA.md, docs/specs/PMS-75-figma-portal-ui.md

Task:
1. git checkout main && git pull origin main
2. Branch feature/PMS-87-figma-tokens-shell
3. So khớp tokens/shell/nav với Figma node **18:424** (URL trong FIGMA.md); MCP: fileKey WSo5AAyaBBgDAkOQYkkxtM, nodeId 18:424.
4. Chuẩn hóa ui components (Badge, StatCard, PageHeader, tables) — không đổi routing.
5. npm run build -w frontend
6. Commit PMS-87: ... → push (PR sau khi user xác nhận #46 đã merge hoặc user cho phép PR FE song song)
```

---

## Prompt 2 — PMS-88 (Auth + PR API)

```
Repo: /Users/huy.ngo/Documents/Project/huyngovn-pms
Jira: PMS-88
BE: POST /auth/login, GET /purchase-requisitions (paginated)

Task:
1. Rebase main
2. Branch feature/PMS-88-fe-pr-api
3. AuthContext: token từ API; giữ refresh nếu có
4. BuyerPurchaseRequisitionsPage: gọi API, loading/empty/error; feature flag VITE_USE_MOCKS=false
5. build -w frontend; ghi steps test trong PR
6. Commit PMS-88: ...
```

---

## Prompt 3 — PMS-89 (Approval inbox)

```
Jira: PMS-89
Files: frontend/src/components/ApprovalInbox.tsx, BuyerApprovalsPage.tsx
BE: GET /approval-instances/tasks/inbox, POST .../approve|reject

Làm inbox Figma (PMS-77) + wire API; bỏ mock khi flag off.
```

---

## Prompt 4 — PMS-90 (Sourcing + supplier)

```
Jira: PMS-90
Pages: BuyerSourcingPage, SupplierInvitationsPage, SupplierQuotationsPage
BE: sourcing-events, invitations inbox, supplier-quotations

Mock swap theo module; giữ MockBanner chỉ khi flag mocks bật.
```

---

## Prompt 5 — PMS-91 (PO + fulfillment)

```
Jira: PMS-91
Chờ main có PMS-58–61 (merge PR #46).

Thay BuyerPlaceholderPage purchase-orders bằng màn thật (list/detail minimal).
Wire: purchase-orders, delivery-shipments, goods-receipts theo OpenAPI đã merge.
Layout bám Figma FE-10 frame trong file WSo5AAyaBBgDAkOQYkkxtM.
```

---

## Báo cáo Codex → Cursor

- URL branch / PR (khi mở)
- Screenshot hoặc route list đã wire
- Frame Figma node-id đã bám (nếu có)