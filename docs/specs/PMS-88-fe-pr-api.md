# PMS-88 — Auth + PR API wiring (FE spec snapshot)

**Issue:** PMS-88 · branch `feature/PMS-88-fe-pr-api`  
**Design:** Figma `WSo5AAyaBBgDAkOQYkkxtM` frame `18:424`, tokens `frontend/src/styles/tokens.css`

## Delivered

- Login/register via `POST /auth/*` (tenant chỉ bắt buộc register).
- `BuyerPurchaseRequisitionsPage`: API list + filter + pagination; mock khi `VITE_USE_MOCKS=true`.
- `BuyerPurchaseRequisitionDetailPage`: `GET /purchase-requisitions/:id`.
- `BuyerDashboardPage`: `GET /procurement-dashboard` khi không mock.
- `MockBanner` ẩn khi dùng API thật.

## Manual test

```bash
npm run start -w backend   # :3000
npm run dev -w frontend    # :5173, proxy /api
# Register buyer + login → /buyer/purchase-requisitions
```