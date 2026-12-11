import {
  useNotificationsApi,
  type InAppNotification,
} from '../../api/notifications';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { UIEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Badge, Button, Input, List, Space, Typography } from 'antd';
import { BellOutlined } from '@ant-design/icons';
import { useAuth } from '../../context/AuthContext';

import './workspace.css';

export function NotificationInboxPanel() {
  const { listNotificationInbox, markNotificationRead, processNotificationOutbox } = useNotificationsApi();

  const { session } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<InAppNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);
  const requestRef = useRef(0);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const unread = rows.filter((r) => !r.readAt).length;

  const load = useCallback(async (nextPage = 1, append = false, term = search) => {
    if (!session?.token || (append && loadingRef.current)) return;
    const requestId = ++requestRef.current;
    loadingRef.current = true;
    setLoading(true);
    setError(null);
    try {
      const res = await listNotificationInbox({
        page: nextPage,
        limit: 20,
        search: term.trim() || undefined,
      });
      if (requestId !== requestRef.current) return;
      setRows((prev) => append ? [...prev, ...(res.data ?? [])] : (res.data ?? []));
      setPage(res.meta.page);
      setTotalPages(res.meta.totalPages);
    } catch (err) {
      if (requestId !== requestRef.current) return;
      setError(err instanceof Error ? err.message : 'Could not load inbox');
    } finally {
      if (requestId === requestRef.current) {
        loadingRef.current = false;
        setLoading(false);
      }
    }
  }, [session?.token, search, listNotificationInbox]);

  useEffect(() => {
    if (!session?.token) return;
    void listNotificationInbox({ page: 1, limit: 20 })
      .then((res) => setRows(res.data ?? []))
      .catch(() => {
        /* badge optional */
      });
  }, [session?.token, listNotificationInbox]);

  useEffect(() => {
    const refresh = () => void load(1, false);
    window.addEventListener('master-data-import-refresh-notifications', refresh);
    return () => window.removeEventListener('master-data-import-refresh-notifications', refresh);
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => void load(1, false, search), 250);
    return () => window.clearTimeout(timer);
  }, [open, search, load]);

  function onListScroll(event: UIEvent<HTMLDivElement>): void {
    const el = event.currentTarget;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 48 && !loadingRef.current && page < totalPages) {
      void load(page + 1, true);
    }
  }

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
              <Button size="small" loading={loading} onClick={() => void load(1, false)}>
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
          <Input.Search
            allowClear
            value={search}
            placeholder="Search notifications"
            aria-label="Search notifications"
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            style={{ marginBottom: 8 }}
          />
          <div ref={listRef} onScroll={onListScroll} style={{ maxHeight: 420, overflowY: 'auto' }}>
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
                    const jobId = row.payload?.jobId;
                    if (typeof jobId === 'string') {
                      setOpen(false);
                      navigate(`/buyer/master/import-history?jobId=${encodeURIComponent(jobId)}`);
                    }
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
          {loading && rows.length > 0 ? <Typography.Text type="secondary">Loading more…</Typography.Text> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
