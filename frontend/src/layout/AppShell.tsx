import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { navForPortal } from './nav-config';
import { ShellStatusProvider, type ShellStatus } from './ShellStatusContext';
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
  const workspaceTag =
    portal === 'buyer' ? 'BUYER WORKSPACE' : 'SUPPLIER WORKSPACE';
  const shellStatus: ShellStatus = {
    health,
    meta: meta ? { name: meta.name, version: meta.version } : null,
  };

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
          <span className="app-brand__glyph" aria-hidden="true">
            ◈
          </span>
          <div className="app-brand__text">
            <span className="app-brand__name">procura</span>
            <span className="app-brand__workspace">{workspaceTag}</span>
          </div>
        </div>
        <nav className="app-nav" aria-label="Workspace">
          {Array.from(groups.entries()).map(([group, groupItems]) => (
            <div key={group || 'nav'}>
              {group ? <div className="app-nav__group">{group}</div> : null}
              {groupItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    isActive ? 'app-nav__link active' : 'app-nav__link'
                  }
                >
                  {item.icon ? (
                    <span className="app-nav__icon" aria-hidden="true">
                      {item.icon}
                    </span>
                  ) : null}
                  <span>{item.label}</span>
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
        <main
          className={`app-content app-content--${portal}`}
          id="main-content"
        >
          <ShellStatusProvider value={shellStatus}>
            <Outlet />
          </ShellStatusProvider>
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
      <button type="button" className="app-sidebar__signout" onClick={onSignOut}>
        Sign out
      </button>
    </div>
  );
}
