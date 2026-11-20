# PMS-75 — Enterprise Procurement Portal UI (spec snapshot)

**Frozen at:** 2026-11-20 · Figma file `WSo5AAyaBBgDAkOQYkkxtM`

## Figma

[Buyer + Supplier Portal](https://www.figma.com/design/WSo5AAyaBBgDAkOQYkkxtM/) — see `docs/design/FIGMA.md`

## FE approach (this repo)

1. Full shell + routes buyer/supplier with mock data.
2. Approval inbox wired to API (PMS-44).
3. Child tasks PMS-76 … PMS-86 for polish + API swap.

## Run

```bash
npm run dev:fe
```

Login with buyer or supplier role; mock banner on demo screens.