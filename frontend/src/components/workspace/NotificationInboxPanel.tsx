import {
  useNotificationsApi,
  type InAppNotification,
} from '../../api/notifications';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Badge, Button, List, Space, Typography } from 'antd';
import { BellOutlined } from '@ant-design/icons';
import { useAuth } from '../../context/AuthContext';

import './workspace.css';

export function NotificationInboxPanel() {
  const { listNotificationInbox, markNotificationRead, processNotificationOutbox } = useNotificationsApi();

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
      const res = await listNotificationInbox({
        page: 1,
        limit: 20,
      });
      setRows(res.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load inbox');
    } finally {
      setLoading(false);
    }
  }, [session?.token]);

  useEffect(() => {
    if (!session?.token) return;
    void listNotificationInbox({ page: 1, limit: 20 })
      .then((res) => setRows(res.data ?? []))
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
      const updated = await markNotificationRead(id);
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
      await processNotificationOutbox();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Outbox sync failed');
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="workspace-notify" ref={rootRef}>
      <Badge count={unread} size="small" offset={[-2, 2]}>
        <Button
          type="text"
          icon={<BellOutlined />}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label={
            unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'
          }
          onClick={() => setOpen((v) => !v)}
        />
      </Badge>
      {open ? (
        <div
          className="workspace-notify__panel"
          role="dialog"
          aria-label="Notification inbox"
        >
          <div className="workspace-notify__head">
            <strong>Inbox</strong>
            <Space size="small" className="workspace-notify__actions">
              {session?.portal === 'buyer' ? (
                <Button
                  size="small"
                  loading={syncing}
                  onClick={() => void onSyncOutbox()}
                >
                  Sync outbox
                </Button>
              ) : null}
              <Button size="small" loading={loading} onClick={() => void load()}>
                Refresh
              </Button>
            </Space>
          </div>
          {error ? (
            <Alert
              type="error"
              message={error}
              showIcon
              style={{ marginBottom: 8 }}
            />
          ) : null}
          <List
            loading={loading && rows.length === 0}
            locale={{ emptyText: 'No notifications yet.' }}
            dataSource={rows}
            renderItem={(row) => (
              <List.Item
                className={
                  row.readAt ? '' : 'workspace-notify__item--unread'
                }
              >
                <button
                  type="button"
                  className="workspace-notify__item"
                  onClick={() => {
                    if (!row.readAt) void onMarkRead(row.id);
                  }}
                >
                  <Typography.Text strong className="workspace-notify__title">
                    {row.title}
                  </Typography.Text>
                  <Typography.Paragraph
                    type="secondary"
                    className="workspace-notify__body"
                    style={{ marginBottom: 4 }}
                  >
                    {row.body}
                  </Typography.Paragraph>
                  <Typography.Text
                    type="secondary"
                    className="workspace-notify__time"
                  >
                    {new Date(row.createdAt).toLocaleString()}
                  </Typography.Text>
                </button>
              </List.Item>
            )}
          />
        </div>
      ) : null}
    </div>
  );
}