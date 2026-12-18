import { useCallback, useEffect, useMemo, useRef } from "react";
import { Button, Dropdown, Tabs, Tooltip } from "antd";
import type { TabsProps } from "antd";
import {
  CloseOutlined,
  FullscreenExitOutlined,
  FullscreenOutlined,
  MoreOutlined,
  RedoOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n/LocaleProvider";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import {
  closeAllTabs,
  closeLeftTabs,
  closeOtherTabs,
  closeRightTabs,
  closeTab,
  moveTab,
  openTab,
  refreshActiveTab,
  setMaximize,
} from "../../store/tabsSlice";
import { matchNavItem } from "../nav-config";
import { navIconForPath } from "../nav-icons";

/**
 * Multi-tab bar — port of the template's `layout-tabbar`:
 * chrome/card/plain/brisk styles, right-click & "more" menus
 * (close / close others / left / right / all), refresh, maximize.
 * Drag-to-reorder uses native HTML5 DnD (template uses @dnd-kit).
 */
export function LayoutTabbar({ homePath }: { homePath: string }) {
  const { session } = useAuth();
  const { t } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const prefs = useAppSelector((state) => state.preferences);
  const { tabs, activeKey, isMaximize } = useAppSelector((state) => state.tabs);
  const dragFrom = useRef<number | null>(null);

  const portal = session?.portal ?? "buyer";

  /* Register a tab for the current route (template: listen route changes). */
  useEffect(() => {
    const pathname = location.pathname;
    const match = matchNavItem(portal, pathname);
    if (!match) return;
    dispatch(
      openTab({
        path: pathname,
        labelKey: match.labelKey,
        detail: pathname !== match.to,
        closable: pathname !== homePath,
      }),
    );
  }, [location.pathname, portal, homePath, dispatch]);

  /* Note: no effect navigates toward a persisted activeKey on mount —
     a reload on a deep link must stay on that route. Close actions
     navigate explicitly in the handlers below. */

  const closeAndNavigate = useCallback(
    (path: string) => {
      const index = tabs.findIndex((tab) => tab.path === path);
      const wasActive = activeKey === path;
      dispatch(closeTab(path));
      if (wasActive) {
        const next =
          tabs[index + 1] ??
          tabs[index - 1] ??
          tabs.find((tab) => !tab.closable);
        if (next && next.path !== path) navigate(next.path);
        else navigate(homePath);
      }
    },
    [tabs, activeKey, dispatch, navigate, homePath],
  );

  const menuFor = useCallback(
    (path: string) => ({
      items: [
        { key: "refresh", label: t("tabbar.refresh") },
        { key: "close", label: t("tabbar.close"), icon: <CloseOutlined /> },
        { key: "closeOthers", label: t("tabbar.closeOthers") },
        { key: "closeLeft", label: t("tabbar.closeLeft") },
        { key: "closeRight", label: t("tabbar.closeRight") },
        { key: "closeAll", label: t("tabbar.closeAll") },
      ],
      onClick: ({ key }: { key: string }) => {
        if (key === "refresh") {
          if (path !== location.pathname) navigate(path);
          dispatch(refreshActiveTab());
        } else if (key === "close") closeAndNavigate(path);
        else if (key === "closeOthers") {
          dispatch(closeOtherTabs(path));
          navigate(path);
        } else if (key === "closeLeft") dispatch(closeLeftTabs(path));
        else if (key === "closeRight") dispatch(closeRightTabs(path));
        else if (key === "closeAll") {
          dispatch(closeAllTabs(homePath));
          navigate(homePath);
        }
      },
    }),
    [t, location.pathname, navigate, dispatch, closeAndNavigate, homePath],
  );

  // Cap the visible tab strip: keep the pinned home tab and a window
  // around the active tab; the rest move to the overflow dropdown so
  // labels never squeeze into unreadable slivers (Issue: tab density).
  const MAX_VISIBLE_TABS = 8;
  const { visibleTabs, hiddenTabs } = useMemo(() => {
    if (tabs.length <= MAX_VISIBLE_TABS)
      return { visibleTabs: tabs, hiddenTabs: [] as typeof tabs };
    const current = activeKey || location.pathname;
    const activeIdx = Math.max(
      0,
      tabs.findIndex((t) => t.path === current),
    );
    const start = Math.min(activeIdx, tabs.length - MAX_VISIBLE_TABS);
    let windowTabs = tabs.slice(start, start + MAX_VISIBLE_TABS);
    if (tabs[0] && !windowTabs.some((t) => t.path === tabs[0].path)) {
      windowTabs = [tabs[0], ...windowTabs.slice(0, MAX_VISIBLE_TABS - 1)];
    }
    const hidden = tabs.filter(
      (t) => !windowTabs.some((v) => v.path === t.path),
    );
    return { visibleTabs: windowTabs, hiddenTabs: hidden };
  }, [tabs, activeKey, location.pathname]);

  const items: TabsProps["items"] = useMemo(
    () =>
      visibleTabs.map((tab, index) => {
        const label = tab.detail
          ? `${t(tab.labelKey)} · ${t("shell.detail")}`
          : t(tab.labelKey);
        return {
          key: tab.path,
          closable: tab.closable,
          label: (
            <Dropdown menu={menuFor(tab.path)} trigger={["contextMenu"]}>
              <span
                className="layout-tabbar__label"
                draggable
                onDragStart={() => {
                  dragFrom.current = index;
                }}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => {
                  if (dragFrom.current != null) {
                    dispatch(moveTab({ from: dragFrom.current, to: index }));
                    dragFrom.current = null;
                  }
                }}
              >
                {prefs.tabbarShowIcon ? (
                  <span className="layout-tabbar__icon">
                    {navIconForPath(tab.path)}
                  </span>
                ) : null}
                {label}
              </span>
            </Dropdown>
          ),
        };
      }),
    [visibleTabs, t, prefs.tabbarShowIcon, menuFor, dispatch],
  );

  if (!prefs.tabbarEnable) return null;

  const onEdit: TabsProps["onEdit"] = (key, action) => {
    if (action === "remove") closeAndNavigate(String(key));
  };

  return (
    <nav
      aria-label={t("tabbar.openPages")}
      className={`layout-tabbar layout-tabbar--${prefs.tabbarStyleType}`}
    >
      <Tabs
        size="small"
        type="editable-card"
        hideAdd
        animated={false}
        activeKey={activeKey || location.pathname}
        items={items}
        onChange={(key) => navigate(key)}
        onEdit={onEdit}
        tabBarExtraContent={{
          right: (
            <span className="layout-tabbar__actions">
              {hiddenTabs.length > 0 ? (
                <Dropdown
                  menu={{
                    items: hiddenTabs.map((tab) => ({
                      key: tab.path,
                      icon: navIconForPath(tab.path),
                      label: tab.detail
                        ? `${t(tab.labelKey)} · ${t("shell.detail")}`
                        : t(tab.labelKey),
                    })),
                    onClick: ({ key }) => navigate(key),
                  }}
                  trigger={["click"]}
                >
                  <Tooltip title={t("tabbar.overflow")}>
                    <Button
                      type="text"
                      size="small"
                      aria-label={t("tabbar.overflow")}
                      icon={<UnorderedListOutlined />}
                    >
                      {hiddenTabs.length}
                    </Button>
                  </Tooltip>
                </Dropdown>
              ) : null}
              <Tooltip title={t("tabbar.refresh")}>
                <Button
                  type="text"
                  size="small"
                  aria-label={t("tabbar.refresh")}
                  icon={<RedoOutlined rotate={270} />}
                  onClick={() => dispatch(refreshActiveTab())}
                />
              </Tooltip>
              {prefs.tabbarShowMaximize ? (
                <Tooltip
                  title={
                    isMaximize ? t("tabbar.restore") : t("tabbar.maximize")
                  }
                >
                  <Button
                    type="text"
                    size="small"
                    aria-label={
                      isMaximize ? t("tabbar.restore") : t("tabbar.maximize")
                    }
                    icon={
                      isMaximize ? (
                        <FullscreenExitOutlined />
                      ) : (
                        <FullscreenOutlined />
                      )
                    }
                    onClick={() => dispatch(setMaximize(!isMaximize))}
                  />
                </Tooltip>
              ) : null}
              {prefs.tabbarShowMore && activeKey ? (
                <Dropdown menu={menuFor(activeKey)} trigger={["click"]}>
                  <Button
                    type="text"
                    size="small"
                    aria-label={t("tabbar.more")}
                    icon={<MoreOutlined />}
                  />
                </Dropdown>
              ) : null}
            </span>
          ),
        }}
      />
    </nav>
  );
}
