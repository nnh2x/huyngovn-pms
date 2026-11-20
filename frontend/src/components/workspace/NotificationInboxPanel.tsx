import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  listNotificationInbox,
  markNotificationRead,
  processNotificationOutbox,
  type InAppNotification,
} from '../../api/notifications';

export function NotificationInboxPanel() {
  const { session } = useAuth();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<InAppNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const unread = rows.filter((r) => !r.readAt).length;

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await listNotificationInbox(session.token, {
        page: 1,
        limit: 20,
      });
      setRows(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load inbox');
    } finally {
      setLoading(false);
    }
  }, [session?.token]);

  useEffect(() => {
    if (!session?.token) return;
    void listNotificationInbox(session.token, { page: 1, limit: 20 })
      .then((res) => setRows(res.data))
      .catch(() => {
        /* badge optional */
      });
  }, [session?.token]);

  useEffect(() => {
    if (!open) return;
    void load();
  }, [open, load]);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent): void {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  async function onMarkRead(id: string): Promise<void> {
    if (!session?.token) return;
    try {
      const updated = await markNotificationRead(session.token, id);
      setRows((prev) => prev.map((r) => (r.id === id ? updated : r)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mark read failed');
    }
  }

  async function onSyncOutbox(): Promise<void> {
    if (!session?.token || session.portal !== 'buyer') return;
    setSyncing(true);
    setError(null);
    try {
      await processNotificationOutbox(session.token);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Outbox sync failed');
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="workspace-notify" ref={rootRef}>
      <button
        type="button"
        className="workspace-utility__bell workspace-utility__bell--active"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={
          unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'
        }
        onClick={() => setOpen((v) => !v)}
      >
        🔔
        {unread > 0 ? (
          <span className="workspace-notify__badge" aria-hidden="true">
            {unread > 9 ? '9+' : unread}
          </span>
        ) : null}
      </button>
      {open ? (
        <div
          className="workspace-notify__panel"
          role="dialog"
          aria-label="Notification inbox"
        >
          <div className="workspace-notify__head">
            <strong>Inbox</strong>
            <div className="workspace-notify__actions">
              {session?.portal === 'buyer' ? (
                <button
                  type="button"
                  className="ui-chip ui-chip--neutral"
                  disabled={syncing}
                  onClick={() => void onSyncOutbox()}
                >
                  {syncing ? 'Syncing…' : 'Sync outbox'}
                </button>
              ) : null}
              <button
                type="button"
                className="ui-chip ui-chip--neutral"
                disabled={loading}
                onClick={() => void load()}
              >
                Refresh
              </button>
            </div>
          </div>
          {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}
          {loading && rows.length === 0 ? (
            <p className="ui-muted">Loading…</p>
          ) : null}
          {!loading && rows.length === 0 ? (
            <p className="ui-muted">No notifications yet.</p>
          ) : null}
          <ul className="workspace-notify__list">
            {rows.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  className={`workspace-notify__item${row.readAt ? '' : ' workspace-notify__item--unread'}`}
                  onClick={() => {
                    if (!row.readAt) void onMarkRead(row.id);
                  }}
                >
                  <span className="workspace-notify__title">{row.title}</span>
                  <span className="workspace-notify__body">{row.body}</span>
                  <span className="workspace-notify__time">
                    {new Date(row.createdAt).toLocaleString()}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}