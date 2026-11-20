import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/client';
import { Badge } from './ui/Badge';
import { StatCard } from './ui/StatCard';
import { TabStrip } from './ui/TabStrip';
import type {
  ApprovalEvent,
  ApprovalInstance,
  ApprovalTask,
} from '../types/approval';
import './ui/ui.css';
import '../styles/legacy-inbox.css';

type AuthSession = {
  token: string;
  tenantId: string;
  email: string;
};

type Props = {
  session: AuthSession;
  onSignOut: () => void;
  embedded?: boolean;
  variant?: 'legacy' | 'figma';
};

const INBOX_TABS = [
  { id: 'pending', label: 'Pending' },
  { id: 'delegated', label: 'Delegated' },
  { id: 'history', label: 'History' },
] as const;

function documentLink(
  documentType: string,
  documentId: string,
): string | null {
  if (documentType === 'purchase_requisition') {
    return `/buyer/purchase-requisitions/${documentId}`;
  }
  if (documentType === 'purchase_order') {
    return `/buyer/purchase-orders/${documentId}`;
  }
  return null;
}

function formatDocumentLabel(type: string, id: string): string {
  const short = id.slice(0, 8);
  return `${type.replaceAll('_', ' ')} · ${short}…`;
}

export function ApprovalInbox({
  session,
  onSignOut,
  embedded,
  variant = 'figma',
}: Props) {
  const { token } = session;
  const [inbox, setInbox] = useState<ApprovalTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ApprovalInstance | null>(null);
  const [events, setEvents] = useState<ApprovalEvent[]>([]);
  const [comment, setComment] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] =
    useState<(typeof INBOX_TABS)[number]['id']>('pending');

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

  const filteredInbox = useMemo(() => {
    let rows = inbox;
    if (activeTab === 'delegated') {
      rows = rows.filter((t) => t.delegatedToRole);
    } else if (activeTab === 'history') {
      return [];
    }
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (t) =>
        t.approverRole.toLowerCase().includes(q) ||
        t.instanceId.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q),
    );
  }, [inbox, activeTab, search]);

  const kpis = useMemo(
    () => [
      {
        label: 'Assigned to me',
        value: String(inbox.length),
        hint: 'Pending inbox',
      },
      {
        label: 'Due soon',
        value: '—',
        hint: 'SLA API pending',
      },
      {
        label: 'Delegated',
        value: String(inbox.filter((t) => t.delegatedToRole).length),
        hint: 'In current queue',
      },
      {
        label: 'Completed decisions',
        value: '—',
        hint: 'History tab (future)',
      },
    ],
    [inbox],
  );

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
    if (action !== 'approve' && !comment.trim()) {
      setError('Comment required for return or reject');
      return;
    }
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

  const selectedTask = inbox.find((t) => t.id === selectedTaskId);
  const canAct =
    !!selectedTaskId &&
    !!detail &&
    detail.tasks.some(
      (t) => t.id === selectedTaskId && t.status === 'pending',
    );

  const docHref =
    detail && documentLink(detail.documentType, detail.documentId);

  if (variant === 'legacy') {
    return (
      <LegacyInboxLayout
        session={session}
        embedded={embedded}
        onSignOut={onSignOut}
        error={error}
        loading={loading}
        inbox={inbox}
        selectedTaskId={selectedTaskId}
        detail={detail}
        events={events}
        comment={comment}
        actionBusy={actionBusy}
        onComment={setComment}
        onRefresh={loadInbox}
        onOpenTask={openTask}
        onRunAction={runAction}
        canAct={canAct}
      />
    );
  }

  return (
    <div className="approval-inbox">
      {!embedded ? (
        <header className="approval-inbox__standalone-header">
          <p className="ui-muted">
            Signed in as <strong>{session.email}</strong>
          </p>
          <div className="ui-page-header__actions">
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
      ) : null}

      <TabStrip
        tabs={[...INBOX_TABS]}
        activeId={activeTab}
        onChange={(id) =>
          setActiveTab(id as (typeof INBOX_TABS)[number]['id'])
        }
      />

      <div className="ui-grid-4">
        {kpis.map((k) => (
          <StatCard key={k.label} label={k.label} value={k.value} hint={k.hint} />
        ))}
      </div>

      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}

      <section className="ui-data-panel approval-inbox__panel">
        <div className="ui-data-panel__controls">
          <label className="ui-search-surface">
            <span aria-hidden="true">⌕</span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by document, owner or reference…"
              aria-label="Search approval tasks"
              disabled={activeTab === 'history'}
            />
          </label>
          <button
            type="button"
            className="ui-chip ui-chip--neutral"
            onClick={() => void loadInbox()}
          >
            Refresh
          </button>
        </div>

        {loading ? <p className="ui-muted">Loading…</p> : null}
        {activeTab === 'history' ? (
          <p className="ui-muted">
            Completed decisions will appear here when audit/history API is
            wired (out of scope for PMS-89).
          </p>
        ) : null}
        {!loading && activeTab !== 'history' && filteredInbox.length === 0 ? (
          <p className="ui-muted">No pending approvals in this queue.</p>
        ) : null}

        {activeTab !== 'history' ? (
          <div className="ui-table-wrap">
            <table className="ui-table">
              <thead>
                <tr>
                  <th>Approval task</th>
                  <th>Source document</th>
                  <th>Approver role</th>
                  <th>Step</th>
                  <th>Decision status</th>
                </tr>
              </thead>
              <tbody>
                {filteredInbox.map((task) => (
                  <tr
                    key={task.id}
                    className={
                      selectedTaskId === task.id
                        ? 'approval-inbox__row is-selected'
                        : 'approval-inbox__row'
                    }
                  >
                    <td>
                      <button
                        type="button"
                        className="approval-inbox__row-btn"
                        onClick={() => void openTask(task)}
                      >
                        Step {task.stepIndex} · {task.approverRole}
                      </button>
                    </td>
                    <td className="ui-muted">
                      Instance {task.instanceId.slice(0, 8)}…
                    </td>
                    <td>{task.approverRole}</td>
                    <td>{task.stepIndex}</td>
                    <td>
                      <Badge status={task.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      <section className="ui-data-panel approval-inbox__decision">
        <h2 className="ui-section-title">Approval decision detail</h2>
        {!detail || !selectedTask ? (
          <p className="ui-muted">Select a task to review document context.</p>
        ) : (
          <>
            <div className="approval-inbox__stages" aria-label="Workflow steps">
              {detail.tasks.map((t) => (
                <div key={t.id} className="approval-inbox__stage">
                  <span className="ui-chip ui-chip--brand">
                    {String(t.stepIndex).padStart(2, '0')}
                  </span>
                  <span>{t.approverRole}</span>
                  <Badge status={t.status} />
                </div>
              ))}
            </div>
            <div className="approval-inbox__context">
              <article className="approval-inbox__context-card">
                <p className="approval-inbox__context-label">Source document</p>
                <p className="approval-inbox__context-title">
                  {formatDocumentLabel(
                    detail.documentType,
                    detail.documentId,
                  )}
                </p>
                <p className="ui-muted">
                  Workflow {detail.workflowName} · amount {detail.amount}
                </p>
                {docHref ? (
                  <Link to={docHref} className="ui-btn ui-btn--ghost">
                    Open document
                  </Link>
                ) : null}
              </article>
              <article className="approval-inbox__context-card">
                <p className="approval-inbox__context-label">
                  Approver eligibility
                </p>
                <p className="ui-muted">
                  Role {selectedTask.approverRole}
                  {selectedTask.delegatedToRole
                    ? ` · delegated to ${selectedTask.delegatedToRole}`
                    : ''}
                </p>
                <span className="ui-chip ui-chip--brand">
                  {canAct
                    ? 'Awaiting authorized decision'
                    : 'View only'}
                </span>
              </article>
            </div>

            {events.length > 0 ? (
              <ul className="approval-inbox__timeline">
                {events.map((ev) => (
                  <li key={ev.id}>
                    <strong>{ev.actionType}</strong>
                    {ev.comment ? ` — ${ev.comment}` : ''}
                    <time className="ui-muted">
                      {new Date(ev.createdAt).toLocaleString()}
                    </time>
                  </li>
                ))}
              </ul>
            ) : null}

            <label className="ui-field approval-inbox__comment">
              <span>Decision comment</span>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={3}
                placeholder="Required for return / reject"
              />
            </label>

            {canAct ? (
              <div className="approval-inbox__actions">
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
                  Return for changes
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
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}

/** Standalone / legacy two-column layout (pre–Figma v2). */
function LegacyInboxLayout({
  session,
  embedded,
  onSignOut,
  error,
  loading,
  inbox,
  selectedTaskId,
  detail,
  events,
  comment,
  actionBusy,
  onComment,
  onRefresh,
  onOpenTask,
  onRunAction,
  canAct,
}: {
  session: AuthSession;
  embedded?: boolean;
  onSignOut: () => void;
  error: string | null;
  loading: boolean;
  inbox: ApprovalTask[];
  selectedTaskId: string | null;
  detail: ApprovalInstance | null;
  events: ApprovalEvent[];
  comment: string;
  actionBusy: boolean;
  onComment: (v: string) => void;
  onRefresh: () => void;
  onOpenTask: (t: ApprovalTask) => void;
  onRunAction: (a: 'approve' | 'reject' | 'return') => void;
  canAct: boolean;
}) {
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
              onClick={() => void onRefresh()}
            >
              Refresh
            </button>
            <button type="button" className="ui-btn ui-btn--ghost" onClick={onSignOut}>
              Sign out
            </button>
          </div>
        </header>
      ) : (
        <div className="ui-page-header__actions" style={{ marginBottom: '0.75rem' }}>
          <button
            type="button"
            className="ui-btn ui-btn--ghost"
            onClick={() => void onRefresh()}
          >
            Refresh
          </button>
        </div>
      )}
      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}
      <div className="inbox-grid">
        <section className="panel">
          <h2>Your queue</h2>
          {loading ? <p className="ui-muted">Loading…</p> : null}
          {!loading && inbox.length === 0 ? (
            <p className="ui-muted">No pending approvals.</p>
          ) : null}
          <ul className="task-list">
            {inbox.map((task) => (
              <li key={task.id}>
                <button
                  type="button"
                  className={
                    selectedTaskId === task.id ? 'task active' : 'task'
                  }
                  onClick={() => void onOpenTask(task)}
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
            <p className="ui-muted">Select a task.</p>
          ) : (
            <>
              <dl className="ui-dl">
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
              </dl>
              {events.length > 0 ? (
                <ul className="approval-inbox__timeline">
                  {events.map((ev) => (
                    <li key={ev.id}>
                      <strong>{ev.actionType}</strong>
                      {ev.comment ? ` — ${ev.comment}` : ''}
                    </li>
                  ))}
                </ul>
              ) : null}
              {canAct ? (
                <div className="action-box">
                  <textarea
                    value={comment}
                    onChange={(e) => onComment(e.target.value)}
                    rows={2}
                    placeholder="Comment"
                  />
                  <div className="approval-inbox__actions">
                    <button
                      type="button"
                      className="ui-btn ui-btn--primary"
                      disabled={actionBusy}
                      onClick={() => void onRunAction('approve')}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="ui-btn ui-btn--ghost"
                      disabled={actionBusy}
                      onClick={() => void onRunAction('return')}
                    >
                      Return
                    </button>
                    <button
                      type="button"
                      className="ui-btn ui-btn--danger"
                      disabled={actionBusy}
                      onClick={() => void onRunAction('reject')}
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