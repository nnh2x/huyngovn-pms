# PMS-102 — Port UI/UX react-antd-admin (spec snapshot)

**Issue:** PMS-102 — https://huyngovn.atlassian.net/browse/PMS-102
**Frozen at:** 2026-12-10 (branch `feature/PMS-102-react-antd-admin-ui-ux`)
**Source template:** `/Users/huy.ngo/Documents/template-fe/react-antd-admin` (Antd 6 + Tailwind 4 + Zustand + i18next)

> Snapshot cho branch này. Nguồn canonical vẫn là Confluence/Jira + `PMS-102-fe-ant-design-redesign.md`.

## Quyết định đã chốt với user (2026-12-10)

1. **Port UI/UX, giữ stack PMS** — Antd 5 + Redux Toolkit + Axios + i18n tự chế. Không migrate sang Antd 6/Tailwind/Zustand/i18next/React Query.
2. **Đầy đủ 4 layout modes** — side / top / two-column / mixed, chọn qua Preferences drawer (như template).
3. **Giữ màu procura** (teal `#176B5B` light / `#69B99A` dark trên navy) làm builtin mặc định; bổ sung theme `auto` (theo OS), chọn màu primary (builtin presets), chỉnh `borderRadius`.

## Scope

**In scope:**

- Preferences store (Redux, persist localStorage `procura-preferences`): theme mode/radius/primary, navigation style, sidebar (width/collapsed/theme/accordion), tabbar (enable/style/persist/show-more/maximize/show-icon), animation (enable/name), footer, watermark, back-top, dynamic title, color-blind/gray modes.
- AppShell 4 chế độ: side (giữ resizer hiện có), top (header menu ngang), two-column (rail icon + sider), mixed (header menu + sider).
- Tabbar đa tab kiểu template: chrome/card/plain/brisk, close/close others-left-right-all, refresh (remount Outlet), maximize, persist qua reload.
- Header widgets kiểu template: GlobalSearch modal (Ctrl/Cmd+K, phím mũi tên), Preferences drawer, ThemeButton (light/dark/auto), LanguageButton, Fullscreen, Notification (giữ panel PMS), UserDropdown (giữ, thêm Auto).
- Page transition fade-slide (tắt khi `prefers-reduced-motion` hoặc pref off), dynamic document title, Watermark, FloatButton.BackTop, Footer tuỳ chọn.

**Out of scope:**

- Migrate stack (Antd 6, Tailwind, Zustand, i18next, ky/react-query, keepalive, data-router).
- Route-level keep-alive caching, backend-driven dynamic routing, login page-layout switch (left/center/right).
- Sửa API/business logic của 25+ trang; backend.

## Acceptance criteria → verification

| # | Criterion | Verification |
|---|-----------|--------------|
| 1 | Chọn 4 layout modes trong Preferences → shell đổi tương ứng, menu đúng portal buyer/supplier, master data truy cập được ở mọi mode | Build + smoke tay từng mode |
| 2 | Theme auto theo OS; đổi builtin primary/radius/color-blind/gray áp dụng ngay và giữ sau reload | Build + smoke |
| 3 | Tabbar: mở trang mới thêm tab, đóng tab chuyển trang hợp lý, refresh remount, maximize ẩn shell, persist sau reload | Build + smoke |
| 4 | Global search Ctrl+K mở modal, lọc theo tên trang (vi/en), Enter điều hướng | Build + smoke |
| 5 | Mọi route cũ truy cập như trước; `npm run build` + lint pass | `npm run build -w frontend`, `npm run lint -w frontend` |
