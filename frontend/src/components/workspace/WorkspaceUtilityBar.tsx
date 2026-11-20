import { useMocks } from '../../config/features';
import { useShellStatus } from '../../layout/ShellStatusContext';
import { NotificationInboxPanel } from './NotificationInboxPanel';
import './workspace.css';

export function WorkspaceUtilityBar({ portalLabel }: { portalLabel: string }) {
  const { health, meta } = useShellStatus();

  return (
    <header className="workspace-utility" aria-label="Workspace">
      <span className="workspace-utility__crumb">{portalLabel}</span>
      <span className="workspace-utility__search" aria-hidden="true">
        Search across documents…
      </span>
      {useMocks ? (
        <span className="ui-chip ui-chip--brand">Sample data</span>
      ) : null}
      <span
        className={`workspace-utility__health workspace-utility__health--${health === 'ok' ? 'ok' : 'warn'}`}
        role="status"
      >
        <span className="workspace-utility__health-dot" aria-hidden="true" />
        API {health}
        {meta ? ` · ${meta.name}` : ''}
      </span>
      <NotificationInboxPanel />
    </header>
  );
}