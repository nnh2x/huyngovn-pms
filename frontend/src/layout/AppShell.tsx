import { useMemo, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Button, Layout, Menu, Typography } from 'antd';
import type { MenuProps } from 'antd';
import { MenuFoldOutlined, MenuUnfoldOutlined } from '@ant-design/icons';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/LocaleProvider';
import type { MessageKey } from '../i18n/messages';
import { navForPortal } from './nav-config';
import { navIconForPath } from './nav-icons';
import { ShellStatusProvider, type ShellStatus } from './ShellStatusContext';
import './shell.css';

const { Sider, Content } = Layout;
const SIDER_WIDTH = 238;
const SIDER_MIN = 200;
const SIDER_MAX = 420;
const SIDER_COLLAPSED = 64;
const SIDER_WIDTH_KEY = 'procura-sider-width';

function readSiderWidth(): number {
  if (typeof window === 'undefined') return SIDER_WIDTH;
  const saved = window.localStorage.getItem(SIDER_WIDTH_KEY);
  const raw = saved == null ? Number.NaN : Number(saved);
  if (!Number.isFinite(raw)) return SIDER_WIDTH;
  return Math.min(SIDER_MAX, Math.max(SIDER_MIN, raw));
}

type ApiMeta = { name: string; version: string };

function resolveSelectedKey(pathname: string, paths: string[]): string {
  const byLength = [...paths].sort((a, b) => b.length - a.length);
  for (const path of byLength) {
    if (pathname === path || pathname.startsWith(`${path}/`)) {
      return path;
    }
  }
  return pathname;
}

export function AppShell({
  health,
  meta,
}: {
  health: string;
  meta: ApiMeta | null;
}) {
  const { session, setSession } = useAuth();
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
  const [siderWidth, setSiderWidth] = useState(readSiderWidth);
  const [resizing, setResizing] = useState(false);
  const widthRef = useRef(siderWidth);
  const dragRef = useRef<{ startX: number; startW: number } | null>(null);

  function applySiderWidth(next: number): void {
    const width = Math.min(SIDER_MAX, Math.max(SIDER_MIN, next));
    widthRef.current = width;
    setSiderWidth(width);
  }

  function persistSiderWidth(): void {
    window.localStorage.setItem(SIDER_WIDTH_KEY, String(widthRef.current));
  }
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
      const g = item.groupKey ?? '';
      if (!map.has(g)) map.set(g, []);
      map.get(g)!.push(item);
    }
    return map;
  }, [items]);

  const paths = useMemo(() => items.map((i) => i.to), [items]);
  const selectedKey = resolveSelectedKey(location.pathname, paths);

  const menuItems = useMemo((): MenuProps['items'] => {
    const result: MenuProps['items'] = [];
    for (const [group, groupItems] of groups) {
      const children = groupItems.map((item) => ({
        key: item.to,
        icon: navIconForPath(item.to),
        label: <Link to={item.to}>{t(item.labelKey)}</Link>,
      }));
      if (group) {
        result.push({ type: 'group', label: t(group), children });
      } else {
        result.push(...children);
      }
    }
    return result;
  }, [groups, t]);

  return (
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
        trigger={
          collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />
        }
        className="app-shell-sider"
      >
        <div className="app-brand app-brand--antd">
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
          items={menuItems}
          className="app-shell-menu"
        />
        <SidebarFooter
          collapsed={collapsed}
          sessionEmail={session?.email}
          onSignOut={() => setSession(null)}
        />
        {!narrow && !collapsed ? (
          <div
            className={`app-shell-resizer${resizing ? ' is-dragging' : ''}`}
            role="separator"
            aria-orientation="vertical"
            aria-label={t('shell.resize')}
            aria-valuemin={SIDER_MIN}
            aria-valuemax={SIDER_MAX}
            aria-valuenow={siderWidth}
            tabIndex={0}
            onPointerDown={(event) => {
              event.preventDefault();
              event.currentTarget.setPointerCapture(event.pointerId);
              dragRef.current = {
                startX: event.clientX,
                startW: widthRef.current,
              };
              setResizing(true);
            }}
            onPointerMove={(event) => {
              const drag = dragRef.current;
              if (!drag) return;
              applySiderWidth(drag.startW + event.clientX - drag.startX);
            }}
            onPointerUp={() => {
              if (!dragRef.current) return;
              dragRef.current = null;
              setResizing(false);
              persistSiderWidth();
            }}
            onKeyDown={(event) => {
              if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
              event.preventDefault();
              applySiderWidth(
                widthRef.current + (event.key === 'ArrowRight' ? 16 : -16),
              );
            }}
            onKeyUp={(event) => {
              if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                persistSiderWidth();
              }
            }}
          />
        ) : null}
      </Sider>
      <Layout className="app-shell-main">
        <Content
          id="main-content"
          className={`app-content app-content--${portal} app-content--antd`}
        >
          <ShellStatusProvider value={shellStatus}>
            <Outlet />
          </ShellStatusProvider>
        </Content>
      </Layout>
    </Layout>
  );
}

function SidebarFooter({
  collapsed,
  sessionEmail,
  onSignOut,
}: {
  collapsed: boolean;
  sessionEmail?: string;
  onSignOut: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="app-sidebar__footer app-sidebar__footer--antd">
      {!collapsed && sessionEmail ? (
        <Typography.Text
          className="app-sidebar__email"
          ellipsis
          title={sessionEmail}
        >
          {sessionEmail}
        </Typography.Text>
      ) : null}
      <Button type="default" size="small" block onClick={onSignOut}>
        {t('shell.signOut')}
      </Button>
    </div>
  );
}