import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import {
  isBuiltinThemeId,
  normalizeThemeMode,
  THEME_STORAGE_KEY,
  type BuiltinThemeId,
  type ThemeMode,
} from "../theme/palettes";
import {
  DEFAULT_TABLE_APPEARANCE,
  DEFAULT_TABLE_PAGINATION,
  normalizeTableAppearance,
  type TableAppearance,
  type TablePaginationPrefs,
} from "../theme/tableAppearance";

/**
 * App preferences — port of react-antd-admin's preferences store
 * (`src/store/preferences`), adapted to Redux Toolkit to keep the PMS stack.
 * Persisted to localStorage so choices survive reloads (template: zustand/persist).
 */

export type NavigationStyle = "side" | "top" | "two-column" | "mixed";
export type TabbarStyleType = "chrome" | "card" | "plain" | "brisk";
export type TransitionName = "fade-slide" | "fade" | "fade-up" | "fade-down";
export type SidebarTheme = "dark" | "light";

export interface PreferencesState {
  /* General */
  watermark: boolean;
  watermarkContent: string;
  enableBackTopButton: boolean;
  enableDynamicTitle: boolean;
  /* Theme */
  themeMode: ThemeMode;
  builtinTheme: BuiltinThemeId;
  themeRadius: number;
  colorBlindMode: boolean;
  colorGrayMode: boolean;
  /* Layout */
  navigationStyle: NavigationStyle;
  /* Sidebar */
  sidebarWidth: number;
  sideCollapsedWidth: number;
  sidebarCollapsed: boolean;
  sidebarTheme: SidebarTheme;
  accordion: boolean;
  /* Tabbar */
  tabbarEnable: boolean;
  tabbarStyleType: TabbarStyleType;
  tabbarPersist: boolean;
  tabbarShowIcon: boolean;
  tabbarShowMore: boolean;
  tabbarShowMaximize: boolean;
  /* Animation */
  transitionEnable: boolean;
  transitionName: TransitionName;
  /* Footer */
  enableFooter: boolean;
  fixedFooter: boolean;
  /* Table appearance (global customization, see theme/tableAppearance) */
  tableAppearance: TableAppearance;
  tablePagination: TablePaginationPrefs;
  recentColors: string[];
}

function readStoredThemeMode(): ThemeMode {
  try {
    // Migrate the pre-preferences storage key written by ThemeProvider.
    return normalizeThemeMode(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "auto";
  }
}

export const DEFAULT_PREFERENCES: PreferencesState = {
  watermark: false,
  watermarkContent: "procura",
  enableBackTopButton: true,
  enableDynamicTitle: true,
  themeMode: readStoredThemeMode(),
  builtinTheme: "procura",
  themeRadius: 6,
  colorBlindMode: false,
  colorGrayMode: false,
  navigationStyle: "side",
  sidebarWidth: 232,
  sideCollapsedWidth: 60,
  sidebarCollapsed: false,
  // Template default: light sidebar. In dark app mode the shell forces a
  // dark sidebar regardless (see AppShell effectiveSidebarTheme).
  sidebarTheme: "light",
  accordion: true,
  tabbarEnable: true,
  tabbarStyleType: "chrome",
  tabbarPersist: true,
  tabbarShowIcon: true,
  tabbarShowMore: true,
  tabbarShowMaximize: true,
  transitionEnable: true,
  transitionName: "fade-slide",
  enableFooter: false,
  fixedFooter: true,
  tableAppearance: DEFAULT_TABLE_APPEARANCE,
  tablePagination: DEFAULT_TABLE_PAGINATION,
  recentColors: [],
};

export const PREFERENCES_STORAGE_KEY = "procura-preferences";

function loadPreferences(): PreferencesState {
  try {
    const raw = localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<PreferencesState>;
    const merged: PreferencesState = { ...DEFAULT_PREFERENCES, ...parsed };
    // One-time migration: the old default (dark sidebar) was persisted
    // for existing users before the default became the template's light
    // sidebar. Flip it once; explicit later choices are respected.
    const MIGRATION_KEY = "procura-prefs-migrated-sidebar-light";
    if (!localStorage.getItem(MIGRATION_KEY)) {
      if (merged.sidebarTheme === "dark") merged.sidebarTheme = "light";
      try {
        localStorage.setItem(MIGRATION_KEY, "1");
      } catch {
        /* ignore */
      }
    }
    // One-time migration: browsers that picked up the template-blue
    // preset while exploring return to the procura brand preset.
    // Choosing blue again in Preferences afterwards is respected.
    const PRESET_MIGRATION_KEY = "procura-prefs-migrated-procura-preset";
    if (!localStorage.getItem(PRESET_MIGRATION_KEY)) {
      if (merged.builtinTheme === "blue") merged.builtinTheme = "procura";
      try {
        localStorage.setItem(PRESET_MIGRATION_KEY, "1");
      } catch {
        /* ignore */
      }
    }
    if (!isBuiltinThemeId(merged.builtinTheme)) merged.builtinTheme = "procura";
    merged.themeMode = normalizeThemeMode(merged.themeMode);
    if (!Number.isFinite(merged.themeRadius)) merged.themeRadius = 6;
    merged.themeRadius = Math.min(16, Math.max(0, merged.themeRadius));
    if (!Number.isFinite(merged.sidebarWidth)) merged.sidebarWidth = 232;
    merged.sidebarWidth = Math.min(320, Math.max(180, merged.sidebarWidth));
    if (
      merged.navigationStyle !== "top" &&
      merged.navigationStyle !== "two-column" &&
      merged.navigationStyle !== "mixed"
    ) {
      merged.navigationStyle = "side";
    }
    // Table appearance: merge over defaults and validate ranges so
    // older stored shapes (or hand-edited values) cannot break tables.
    merged.tableAppearance = normalizeTableAppearance(merged.tableAppearance);
    const tp = {
      ...DEFAULT_TABLE_PAGINATION,
      ...(merged.tablePagination ?? {}),
    };
    if (![10, 20, 50, 100].includes(tp.pageSize)) tp.pageSize = 20;
    if (!["start", "center", "end"].includes(tp.align)) tp.align = "end";
    merged.tablePagination = tp;
    const rc = Array.isArray(merged.recentColors) ? merged.recentColors : [];
    merged.recentColors = rc
      .filter(
        (c): c is string => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c),
      )
      .slice(0, 12);
    return merged;
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

function persist(state: PreferencesState) {
  try {
    localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* private mode */
  }
}

const preferencesSlice = createSlice({
  name: "preferences",
  initialState: loadPreferences(),
  reducers: {
    setPreference<K extends keyof PreferencesState>(
      state: PreferencesState,
      action: PayloadAction<{ key: K; value: PreferencesState[K] }>,
    ) {
      state[action.payload.key] = action.payload.value;
      persist(state);
    },
    setPreferences(state, action: PayloadAction<Partial<PreferencesState>>) {
      Object.assign(state, action.payload);
      persist(state);
    },
    pushRecentColor(state, action: PayloadAction<string>) {
      const color = action.payload.toLowerCase();
      state.recentColors = [
        color,
        ...state.recentColors.filter((c) => c.toLowerCase() !== color),
      ].slice(0, 12);
      persist(state);
    },
    resetPreferences() {
      persist(DEFAULT_PREFERENCES);
      return { ...DEFAULT_PREFERENCES };
    },
  },
});

export const {
  setPreference,
  setPreferences,
  resetPreferences,
  pushRecentColor,
} = preferencesSlice.actions;
export const preferencesReducer = preferencesSlice.reducer;
