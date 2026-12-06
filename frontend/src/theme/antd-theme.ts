import type { ThemeConfig } from 'antd';
import type { Palette } from './palettes';

/** Neutrals are shared. Preset only changes the accent and sidebar. */
export function antdTheme(palette: Palette): ThemeConfig {
  return {
    token: {
      colorPrimary: palette.colorPrimary,
      colorPrimaryHover: palette.colorPrimaryHover,
      colorError: '#9F1239',
      colorWarning: '#A16207',
      colorSuccess: '#1F6B4D',
      colorInfo: palette.colorPrimary,
      colorText: '#121826',
      colorTextSecondary: '#5C6B80',
      colorTextTertiary: '#8A94A6',
      colorBgLayout: '#F3F5F8',
      colorBgContainer: '#ffffff',
      colorBorder: '#E3E8EF',
      colorBorderSecondary: '#E3E8EF',
      borderRadius: 8,
      borderRadiusSM: 6,
      borderRadiusLG: 12,
      fontFamily: "'IBM Plex Sans', system-ui, sans-serif",
      controlHeight: 36,
      lineHeight: 1.45,
    },
    components: {
      Layout: {
        siderBg: palette.sidebarBg,
        triggerBg: palette.sidebarNavActive,
        bodyBg: '#F3F5F8',
      },
      Menu: {
        darkItemBg: palette.sidebarBg,
        darkSubMenuItemBg: palette.sidebarBg,
        darkItemSelectedBg: palette.sidebarNavActive,
        darkItemSelectedColor: '#ffffff',
        darkItemHoverBg: 'rgba(255, 255, 255, 0.06)',
        darkItemColor: '#C5D0DE',
        darkGroupTitleColor: '#8EA0B5',
        itemHeight: 40,
        iconSize: 16,
      },
      Table: {
        headerBg: '#F7F8FA',
        headerColor: '#5C6B80',
        headerSplitColor: '#E3E8EF',
        rowHoverBg: '#F4F7FA',
        cellPaddingBlock: 10,
        cellPaddingInline: 12,
        borderColor: '#E3E8EF',
      },
      Card: {
        headerBg: 'transparent',
      },
      Button: {
        fontWeight: 600,
        primaryShadow: 'none',
        defaultShadow: 'none',
      },
    },
  };
}
