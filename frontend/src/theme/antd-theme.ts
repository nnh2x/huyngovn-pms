import { theme as antdAlgorithms, type ThemeConfig } from 'antd';
import type { Palette } from './palettes';

export function antdTheme(palette: Palette, motionEnabled = true): ThemeConfig {
  const dark = palette.id === 'dark';
  return {
    algorithm: dark ? antdAlgorithms.darkAlgorithm : antdAlgorithms.defaultAlgorithm,
    token: {
      colorPrimary: palette.colorPrimary,
      colorPrimaryHover: palette.colorPrimaryHover,
      colorError: '#DC2626',
      colorWarning: '#D97706',
      colorSuccess: '#059669',
      colorInfo: palette.colorPrimary,
      colorText: palette.colorText,
      colorTextSecondary: palette.colorTextSecondary,
      colorBgLayout: palette.colorBgLayout,
      colorBgContainer: palette.colorBgContainer,
      colorBorder: palette.colorBorder,
      colorBorderSecondary: palette.colorBorder,
      borderRadius: 8,
      borderRadiusSM: 6,
      borderRadiusLG: 8,
      fontFamily: "Inter, 'IBM Plex Sans', system-ui, sans-serif",
      fontSize: 14,
      controlHeight: 36,
      lineHeight: 1.5,
      wireframe: false,
      motion: motionEnabled,
    },
    components: {
      Layout: {
        siderBg: palette.sidebarBg,
        headerBg: palette.colorBgContainer,
        headerHeight: 64,
        triggerBg: palette.sidebarNavActive,
        bodyBg: palette.colorBgLayout,
      },
      Menu: {
        darkItemBg: palette.sidebarBg,
        darkSubMenuItemBg: palette.sidebarBg,
        darkItemSelectedBg: palette.sidebarNavActive,
        darkItemSelectedColor: '#ffffff',
        darkItemHoverBg: 'rgba(255, 255, 255, 0.06)',
        darkItemColor: '#CBD5E1',
        darkGroupTitleColor: '#94A3B8',
        itemHeight: 36,
        iconSize: 16,
        itemBorderRadius: 8,
      },
      Table: {
        headerBg: dark ? '#0F172A' : '#F8FAFC',
        headerColor: palette.colorTextSecondary,
        headerSplitColor: palette.colorBorder,
        rowHoverBg: dark ? '#1E293B' : '#F8FAFC',
        cellPaddingBlock: 12,
        cellPaddingInline: 16,
        borderColor: palette.colorBorder,
        headerBorderRadius: 8,
      },
      Card: {
        headerBg: 'transparent',
      },
      Button: {
        fontWeight: 600,
        primaryShadow: 'none',
        defaultShadow: 'none',
        borderRadius: 8,
        controlHeight: 36,
      },
      Breadcrumb: {
        fontSize: 13,
      },
    },
  };
}
