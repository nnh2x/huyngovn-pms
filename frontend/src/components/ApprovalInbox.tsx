import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import type {
  ApprovalEvent,
  ApprovalInstance,
  ApprovalTask,
} from '../types/approval';
import '../components/ui/ui.css';

type AuthSession = {
  token: string;
  tenantId: string;
  email: string;
};

type Props = {
  session: AuthSession;
  onSignOut: () => void;
  embedded?: boolean;
};

export function ApprovalInbox({ session, onSignOut, embedded }: Props) {
  const { token } = session;
  const [inbox, setInbox] = useState<ApprovalTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ApprovalInstance | null>(null);
  const [events, setEvents] = useState<ApprovalEvent[]>([]);
  const [comment, setComment] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const loadInbox = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await apiFetch<ApprovalTask[]>(
        '/approval-instances/tasks/inbox',
        { token },
      );
      setInbox(rows);
      if (rows.length === 0) {
        setSelectedTaskId(null);
        setDetail(null);
        setEvents([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load inbox');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  async function openTask(task: ApprovalTask): Promise<void> {
    setSelectedTaskId(task.id);
    setError(null);
    try {
      const inst = await apiFetch<ApprovalInstance>(
        `/approval-instances/${task.instanceId}`,
        { token },
      );
      const timeline = await apiFetch<ApprovalEvent[]>(
        `/approval-instances/${task.instanceId}/events`,
        { token },
      );
      setDetail(inst);
      setEvents(timeline);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load detail');
    }
  }

  async function runAction(
    action: 'approve' | 'reject' | 'return',
  ): Promise<void> {
    if (!selectedTaskId) return;
    setActionBusy(true);
    setError(null);
    try {
      const idempotencyKey = `ui-${action}-${selectedTaskId}-${Date.now()}`;
      await apiFetch<ApprovalInstance>(
        `/approval-instances/tasks/${selectedTaskId}/${action}`,
        {
          method: 'POST',
          token,
          body: JSON.stringify({
            idempotencyKey,
            comment: comment || undefined,
          }),
        },
      );
      setComment('');
      await loadInbox();
      setSelectedTaskId(null);
      setDetail(null);
      setEvents([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setActionBusy(false);
    }
  }

  return (
    <div className="workspace">
      {!embedded ? (
        <header className="workspace-header">
          <div>
            <p className="eyebrow">Approval inbox</p>
            <h1>Pending tasks</h1>
            <p className="lede">
              Signed in as <strong>{session.email}</strong>
            </p>
          </div>
          <div className="actions">
            <button
              type="button"
              className="ui-btn ui-btn--ghost"
              onClick={() => void loadInbox()}
            >
              Refresh
            </button>
            <button type="button" className="ui-btn ui-btn--ghost" onClick={onSignOut}>
              Sign out
            </button>
          </div>
        </header>
      ) : (
        <div className="actions" style={{ marginBottom: '0.75rem' }}>
          <button
            type="button"
            className="ui-btn ui-btn--ghost"
            onClick={() => void loadInbox()}
          >
            Refresh
          </button>
        </div>
      )}

      {error ? <p className="banner">{error}</p> : null}

      <div className="inbox-grid">
        <section className="panel">
          <h2>Your queue</h2>
          {loading ? <p className="muted">Loading…</p> : null}
          {!loading && inbox.length === 0 ? (
            <p className="muted">No pending approvals — inbox empty.</p>
          ) : null}
          <ul className="task-list">
            {inbox.map((task) => (
              <li key={task.id}>
                <button
                  type="button"
                  className={
                    selectedTaskId === task.id ? 'task active' : 'task'
                  }
                  onClick={() => void openTask(task)}
                >
                  <span className="task-title">
                    Step {task.stepIndex} · {task.approverRole}
                  </span>
                  <span className="task-meta">
                    Instance {task.instanceId.slice(0, 8)}…
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel detail">
          <h2>Detail</h2>
          {!detail ? (
            <p className="muted">Select a task to review document context.</p>
          ) : (
            <>
              <dl className="detail-grid">
                <div>
                  <dt>Workflow</dt>
                  <dd>{detail.workflowName}</dd>
                </div>
                <div>
                  <dt>Document</dt>
                  <dd>
                    {detail.documentType} / {detail.documentId.slice(0, 8)}…
                  </dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>{detail.status}</dd>
                </div>
                <div>
                  <dt>Amount</dt>
                  <dd>{detail.amount}</dd>
                </div>
              </dl>
              <h3>Tasks</h3>
              <ul className="timeline">
                {detail.tasks.map((t) => (
                  <li key={t.id}>
                    <strong>Step {t.stepIndex}</strong> — {t.approverRole} ·{' '}
                    <code>{t.status}</code>
                    {t.comment ? (
                      <p className="muted">{t.comment}</p>
                    ) : null}
                  </li>
                ))}
              </ul>
              <h3>History</h3>
              {events.length === 0 ? (
                <p className="muted">No actions yet.</p>
              ) : (
                <ul className="timeline">
                  {events.map((ev) => (
                    <li key={ev.id}>
                      <strong>{ev.actionType}</strong>
                      {ev.comment ? ` — ${ev.comment}` : ''}
                      <p className="muted">
                        {new Date(ev.createdAt).toLocaleString()}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              {selectedTaskId &&
              detail.tasks.some(
                (t) => t.id === selectedTaskId && t.status === 'pending',
              ) ? (
                <div className="action-box">
                  <label>
                    Comment
                    <textarea
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      rows={2}
                      placeholder="Optional note"
                    />
                  </label>
                  <div className="actions">
                    <button
                      type="button"
                      className="ui-btn ui-btn--primary"
                      disabled={actionBusy}
                      onClick={() => void runAction('approve')}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="ui-btn ui-btn--ghost"
                      disabled={actionBusy}
                      onClick={() => void runAction('return')}
                    >
                      Return
                    </button>
                    <button
                      type="button"
                      className="ui-btn ui-btn--danger"
                      disabled={actionBusy}
                      onClick={() => void runAction('reject')}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </section>
      </div>
    </div>
  );
}