import type { ThemeConfig } from 'antd';

/** Maps docs/specs/PMS-102-design-foundation.md §3 */
export const antdTheme: ThemeConfig = {
  token: {
    colorPrimary: '#1d4f6f',
    colorPrimaryHover: '#163d57',
    colorError: '#a61b2e',
    colorWarning: '#9a6700',
    colorSuccess: '#1f6b4d',
    colorInfo: '#285ee8',
    colorText: '#0f1c2e',
    colorTextSecondary: '#3d4f63',
    colorTextTertiary: '#6b7c91',
    colorBgLayout: '#f6f8fb',
    colorBgContainer: '#ffffff',
    colorBorder: '#d8d0c4',
    borderRadius: 10,
    borderRadiusSM: 6,
    borderRadiusLG: 16,
    fontFamily: "'IBM Plex Sans', system-ui, sans-serif",
    controlHeight: 36,
    lineHeight: 1.45,
  },
  components: {
    Layout: {
      siderBg: '#111e34',
      triggerBg: '#243c5b',
      bodyBg: '#f6f8fb',
    },
    Menu: {
      darkItemBg: '#111e34',
      darkSubMenuItemBg: '#111e34',
      darkItemSelectedBg: '#243c5b',
      darkItemHoverBg: 'rgba(255, 255, 255, 0.06)',
      itemHeight: 40,
      iconSize: 16,
    },
    Table: {
      headerBg: '#f9f6f1',
      cellPaddingBlock: 10,
      cellPaddingInline: 12,
    },
  },
};