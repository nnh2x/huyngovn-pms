import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { navForPortal } from './nav-config';
import './shell.css';

type ApiMeta = { name: string; version: string };

export function AppShell({
  health,
  meta,
}: {
  health: string;
  meta: ApiMeta | null;
}) {
  const { session, setSession } = useAuth();
  const portal = session?.portal ?? 'buyer';
  const items = navForPortal(portal);
  const portalLabel = portal === 'buyer' ? 'Buyer portal' : 'Supplier portal';

  const groups = new Map<string, typeof items>();
  for (const item of items) {
    const g = item.group ?? '';
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g)!.push(item);
  }

  return (
    <div className="app-shell">
      <aside className="app-sidebar" aria-label="Main navigation">
        <div className="app-brand">
          <span className="app-brand__mark">PMS</span>
          <span className="app-brand__sub">Enterprise Procurement</span>
        </div>
        <span className="app-portal-pill">{portalLabel}</span>
        <nav className="app-nav">
          {Array.from(groups.entries()).map(([group, groupItems]) => (
            <div key={group || 'nav'}>
              {group ? <div className="app-nav__group">{group}</div> : null}
              {groupItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => (isActive ? 'active' : '')}
                  end
                >
                  {item.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <SidebarFooter
          sessionEmail={session?.email}
          onSignOut={() => setSession(null)}
        />
      </aside>
      <div className="app-main">
        <header className="app-topbar">
          <span className="app-topbar__portal">{portalLabel}</span>
          <span className={`app-health app-health--${health}`} role="status">
            <span className="app-health__dot" aria-hidden="true" />
            API {health}
            {meta ? ` · ${meta.name} ${meta.version}` : ''}
          </span>
        </header>
        <main className="app-content" id="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function SidebarFooter({
  sessionEmail,
  onSignOut,
}: {
  sessionEmail?: string;
  onSignOut: () => void;
}) {
  return (
    <div className="app-sidebar__footer">
      <span>{sessionEmail}</span>
      <button type="button" className="ui-btn ui-btn--ghost" onClick={onSignOut}>
        Đăng xuất
      </button>
    </div>
  );
}
