import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { MessageKey } from "../i18n/messages";

/**
 * Multi-tab state — port of react-antd-admin's tabs store
 * (`src/store/tabs.ts`), adapted to Redux Toolkit.
 * `labelKey` is stored (not rendered text) so tab titles follow the
 * current UI language; `detail` marks pages below a list route.
 */
export interface TabItem {
  /** Route path (without search/hash), unique key. */
  path: string;
  labelKey: MessageKey;
  /** True when the path is a detail/edit page under `labelKey`'s list route. */
  detail: boolean;
  closable: boolean;
}

interface TabsState {
  tabs: TabItem[];
  activeKey: string;
  /** Bumped by the tabbar Refresh action to remount the routed page. */
  refreshNonce: number;
  /** Content maximize (hide shell chrome) toggled from the tabbar. */
  isMaximize: boolean;
}

export const TABS_STORAGE_KEY = "procura-tabs";

function loadTabs(): TabsState {
  const empty: TabsState = {
    tabs: [],
    activeKey: "",
    refreshNonce: 0,
    isMaximize: false,
  };
  try {
    const raw = localStorage.getItem(TABS_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as { tabs?: TabItem[]; activeKey?: string };
    if (!Array.isArray(parsed.tabs)) return empty;
    return {
      ...empty,
      tabs: parsed.tabs.filter((tab) => tab && typeof tab.path === "string"),
      activeKey: typeof parsed.activeKey === "string" ? parsed.activeKey : "",
    };
  } catch {
    return empty;
  }
}

function persist(state: TabsState) {
  try {
    localStorage.setItem(
      TABS_STORAGE_KEY,
      JSON.stringify({ tabs: state.tabs, activeKey: state.activeKey }),
    );
  } catch {
    /* private mode */
  }
}

const tabsSlice = createSlice({
  name: "tabs",
  initialState: loadTabs(),
  reducers: {
    openTab(state, action: PayloadAction<TabItem>) {
      const existing = state.tabs.find(
        (tab) => tab.path === action.payload.path,
      );
      if (existing) {
        existing.labelKey = action.payload.labelKey;
        existing.detail = action.payload.detail;
      } else {
        state.tabs.push(action.payload);
      }
      state.activeKey = action.payload.path;
      persist(state);
    },
    setActiveTab(state, action: PayloadAction<string>) {
      state.activeKey = action.payload;
      persist(state);
    },
    closeTab(state, action: PayloadAction<string>) {
      const index = state.tabs.findIndex((tab) => tab.path === action.payload);
      if (index < 0) return;
      state.tabs.splice(index, 1);
      if (state.activeKey === action.payload) {
        const next = state.tabs[index] ?? state.tabs[index - 1];
        state.activeKey = next?.path ?? "";
      }
      persist(state);
    },
    closeOtherTabs(state, action: PayloadAction<string>) {
      state.tabs = state.tabs.filter(
        (tab) => tab.path === action.payload || !tab.closable,
      );
      state.activeKey = action.payload;
      persist(state);
    },
    closeLeftTabs(state, action: PayloadAction<string>) {
      const index = state.tabs.findIndex((tab) => tab.path === action.payload);
      if (index > 0) {
        state.tabs = state.tabs.filter((tab, i) => i >= index || !tab.closable);
        if (!state.tabs.some((tab) => tab.path === state.activeKey)) {
          state.activeKey = action.payload;
        }
      }
      persist(state);
    },
    closeRightTabs(state, action: PayloadAction<string>) {
      const index = state.tabs.findIndex((tab) => tab.path === action.payload);
      if (index >= 0) {
        state.tabs = state.tabs.filter((tab, i) => i <= index || !tab.closable);
        if (!state.tabs.some((tab) => tab.path === state.activeKey)) {
          state.activeKey = action.payload;
        }
      }
      persist(state);
    },
    closeAllTabs(state, action: PayloadAction<string | undefined>) {
      state.tabs = state.tabs.filter((tab) => !tab.closable);
      state.activeKey = action.payload ?? state.tabs[0]?.path ?? "";
      persist(state);
    },
    moveTab(state, action: PayloadAction<{ from: number; to: number }>) {
      const { from, to } = action.payload;
      if (
        from === to ||
        from < 0 ||
        to < 0 ||
        from >= state.tabs.length ||
        to >= state.tabs.length
      ) {
        return;
      }
      const [moved] = state.tabs.splice(from, 1);
      state.tabs.splice(to, 0, moved);
      persist(state);
    },
    refreshActiveTab(state) {
      state.refreshNonce += 1;
    },
    setMaximize(state, action: PayloadAction<boolean>) {
      state.isMaximize = action.payload;
    },
    resetTabs() {
      try {
        localStorage.removeItem(TABS_STORAGE_KEY);
      } catch {
        /* ignore */
      }
      return { tabs: [], activeKey: "", refreshNonce: 0, isMaximize: false };
    },
  },
});

export const {
  openTab,
  setActiveTab,
  closeTab,
  closeOtherTabs,
  closeLeftTabs,
  closeRightTabs,
  closeAllTabs,
  moveTab,
  refreshActiveTab,
  setMaximize,
  resetTabs,
} = tabsSlice.actions;
export const tabsReducer = tabsSlice.reducer;
