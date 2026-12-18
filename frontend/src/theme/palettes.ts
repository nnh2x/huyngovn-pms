export type ThemeId = "light" | "dark";

/** User-facing theme mode; `auto` follows the OS colour scheme. */
export type ThemeMode = ThemeId | "auto";

/**
 * Builtin primary presets (port of the template's builtin themes).
 * `procura` is the PMS default and keeps its WCAG-AA teal/navy palette.
 */
export type BuiltinThemeId = "procura" | "harbor" | "blue" | "violet";

export type Palette = {
  id: ThemeId;
  label: string;
  colorPrimary: string;
  colorPrimaryHover: string;
  sidebarBg: string;
  sidebarNavActive: string;
  sidebarAccent: string;
  colorText: string;
  colorTextSecondary: string;
  colorBgLayout: string;
  colorBgContainer: string;
  colorBorder: string;
};

export const THEME_STORAGE_KEY = "procura-theme";

type PresetColors = Omit<Palette, "id">;

const PRESETS: Record<BuiltinThemeId, Record<ThemeId, PresetColors>> = {
  procura: {
    light: {
      label: "Light",
      colorPrimary: "#176B5B",
      colorPrimaryHover: "#125447",
      sidebarBg: "#172421",
      sidebarNavActive: "#293B35",
      sidebarAccent: "#8CC5A8",
      colorText: "#182522",
      colorTextSecondary: "#586862",
      colorBgLayout: "#F3F5F2",
      colorBgContainer: "#FFFFFF",
      colorBorder: "#DDE3DE",
    },
    dark: {
      label: "Dark",
      colorPrimary: "#69B99A",
      colorPrimaryHover: "#8CC5A8",
      sidebarBg: "#101A17",
      sidebarNavActive: "#263630",
      sidebarAccent: "#8CC5A8",
      colorText: "#E7EEE9",
      colorTextSecondary: "#A8B8AF",
      colorBgLayout: "#111916",
      colorBgContainer: "#19231F",
      colorBorder: "#2B3932",
    },
  },
  harbor: {
    light: {
      label: "Light",
      colorPrimary: "#0369A1",
      colorPrimaryHover: "#075985",
      sidebarBg: "#0F172A",
      sidebarNavActive: "#1E293B",
      sidebarAccent: "#7DD3FC",
      colorText: "#0F172A",
      colorTextSecondary: "#475569",
      colorBgLayout: "#F8FAFC",
      colorBgContainer: "#FFFFFF",
      colorBorder: "#E2E8F0",
    },
    dark: {
      label: "Dark",
      colorPrimary: "#38BDF8",
      colorPrimaryHover: "#7DD3FC",
      sidebarBg: "#020617",
      sidebarNavActive: "#1E293B",
      sidebarAccent: "#7DD3FC",
      colorText: "#E6F0F5",
      colorTextSecondary: "#9FB8C4",
      colorBgLayout: "#0F172A",
      colorBgContainer: "#111C2E",
      colorBorder: "#26364D",
    },
  },
  blue: {
    light: {
      label: "Light",
      colorPrimary: "#0958D9",
      colorPrimaryHover: "#096DD9",
      sidebarBg: "#001529",
      sidebarNavActive: "#1677FF",
      sidebarAccent: "#4096FF",
      colorText: "rgba(0, 0, 0, 0.88)",
      colorTextSecondary: "#475569",
      colorBgLayout: "#F5F5F5",
      colorBgContainer: "#FFFFFF",
      colorBorder: "#D9D9D9",
    },
    dark: {
      label: "Dark",
      colorPrimary: "#1668DC",
      colorPrimaryHover: "#3C89FF",
      sidebarBg: "#141414",
      sidebarNavActive: "#1668DC",
      sidebarAccent: "#3C89FF",
      colorText: "rgba(255, 255, 255, 0.85)",
      colorTextSecondary: "#A3A3A3",
      colorBgLayout: "#000000",
      colorBgContainer: "#141414",
      colorBorder: "#424242",
    },
  },
  violet: {
    light: {
      label: "Light",
      colorPrimary: "#6D28D9",
      colorPrimaryHover: "#5B21B6",
      sidebarBg: "#221A35",
      sidebarNavActive: "#3B2A5E",
      sidebarAccent: "#C4B5FD",
      colorText: "#241B3A",
      colorTextSecondary: "#6B6484",
      colorBgLayout: "#F6F4FB",
      colorBgContainer: "#FFFFFF",
      colorBorder: "#E4DEF2",
    },
    dark: {
      label: "Dark",
      colorPrimary: "#A78BFA",
      colorPrimaryHover: "#C4B5FD",
      sidebarBg: "#171126",
      sidebarNavActive: "#322355",
      sidebarAccent: "#C4B5FD",
      colorText: "#EDE9FA",
      colorTextSecondary: "#B3A8D4",
      colorBgLayout: "#120E1F",
      colorBgContainer: "#1B1630",
      colorBorder: "#352B57",
    },
  },
};

export const BUILTIN_THEME_IDS = Object.keys(PRESETS) as BuiltinThemeId[];

/** Default (procura) palettes, kept for existing imports. */
export const PALETTES: Record<ThemeId, Palette> = {
  light: { id: "light", ...PRESETS.procura.light },
  dark: { id: "dark", ...PRESETS.procura.dark },
};

export function paletteFor(preset: BuiltinThemeId, theme: ThemeId): Palette {
  return { id: theme, ...PRESETS[preset][theme] };
}

export function primaryFor(preset: BuiltinThemeId, theme: ThemeId): string {
  return PRESETS[preset][theme].colorPrimary;
}

export function normalizeTheme(value: string | null): ThemeId {
  if (value === "dark" || value === "ink") return "dark";
  return "light";
}

export function normalizeThemeMode(
  value: string | null | undefined,
): ThemeMode {
  if (value === "dark" || value === "light" || value === "auto") return value;
  return "auto";
}

export function isBuiltinThemeId(
  value: string | null | undefined,
): value is BuiltinThemeId {
  return (
    value === "procura" ||
    value === "harbor" ||
    value === "blue" ||
    value === "violet"
  );
}

export function isThemeId(value: string | null): value is ThemeId {
  return value === "light" || value === "dark";
}

/** Resolve a ThemeMode to a concrete palette id, following the OS when `auto`. */
export function resolveTheme(mode: ThemeMode): ThemeId {
  if (mode === "light" || mode === "dark") return mode;
  if (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }
  return "light";
}
