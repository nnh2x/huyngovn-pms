import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { App as AntApp, ConfigProvider } from "antd";
import { useI18n } from "../i18n/LocaleProvider";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { setPreference } from "../store/preferencesSlice";
import { antdTheme } from "./antd-theme";
import { resolveTableAppearance } from "./tableAppearance";
import {
  paletteFor,
  resolveTheme,
  type ThemeId,
  type ThemeMode,
} from "./palettes";

type ThemeContextValue = {
  /** Resolved concrete theme (`auto` already applied). */
  themeId: ThemeId;
  /** Back-compat: setting a concrete id switches the mode to it. */
  setThemeId: (id: ThemeId) => void;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  isDark: boolean;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** True when white text is readable on the given hex background. */
function isReadableOn(hex: string): boolean {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return true;
  const value = parseInt(match[1], 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.62;
}

function readPrefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const {
    themeMode,
    builtinTheme,
    themeRadius,
    colorBlindMode,
    colorGrayMode,
    tableAppearance,
  } = useAppSelector((state) => state.preferences);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(
    readPrefersReducedMotion,
  );
  const [systemDark, setSystemDark] = useState<boolean>(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const { antdLocale } = useI18n();

  useEffect(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMotionChange = () => setPrefersReducedMotion(motionQuery.matches);
    motionQuery.addEventListener("change", onMotionChange);

    const schemeQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const onSchemeChange = (event: MediaQueryListEvent) =>
      setSystemDark(event.matches);
    schemeQuery.addEventListener("change", onSchemeChange);

    return () => {
      motionQuery.removeEventListener("change", onMotionChange);
      schemeQuery.removeEventListener("change", onSchemeChange);
    };
  }, []);

  const themeId: ThemeId = useMemo(
    () =>
      themeMode === "auto"
        ? systemDark
          ? "dark"
          : "light"
        : resolveTheme(themeMode),
    [themeMode, systemDark],
  );
  // paletteFor() returns a fresh object per call; memoize it so the
  // antd theme identity (and the whole ConfigProvider tree) only
  // changes when the preset/mode actually changes.
  const palette = useMemo(
    () => paletteFor(builtinTheme, themeId),
    [builtinTheme, themeId],
  );
  const resolvedTableTheme = useMemo(
    () =>
      resolveTableAppearance(tableAppearance, {
        dark: themeId === "dark",
        enforceContrast: true,
      }),
    [tableAppearance, themeId],
  );
  const theme = useMemo(
    () =>
      antdTheme(
        palette,
        !prefersReducedMotion,
        themeRadius,
        resolvedTableTheme,
      ),
    [palette, prefersReducedMotion, themeRadius, resolvedTableTheme],
  );

  useEffect(() => {
    document.documentElement.dataset.theme = themeId;
    document.documentElement.classList.toggle(
      "color-blind-mode",
      colorBlindMode,
    );
    document.documentElement.classList.toggle("gray-mode", colorGrayMode);

    // Sync the active palette into the CSS-token layer (tokens.css) so
    // custom-CSS surfaces and Antd components share ONE brand color.
    // Before this, custom CSS used the harbor blues while Antd used the
    // procura teal — the two primaries clashed across the same screen.
    const root = document.documentElement.style;
    root.setProperty("--color-primary", palette.colorPrimary);
    root.setProperty("--color-primary-hover", palette.colorPrimaryHover);
    root.setProperty("--sidebar-bg", palette.sidebarBg);
    root.setProperty("--sidebar-nav-active", palette.sidebarNavActive);
    root.setProperty("--sidebar-accent", palette.sidebarAccent);
    root.setProperty("--color-ink", palette.colorText);
    root.setProperty("--color-ink-muted", palette.colorTextSecondary);
    root.setProperty("--color-canvas", palette.colorBgLayout);
    root.setProperty("--color-workspace-bg", palette.colorBgLayout);
    root.setProperty("--color-surface", palette.colorBgContainer);
    root.setProperty("--color-surface-raised", palette.colorBgContainer);
    root.setProperty("--color-border", palette.colorBorder);
    root.setProperty("--color-border-strong", palette.colorBorder);
    // Foreground on primary: dark text on bright primaries (dark-mode
    // procura/harbor teal/sky), white on saturated ones.
    root.setProperty(
      "--color-on-primary",
      isReadableOn(palette.colorPrimary) ? "#FFFFFF" : "#0B1F1A",
    );
    // Table appearance layer for custom-CSS surfaces (grouped headers).
    root.setProperty(
      "--table-header-bg",
      resolvedTableTheme.appearance.headerBg,
    );
    root.setProperty(
      "--table-header-group-bg",
      resolvedTableTheme.appearance.groupHeaderBg,
    );
  }, [themeId, colorBlindMode, colorGrayMode, palette, resolvedTableTheme]);

  const setThemeMode = useCallback(
    (mode: ThemeMode) =>
      dispatch(setPreference({ key: "themeMode", value: mode })),
    [dispatch],
  );
  const setThemeId = useCallback(
    (id: ThemeId) => dispatch(setPreference({ key: "themeMode", value: id })),
    [dispatch],
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      themeId,
      setThemeId,
      themeMode,
      setThemeMode,
      isDark: themeId === "dark",
    }),
    [themeId, setThemeId, themeMode, setThemeMode],
  );

  return (
    <ThemeContext.Provider value={value}>
      {/*
        NOTE: no <StyleProvider layer> here on purpose. Moving Antd into a
        cascade layer made PMS's unlayered custom CSS (e.g. the global
        `a { color: primary }` rule) win over Antd component styles,
        turning every menu/breadcrumb link into the primary color.
        Tailwind utilities still work on plain elements; Antd keeps its
        previous cascade behaviour.
      */}
      <ConfigProvider theme={theme} locale={antdLocale}>
        <AntApp>{children}</AntApp>
      </ConfigProvider>
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
