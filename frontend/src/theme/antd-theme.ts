import { theme as antdAlgorithms, type ThemeConfig } from 'antd';
import type { Palette } from './palettes';

export function antdTheme(palette: Palette, motionEnabled = true, borderRadius = 6): ThemeConfig {
  const dark = palette.id === 'dark';
  return {
    algorithm: dark ? antdAlgorithms.darkAlgorithm : antdAlgorithms.defaultAlgorithm,
    token: {
      colorPrimary: palette.colorPrimary,
      colorPrimaryHover: palette.colorPrimaryHover,
      colorError: '#DC2626',
      colorWarning: '#D97706',
      colorSuccess: '#23815F',
      colorInfo: palette.colorPrimary,
      colorText: palette.colorText,
      colorTextSecondary: palette.colorTextSecondary,
      // Darker than antd defaults (which fall below WCAG AA on light surfaces)
      colorTextDescription: dark ? '#B6C4D6' : '#475569',
      colorTextPlaceholder: dark ? '#A8B8CC' : '#64748B',
      // Bright teal primary (dark mode) takes dark text for AA contrast.
      colorTextLightSolid: dark ? '#05202B' : '#FFFFFF',
      colorBgLayout: palette.colorBgLayout,
      colorBgContainer: palette.colorBgContainer,
      colorBorder: palette.colorBorder,
      colorBorderSecondary: palette.colorBorder,
      borderRadius,
      borderRadiusSM: Math.max(2, borderRadius - 2),
      borderRadiusLG: borderRadius + 2,
      fontFamily: "'IBM Plex Sans', Inter, system-ui, sans-serif",
      fontSize: 14,
      controlHeight: 36,
      controlHeightSM: 32,
      controlHeightLG: 40,
      lineHeight: 1.5,
      wireframe: false,
      motion: motionEnabled,
    },
    components: {
      Layout: {
        siderBg: palette.sidebarBg,
        headerBg: palette.colorBgContainer,
        headerHeight: 56,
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
        cellPaddingBlock: 10,
        cellPaddingInline: 12,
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
        borderRadius: Math.max(2, borderRadius),
        controlHeight: 36,
      },
      Tabs: {
        horizontalItemGutter: 12,
      },
      Breadcrumb: {
        fontSize: 13,
      },
    },
  };
}
