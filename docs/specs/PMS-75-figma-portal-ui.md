# PMS-75 — Enterprise Procurement Portal UI (spec snapshot)

**Frozen at:** 2026-11-20 · Figma file `WSo5AAyaBBgDAkOQYkkxtM`

## Figma

| Link | Node |
|------|------|
| [Portal file (frame hiện tại)](https://www.figma.com/design/WSo5AAyaBBgDAkOQYkkxtM/PMS-%E2%80%94-Enterprise-Procurement-UX-UI-%C2%B7-Buyer---Supplier-Portal?node-id=18-424) | `18:424` |
| [File root](https://www.figma.com/design/WSo5AAyaBBgDAkOQYkkxtM/) | — |

Chi tiết MCP + keys: `docs/design/FIGMA.md`

## FE approach (this repo)

1. Full shell + routes buyer/supplier with mock data.
2. Approval inbox wired to API (PMS-44).
3. Child tasks PMS-76 … PMS-86 for polish + API swap.

## Run

```bash
npm run dev:fe
```

Login with buyer or supplier role; mock banner on demo screens.