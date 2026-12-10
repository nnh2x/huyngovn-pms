import { useEffect, useMemo, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Layout, Menu } from 'antd';
import type { MenuProps } from 'antd';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleProvider';
import type { MessageKey } from '../i18n/messages';
import { GlobalHeader } from './GlobalHeader';
import { MASTER_NAV_ITEMS, navForPortal } from './nav-config';
import { navIconForPath } from './nav-icons';
import { ShellStatusProvider, type ShellStatus } from './ShellStatusContext';
import './shell.css';

const { Sider } = Layout;
const SIDER_WIDTH = 232;
const SIDER_COLLAPSED = 60;
const SIDER_MIN_WIDTH = 200;
const SIDER_MAX_WIDTH = 320;
const MASTER_MENU_KEY = '/buyer/master';

function resolveSelectedKey(pathname: string, paths: string[]): string {
  const byLength = [...paths].sort((a, b) => b.length - a.length);
  for (const path of byLength) {
    if (pathname === path || pathname.startsWith(`${path}/`)) return path;
  }
  return pathname;
}

export function AppShell({
  health,
  meta,
}: {
  health: string;
  meta: { name: string; version: string } | null;
}) {
  const { session } = useAuth();
  const { t } = useI18n();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(max-width: 991px)').matches
      : false,
  );
  const [narrow, setNarrow] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(max-width: 991px)').matches
      : false,
  );
  const [siderWidth, setSiderWidth] = useState(SIDER_WIDTH);
  const [resizing, setResizing] = useState(false);
  const portal = session?.portal ?? 'buyer';
  const items = navForPortal(portal);
  const workspaceTag =
    portal === 'buyer' ? t('shell.buyerWorkspace') : t('shell.supplierWorkspace');
  const shellStatus: ShellStatus = {
    health,
    meta: meta ? { name: meta.name, version: meta.version } : null,
  };

  const groups = useMemo(() => {
    const map = new Map<MessageKey | '', typeof items>();
    for (const item of items) {
      const group = item.groupKey ?? '';
      if (!map.has(group)) map.set(group, []);
      map.get(group)!.push(item);
    }
    return map;
  }, [items]);

  const paths = useMemo(
    () => [...items.map((item) => item.to), ...MASTER_NAV_ITEMS.map((item) => item.to)],
    [items],
  );
  const selectedKey = resolveSelectedKey(location.pathname, paths);

  const [openKeys, setOpenKeys] = useState<string[]>([]);
  useEffect(() => {
    if (location.pathname.startsWith(`${MASTER_MENU_KEY}/`)) {
      setOpenKeys((prev) =>
        prev.includes(MASTER_MENU_KEY) ? prev : [...prev, MASTER_MENU_KEY],
      );
    }
  }, [location.pathname]);

  useEffect(() => {
    if (narrow) setCollapsed(true);
  }, [location.pathname, narrow]);

  const menuItems = useMemo((): MenuProps['items'] => {
    const result: MenuProps['items'] = [];
    for (const [group, groupItems] of groups) {
      const masterItem = groupItems.find((item) => item.to === MASTER_MENU_KEY);
      if (masterItem) {
        result.push({
          key: MASTER_MENU_KEY,
          icon: navIconForPath(MASTER_MENU_KEY),
          label: t(masterItem.labelKey),
          children: MASTER_NAV_ITEMS.map((sub) => ({
            key: sub.to,
            icon: navIconForPath(sub.to),
            label: <Link to={sub.to}>{t(sub.labelKey)}</Link>,
          })),
        });
        continue;
      }
      const children = groupItems.map((item) => ({
        key: item.to,
        icon: navIconForPath(item.to),
        label: <Link to={item.to}>{t(item.labelKey)}</Link>,
      }));
      if (group) result.push({ type: 'group', label: t(group), children });
      else result.push(...children);
    }
    return result;
  }, [groups, t]);

  return (
    <ShellStatusProvider value={shellStatus}>
      <a className="skip-link" href="#main-content">
        {t('shell.skipToContent')}
      </a>
      <Layout className={`app-shell-root${resizing ? ' is-resizing' : ''}`}>
        <Sider
          collapsible
          breakpoint="lg"
          collapsed={collapsed}
          onCollapse={setCollapsed}
          onBreakpoint={(broken) => {
            setNarrow(broken);
            if (broken) setCollapsed(true);
          }}
          width={siderWidth}
          collapsedWidth={narrow ? 0 : SIDER_COLLAPSED}
          trigger={null}
          className="app-shell-sider"
        >
          <div className="app-brand app-brand--antd">
            <span className="app-brand__mark" aria-hidden="true">P</span>
            {!collapsed ? (
              <div className="app-brand__text">
                <span className="app-brand__name">procura</span>
                <span className="app-brand__workspace">{workspaceTag}</span>
              </div>
            ) : null}
          </div>
          <Menu
            theme="dark"
            mode="inline"
            selectedKeys={[selectedKey]}
            openKeys={openKeys}
            onOpenChange={setOpenKeys}
            items={menuItems}
            className="app-shell-menu"
          />
          {!collapsed && !narrow ? (
            <div
              className="app-shell-resizer"
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize sidebar"
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                setResizing(true);
                // DOM-direct resize while dragging (no per-move re-render
                // of the whole shell/menu); commit state on release.
                const sider = event.currentTarget.closest<HTMLElement>(
                  '.ant-layout-sider',
                );
                let lastWidth = siderWidth;
                const onMove = (ev: PointerEvent) => {
                  lastWidth = Math.min(
                    SIDER_MAX_WIDTH,
                    Math.max(SIDER_MIN_WIDTH, ev.clientX),
                  );
                  if (sider) sider.style.width = `${lastWidth}px`;
                };
                const onUp = () => {
                  window.removeEventListener('pointermove', onMove);
                  setSiderWidth(lastWidth);
                  setResizing(false);
                };
                window.addEventListener('pointermove', onMove, {
                  passive: true,
                });
                window.addEventListener('pointerup', onUp, { once: true });
                window.addEventListener('pointercancel', onUp, {
                  once: true,
                });
              }}
            />
          ) : null}
        </Sider>
        <Layout className="app-shell-column">
          <GlobalHeader
            collapsed={collapsed}
            onToggle={() => setCollapsed((value) => !value)}
          />
          <div className="app-shell-scroll">
            <Layout.Content
              id="main-content"
              className={`app-content app-content--${portal} app-content--antd`}
            >
              <Outlet />
            </Layout.Content>
          </div>
        </Layout>
      </Layout>
    </ShellStatusProvider>
  );
}
