import { theme as antdAlgorithms, type ThemeConfig } from "antd";
import type { Palette } from "./palettes";
import type { ResolvedTableTheme } from "./tableAppearance";

export function antdTheme(
  palette: Palette,
  motionEnabled = true,
  borderRadius = 6,
  tableTheme?: ResolvedTableTheme,
): ThemeConfig {
  const dark = palette.id === "dark";
  return {
    algorithm: dark
      ? antdAlgorithms.darkAlgorithm
      : antdAlgorithms.defaultAlgorithm,
    token: {
      colorPrimary: palette.colorPrimary,
      colorPrimaryHover: palette.colorPrimaryHover,
      colorError: dark ? "#F87171" : "#B42318",
      colorWarning: dark ? "#FBBF24" : "#8A5A06",
      colorSuccess: dark ? "#34D399" : "#17765A",
      colorInfo: palette.colorPrimary,
      colorLink: palette.colorPrimary,
      colorLinkHover: palette.colorPrimaryHover,
      colorText: palette.colorText,
      colorTextSecondary: palette.colorTextSecondary,
      // Darker than antd defaults (which fall below WCAG AA on light surfaces)
      colorTextDescription: dark ? "#B6C4D6" : "#475569",
      colorTextPlaceholder: dark ? "#A8B8CC" : "#64748B",
      // Bright teal primary (dark mode) takes dark text for AA contrast.
      colorTextLightSolid: dark ? "#05202B" : "#FFFFFF",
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
      fontFamilyCode:
        "'SFMono-Regular', Consolas, 'Liberation Mono', monospace",
      fontSizeHeading1: 30,
      fontSizeHeading2: 24,
      fontSizeHeading3: 20,
      fontSizeHeading4: 16,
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
        darkItemSelectedColor: "#ffffff",
        darkItemHoverBg: "rgba(255, 255, 255, 0.06)",
        darkItemColor: "#CBD5E1",
        darkGroupTitleColor: "#94A3B8",
        itemHeight: 36,
        iconSize: 16,
        itemBorderRadius: 8,
      },
      Table: {
        // Header tint stays visibly distinct from white body rows,
        // the layout background and the row hover color. Values come
        // from the centralized table appearance resolver when the
        // user has customized table appearance (see tableAppearance.ts);
        // defaults mirror --table-header-bg in tokens.css.
        headerBg:
          tableTheme?.antdTokens.headerBg ?? (dark ? "#1E2B25" : "#E9EFEA"),
        headerColor: tableTheme?.antdTokens.headerColor ?? palette.colorText,
        headerSplitColor: palette.colorBorder,
        rowHoverBg:
          tableTheme?.antdTokens.rowHoverBg ?? (dark ? "#27392F" : "#F3F7F3"),
        rowSelectedBg: tableTheme?.antdTokens.rowSelectedBg,
        cellPaddingBlock: tableTheme?.antdTokens.cellPaddingBlock ?? 10,
        cellPaddingInline: tableTheme?.antdTokens.cellPaddingInline ?? 12,
        borderColor: tableTheme?.antdTokens.borderColor ?? palette.colorBorder,
        headerBorderRadius: 8,
      },
      Card: {
        headerBg: "transparent",
        borderRadiusLG: borderRadius + 2,
        paddingLG: 18,
        paddingSM: 14,
      },
      Button: {
        fontWeight: 600,
        primaryShadow: "none",
        defaultShadow: "none",
        borderRadius: Math.max(2, borderRadius),
        controlHeight: 36,
      },
      Tabs: {
        horizontalItemGutter: 12,
      },
      Input: {
        activeBorderColor: palette.colorPrimary,
        hoverBorderColor: palette.colorPrimaryHover,
      },
      Select: {
        optionSelectedBg: dark ? "#263630" : "#EAF3EF",
        optionActiveBg: dark ? "#202D27" : "#F3F7F4",
      },
      Form: {
        labelColor: palette.colorText,
        labelFontSize: 13,
        itemMarginBottom: 16,
        verticalLabelPadding: "0 0 4px",
      },
      Breadcrumb: {
        fontSize: 13,
      },
    },
  };
}
