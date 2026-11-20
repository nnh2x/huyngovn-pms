# Figma — PMS Enterprise Procurement UI

**File:** [PMS — Enterprise Procurement UX/UI · Buyer + Supplier Portal](https://www.figma.com/design/WSo5AAyaBBgDAkOQYkkxtM/PMS-%E2%80%94-Enterprise-Procurement-UX-UI-%C2%B7-Buyer---Supplier-Portal)

| Field | Value |
|--------|--------|
| File key | `WSo5AAyaBBgDAkOQYkkxtM` |
| Entry node | `1:260` (`node-id=1-260`) |

## MCP (Cursor)

Project config: `.cursor/mcp.json` includes remote Figma MCP (`https://mcp.figma.com/mcp`).

1. **Cursor Settings → Tools & MCP** → **Connect** on Figma (OAuth once per machine).
2. In agent chat: reference file key + node when asking for pixel-level sync.
3. Desktop fallback (Dev seat): `http://127.0.0.1:3845/mcp` as `figma-desktop` in mcp.json.

## FE implementation rule

- UI is implemented in `frontend/` **first** with typed mocks + feature flags.
- API wiring is tracked in Jira children under **PMS-75** (Epic); replace mocks per ticket.