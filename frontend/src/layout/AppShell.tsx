import { useMemo, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Button, Layout, Menu, Typography } from 'antd';
import type { MenuProps } from 'antd';
import { MenuFoldOutlined, MenuUnfoldOutlined } from '@ant-design/icons';
import { useAuth } from '../context/AuthContext';
import { navForPortal } from './nav-config';
import { navIconForPath } from './nav-icons';
import { ShellStatusProvider, type ShellStatus } from './ShellStatusContext';
import './shell.css';

const { Sider, Content } = Layout;
const SIDER_WIDTH = 238;
const SIDER_COLLAPSED = 64;

type ApiMeta = { name: string; version: string };

function resolveSelectedKey(pathname: string, paths: string[]): string {
  if (pathname.startsWith('/buyer/master/')) {
    return '/buyer/master/items';
  }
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
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const portal = session?.portal ?? 'buyer';
  const items = navForPortal(portal);
  const workspaceTag =
    portal === 'buyer' ? 'BUYER WORKSPACE' : 'SUPPLIER WORKSPACE';
  const shellStatus: ShellStatus = {
    health,
    meta: meta ? { name: meta.name, version: meta.version } : null,
  };

  const groups = useMemo(() => {
    const map = new Map<string, typeof items>();
    for (const item of items) {
      const g = item.group ?? '';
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
        label: <Link to={item.to}>{item.label}</Link>,
      }));
      if (group) {
        result.push({ type: 'group', label: group, children });
      } else {
        result.push(...children);
      }
    }
    return result;
  }, [groups]);

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        width={SIDER_WIDTH}
        collapsedWidth={SIDER_COLLAPSED}
        trigger={
          collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />
        }
        className="app-shell-sider"
      >
        <div className="app-brand app-brand--antd">
          <span className="app-brand__glyph" aria-hidden="true">
            ◈
          </span>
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
      </Sider>
      <Layout>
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
        Sign out
      </Button>
    </div>
  );
}