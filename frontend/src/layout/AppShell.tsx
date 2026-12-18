import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import {
  Badge,
  Breadcrumb,
  Button,
  FloatButton,
  Layout,
  Menu,
  Tooltip,
  Watermark,
} from "antd";
import type { MenuProps } from "antd";
import {
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  RocketOutlined,
} from "@ant-design/icons";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../i18n/LocaleProvider";
import type { MessageKey } from "../i18n/messages";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { API_TAG_TYPES, baseApi } from "../api/baseApi";
import { setPreference } from "../store/preferencesSlice";
import { useTheme } from "../theme/ThemeProvider";
import { GlobalHeader } from "./GlobalHeader";
import { useGetCompanyProfileQuery } from "../api/company-profile";
import { useInformationSurveyApi } from "../api/information-survey";
import { LayoutTabbar } from "./layout-tabbar/LayoutTabbar";
import {
  MASTER_NAV_ITEMS,
  groupKeyForPath,
  matchNavItem,
  navForPortal,
  navGroupsForPortal,
  searchableNavForPortal,
  type NavGroup,
  type NavItem,
} from "./nav-config";
import { navIconForPath } from "./nav-icons";
import { ShellStatusProvider, type ShellStatus } from "./ShellStatusContext";
import "./shell.css";

const { Sider } = Layout;
const SIDER_COLLAPSED_FALLBACK = 60;
const SIDER_MIN_WIDTH = 200;
const SIDER_MAX_WIDTH = 320;
const MASTER_MENU_KEY = "/buyer/master";

function resolveSelectedKey(pathname: string, paths: string[]): string {
  const byLength = [...paths].sort((a, b) => b.length - a.length);
  for (const path of byLength) {
    if (pathname === path || pathname.startsWith(`${path}/`)) return path;
  }
  return pathname;
}

function Brand({
  collapsed,
  portal,
  brandName,
}: {
  collapsed?: boolean;
  portal: "buyer" | "supplier";
  brandName: string;
}) {
  return (
    <div className={`app-brand app-brand--antd app-brand--${portal}`}>
      <span className="app-brand__mark" aria-hidden="true">
        P
      </span>
      {!collapsed ? (
        <div className="app-brand__text">
          <span>{brandName}</span>
        </div>
      ) : null}
    </div>
  );
}

function BreadcrumbTrail({ portal }: { portal: "buyer" | "supplier" }) {
  const { t } = useI18n();
  const location = useLocation();
  const searchableItems = useMemo(
    () => searchableNavForPortal(portal),
    [portal],
  );

  const crumbs = useMemo(() => {
    const home = searchableItems[0];
    const match = matchNavItem(portal, location.pathname);
    const trail: { title: ReactNode }[] = [];
    if (home)
      trail.push({ title: <Link to={home.to}>{t(home.labelKey)}</Link> });
    if (match && match.to.startsWith("/buyer/master/")) {
      trail.push({
        title: <Link to="/buyer/master/items">{t("nav.group.master")}</Link>,
      });
    }
    if (match && match.to !== home?.to) {
      trail.push({ title: <Link to={match.to}>{t(match.labelKey)}</Link> });
    }
    if (match && location.pathname !== match.to) {
      trail.push({ title: t("shell.detail") });
    }
    return trail;
  }, [searchableItems, location.pathname, t, portal]);

  return <Breadcrumb items={crumbs} />;
}

function navLabelWithBadge(
  item: NavItem,
  t: (key: MessageKey) => string,
  pendingAssignments: number,
) {
  return (
    <Link to={item.to}>
      {t(item.labelKey)}
      {item.badge === "pendingAssignments" && pendingAssignments > 0 ? (
        <Badge
          count={pendingAssignments}
          size="small"
          style={{ marginLeft: 6 }}
        />
      ) : null}
    </Link>
  );
}

function flatGroupItems(
  group: NavGroup,
  t: (key: MessageKey) => string,
  pendingAssignments = 0,
): MenuProps["items"] {
  return group.items.map((item) => ({
    key: item.to,
    icon: navIconForPath(item.to),
    label: navLabelWithBadge(item, t, pendingAssignments),
  }));
}

/**
 * Application shell — port of the template's container-layout with its four
 * navigation styles (side / top / two-column / mixed), driven by the
 * preferences store. Business routes render through the same Outlet in
 * every mode; only the chrome around them changes.
 */
export function AppShell({
  health,
  meta,
}: {
  health: string;
  meta: { name: string; version: string } | null;
}) {
  const { session } = useAuth();
  const informationApi = useInformationSurveyApi();
  const [pendingAssignments, setPendingAssignments] = useState(0);
  const portal = session?.portal ?? "buyer";
  const { data: companyProfile } = useGetCompanyProfileQuery(undefined, {
    skip: portal !== "buyer" || !session?.token,
  });
  const { t } = useI18n();
  const location = useLocation();
  const dispatch = useAppDispatch();
  useEffect(() => {
    if (!session?.token) return;
    let cancelled = false;
    void informationApi
      .getMyAssignmentCounts()
      .then((counts) => {
        if (!cancelled) setPendingAssignments(counts.totalPending ?? 0);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.token, location.pathname]);
  const prefs = useAppSelector((state) => state.preferences);
  const { refreshNonce, isMaximize } = useAppSelector((state) => state.tabs);
  // Tabbar Refresh: invalidate every API tag so the remounting page
  // actually refetches (the cache otherwise serves data <60s old).
  const prevRefreshNonceRef = useRef(refreshNonce);
  useEffect(() => {
    if (prevRefreshNonceRef.current === refreshNonce) return;
    prevRefreshNonceRef.current = refreshNonce;
    dispatch(
      baseApi.util.invalidateTags(
        API_TAG_TYPES.map((type) => ({ type }) as never),
      ),
    );
  }, [refreshNonce, dispatch]);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const shellRootClass = `app-shell-root app-shell-root--${portal}`;
  const homePath =
    portal === "buyer" ? "/buyer/dashboard" : "/supplier/dashboard";
  const brandName =
    portal === "buyer" ? companyProfile?.legalName || "procura" : "procura";
  const workspaceTag =
    portal === "buyer"
      ? t("shell.buyerWorkspace")
      : t("shell.supplierWorkspace");
  const shellStatus: ShellStatus = {
    health,
    meta: meta ? { name: meta.name, version: meta.version } : null,
  };

  const style = prefs.navigationStyle;
  const isTop = style === "top";
  const isTwoColumn = style === "two-column";
  const isMixed = style === "mixed";
  const hasSider = !isTop;

  const [collapsed, setCollapsed] = useState<boolean>(prefs.sidebarCollapsed);
  const [narrow, setNarrow] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 991px)").matches,
  );
  const [resizing, setResizing] = useState(false);
  const [openKeys, setOpenKeys] = useState<string[]>([]);
  const [selectedGroupKey, setSelectedGroupKey] = useState<string>(() =>
    groupKeyForPath(portal, location.pathname),
  );

  /* Keep the local collapse toggle in sync when changed in Preferences. */
  useEffect(() => {
    setCollapsed(prefs.sidebarCollapsed);
  }, [prefs.sidebarCollapsed]);

  useEffect(() => {
    if (narrow) setCollapsed(true);
  }, [location.pathname, narrow]);

  /* The sider group follows the route in two-column / mixed modes. */
  useEffect(() => {
    setSelectedGroupKey(groupKeyForPath(portal, location.pathname));
  }, [location.pathname, portal, style]);

  const groups = useMemo(() => navGroupsForPortal(portal), [portal]);
  const activeGroup =
    groups.find((group) => group.key === selectedGroupKey) ?? groups[0];

  const items = useMemo(() => navForPortal(portal), [portal]);
  const paths = useMemo(
    () => [
      ...items.map((item) => item.to),
      ...MASTER_NAV_ITEMS.map((item) => item.to),
    ],
    [items],
  );
  const selectedKey = resolveSelectedKey(location.pathname, paths);

  /* Dynamic document title (template: enableDynamicTitle). */
  useEffect(() => {
    if (!prefs.enableDynamicTitle) return;
    const match = matchNavItem(portal, location.pathname);
    if (match) {
      const suffix =
        location.pathname !== match.to ? ` · ${t("shell.detail")}` : "";
      document.title = `${t(match.labelKey)}${suffix} · Procura`;
    }
  }, [prefs.enableDynamicTitle, portal, location.pathname, t]);

  /* Side-mode grouped menu (master data stays a submenu, as before). */
  const sideMenuItems = useMemo((): MenuProps["items"] => {
    const byGroup = new Map<MessageKey | "", NavItem[]>();
    for (const item of items) {
      const group = item.groupKey ?? "";
      if (!byGroup.has(group)) byGroup.set(group, []);
      byGroup.get(group)!.push(item);
    }
    const result: MenuProps["items"] = [];
    for (const [group, groupItems] of byGroup) {
      const integrationItem = groupItems.find(
        (item) => item.to === "/buyer/master/integration",
      );
      if (integrationItem) {
        result.push({
          key: "/buyer/master/integration",
          icon: navIconForPath("/buyer/master/integration"),
          label: t(integrationItem.labelKey),
          children: MASTER_NAV_ITEMS.filter(
            (sub) => sub.sectionKey === "nav.group.integration",
          ).map((sub) => ({
            key: sub.to,
            icon: navIconForPath(sub.to),
            label: <Link to={sub.to}>{t(sub.labelKey)}</Link>,
          })),
        });
        continue;
      }
      const masterItem = groupItems.find((item) => item.to === MASTER_MENU_KEY);
      if (masterItem) {
        result.push({
          key: MASTER_MENU_KEY,
          icon: navIconForPath(MASTER_MENU_KEY),
          label: t(masterItem.labelKey),
          children: [
            ...MASTER_NAV_ITEMS.filter((sub) => !sub.sectionKey).map((sub) => ({
              key: sub.to,
              icon: navIconForPath(sub.to),
              label: <Link to={sub.to}>{t(sub.labelKey)}</Link>,
            })),
            {
              key: "/buyer/master/procurement-terms",
              icon: navIconForPath("/buyer/master/payment-terms"),
              label: t("nav.group.procurementTerms"),
              children: MASTER_NAV_ITEMS.filter(
                (sub) => sub.sectionKey === "nav.group.procurementTerms",
              ).map((sub) => ({
                key: sub.to,
                icon: navIconForPath(sub.to),
                label: <Link to={sub.to}>{t(sub.labelKey)}</Link>,
              })),
            },
          ],
        });
        continue;
      }
      const children = groupItems.map((item) => ({
        key: item.to,
        icon: navIconForPath(item.to),
        label: navLabelWithBadge(item, t, pendingAssignments),
      }));
      if (group) result.push({ type: "group", label: t(group), children });
      else result.push(...children);
    }
    return result;
  }, [items, t, pendingAssignments]);

  useEffect(() => {
    if (location.pathname.startsWith(`${MASTER_MENU_KEY}/`)) {
      const section = MASTER_NAV_ITEMS.find(
        (item) =>
          item.sectionKey &&
          (location.pathname === item.to ||
            location.pathname.startsWith(`${item.to}/`)),
      );
      const keysToAdd = section
        ? section.sectionKey === "nav.group.integration"
          ? ["/buyer/master/integration"]
          : [MASTER_MENU_KEY, "/buyer/master/procurement-terms"]
        : [MASTER_MENU_KEY];
      setOpenKeys((prev) => {
        const missing = keysToAdd.filter((key) => !prev.includes(key));
        return missing.length ? [...prev, ...missing] : prev;
      });
    }
  }, [location.pathname]);

  const onOpenChange = (keys: string[]) => {
    if (!prefs.accordion) {
      setOpenKeys(keys);
      return;
    }
    const latestOpen = keys.find((key) => !openKeys.includes(key));
    setOpenKeys(
      latestOpen
        ? [
            latestOpen,
            ...keys.filter(
              (key) => key !== latestOpen && key === MASTER_MENU_KEY,
            ),
          ]
        : keys,
    );
  };

  const toggleCollapsed = (value: boolean) => {
    setCollapsed(value);
    dispatch(setPreference({ key: "sidebarCollapsed", value }));
  };

  /* Template behaviour: the sidebar follows a dark app theme; otherwise
     it uses the user's sidebar theme preference (light by default). */
  const { isDark } = useTheme();
  const effectiveSidebarTheme = isDark ? "dark" : prefs.sidebarTheme;
  const siderThemeClass = `app-shell-sider--${effectiveSidebarTheme}`;
  const siderCollapsedWidth = narrow
    ? 0
    : prefs.sideCollapsedWidth || SIDER_COLLAPSED_FALLBACK;
  const headerDarkSurface =
    (isTop || isMixed) && effectiveSidebarTheme === "dark";

  const toggleButton = (
    <Tooltip title={collapsed ? t("shell.expand") : t("shell.collapse")}>
      <Button
        type="text"
        aria-label={collapsed ? t("shell.expand") : t("shell.collapse")}
        icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
        onClick={() => toggleCollapsed(!collapsed)}
      />
    </Tooltip>
  );

  /* Replay the enter animation only on real navigation — a tab Refresh
     remounts the same page (refreshNonce bump) and must not flash/fade. */
  const prevPathnameRef = useRef(location.pathname);
  const pathnameChanged = prevPathnameRef.current !== location.pathname;
  useEffect(() => {
    prevPathnameRef.current = location.pathname;
  }, [location.pathname]);

  const transitionClass =
    prefs.transitionEnable && pathnameChanged
      ? `page-transition page-transition--${prefs.transitionName}`
      : "";

  const footerNode = prefs.enableFooter ? (
    <footer className="app-shell-footer">
      <span>{t("footer.copyright")}</span>
      <span className="app-shell-footer__meta">
        {meta ? `${meta.name} ${meta.version}` : portal}
      </span>
    </footer>
  ) : null;

  const contentColumn = (
    <>
      <LayoutTabbar homePath={homePath} />
      <div className="app-shell-scroll" ref={scrollRef}>
        <Layout.Content
          id="main-content"
          className={`app-content app-content--${portal} app-content--antd`}
        >
          <div
            key={`${location.pathname}#${refreshNonce}`}
            className={`app-content__page ${transitionClass}`}
          >
            <Outlet />
          </div>
          {!prefs.fixedFooter ? footerNode : null}
        </Layout.Content>
      </div>
      {prefs.fixedFooter ? footerNode : null}
      {prefs.enableBackTopButton ? (
        <FloatButton.BackTop
          icon={<RocketOutlined />}
          target={() =>
            document.getElementById("main-content") ??
            scrollRef.current ??
            document
          }
        />
      ) : null}
    </>
  );

  const resizer =
    !collapsed && !narrow && style === "side" ? (
      <div
        className="app-shell-resizer"
        role="separator"
        aria-orientation="vertical"
        aria-label={t("shell.resize")}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          setResizing(true);
          const sider =
            event.currentTarget.closest<HTMLElement>(".ant-layout-sider");
          let lastWidth = prefs.sidebarWidth;
          const onMove = (ev: PointerEvent) => {
            lastWidth = Math.min(
              SIDER_MAX_WIDTH,
              Math.max(SIDER_MIN_WIDTH, ev.clientX),
            );
            if (sider) sider.style.width = `${lastWidth}px`;
          };
          const onUp = () => {
            window.removeEventListener("pointermove", onMove);
            dispatch(setPreference({ key: "sidebarWidth", value: lastWidth }));
            setResizing(false);
          };
          window.addEventListener("pointermove", onMove, { passive: true });
          window.addEventListener("pointerup", onUp, { once: true });
          window.addEventListener("pointercancel", onUp, { once: true });
        }}
      />
    ) : null;

  const siderProps = {
    collapsible: true,
    breakpoint: "lg" as const,
    collapsed,
    onCollapse: toggleCollapsed,
    onBreakpoint: (broken: boolean) => {
      setNarrow(broken);
      if (broken) setCollapsed(true);
    },
    width: prefs.sidebarWidth,
    collapsedWidth: siderCollapsedWidth,
    trigger: null,
  };

  const groupMenu = (group: NavGroup | undefined) => (
    <Menu
      theme={effectiveSidebarTheme}
      mode="inline"
      selectedKeys={[selectedKey]}
      items={group ? flatGroupItems(group, t, pendingAssignments) : []}
      className="app-shell-menu"
    />
  );

  const horizontalGroupMenu = (mode: "top" | "mixed") => (
    <Menu
      mode="horizontal"
      theme={headerDarkSurface ? "dark" : effectiveSidebarTheme}
      selectedKeys={mode === "mixed" ? [activeGroup?.key ?? ""] : [selectedKey]}
      className="app-shell-top-menu"
      items={groups.map((group) => ({
        key: group.key,
        icon: navIconForPath(group.iconPath),
        label: t(group.labelKey),
        ...(mode === "top"
          ? { children: flatGroupItems(group, t, pendingAssignments) }
          : {}),
      }))}
      onClick={({ key }) => {
        if (mode === "mixed") setSelectedGroupKey(key);
      }}
    />
  );

  let shell: ReactNode;

  if (isMaximize) {
    shell = (
      <Layout className={`${shellRootClass} app-shell-root--column`}>
        <Layout className="app-shell-column">{contentColumn}</Layout>
      </Layout>
    );
  } else if (isTop) {
    shell = (
      <Layout className={`${shellRootClass} app-shell-root--column`}>
        <Layout className="app-shell-column">
          <GlobalHeader darkSurface={headerDarkSurface}>
            <span className="global-header__top-start">
              <Brand portal={portal} brandName={brandName} />
              {horizontalGroupMenu("top")}
            </span>
          </GlobalHeader>
          {contentColumn}
        </Layout>
      </Layout>
    );
  } else if (isTwoColumn) {
    shell = (
      <Layout className={`${shellRootClass}${resizing ? " is-resizing" : ""}`}>
        <div className={`app-rail app-rail--${effectiveSidebarTheme}`}>
          <Brand collapsed portal={portal} brandName={brandName} />
          <nav className="app-rail__groups" aria-label={workspaceTag}>
            {groups.map((group) => (
              <button
                key={group.key}
                type="button"
                className={`app-rail__item${group.key === activeGroup?.key ? " is-active" : ""}`}
                aria-pressed={group.key === activeGroup?.key}
                onClick={() => setSelectedGroupKey(group.key)}
              >
                <span className="app-rail__icon">
                  {navIconForPath(group.iconPath)}
                </span>
                <span className="app-rail__label">{t(group.labelKey)}</span>
              </button>
            ))}
          </nav>
        </div>
        {hasSider ? (
          <Sider
            {...siderProps}
            className={`app-shell-sider ${siderThemeClass} app-shell-sider--second`}
          >
            <div className="app-shell-sider__group-title">
              {activeGroup ? t(activeGroup.labelKey) : workspaceTag}
            </div>
            {groupMenu(activeGroup)}
          </Sider>
        ) : null}
        <Layout className="app-shell-column">
          <GlobalHeader darkSurface={false}>
            <span className="global-header__start-row">
              {toggleButton}
              <BreadcrumbTrail portal={portal} />
            </span>
          </GlobalHeader>
          {contentColumn}
        </Layout>
      </Layout>
    );
  } else if (isMixed) {
    shell = (
      <Layout className={`${shellRootClass} app-shell-root--column`}>
        <Layout className="app-shell-column">
          <GlobalHeader darkSurface={headerDarkSurface}>
            <span className="global-header__top-start">
              <Brand portal={portal} brandName={brandName} />
              {horizontalGroupMenu("mixed")}
            </span>
          </GlobalHeader>
          <Layout className="app-shell-row">
            <Sider
              {...siderProps}
              className={`app-shell-sider ${siderThemeClass}`}
            >
              <div className="app-shell-sider__group-title">
                {activeGroup ? t(activeGroup.labelKey) : workspaceTag}
              </div>
              {groupMenu(activeGroup)}
              <div className="app-shell-sider__footer">{toggleButton}</div>
            </Sider>
            <Layout className="app-shell-column">{contentColumn}</Layout>
          </Layout>
        </Layout>
      </Layout>
    );
  } else {
    /* side (default) */
    shell = (
      <Layout className={`${shellRootClass}${resizing ? " is-resizing" : ""}`}>
        <Sider {...siderProps} className={`app-shell-sider ${siderThemeClass}`}>
          <Brand collapsed={collapsed} portal={portal} brandName={brandName} />
          <Menu
            theme={effectiveSidebarTheme}
            mode="inline"
            selectedKeys={[selectedKey]}
            openKeys={openKeys}
            onOpenChange={onOpenChange}
            items={sideMenuItems}
            className="app-shell-menu"
          />
          {resizer}
        </Sider>
        <Layout className="app-shell-column">
          <GlobalHeader>
            <span className="global-header__start-row">
              {toggleButton}
              <BreadcrumbTrail portal={portal} />
            </span>
          </GlobalHeader>
          {contentColumn}
        </Layout>
      </Layout>
    );
  }

  return (
    <ShellStatusProvider value={shellStatus}>
      <a className="skip-link" href="#main-content">
        {t("shell.skipToContent")}
      </a>
      {prefs.watermark ? (
        <Watermark content={prefs.watermarkContent || "procura"}>
          {shell}
        </Watermark>
      ) : (
        shell
      )}
    </ShellStatusProvider>
  );
}
