import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Flex,
  Input,
  Row,
  Space,
  Table,
  Tag,
  Timeline,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { apiFetch } from '../api/client';
import { FilterBar } from './layout/FilterBar';
import { StatusTag } from './layout/StatusTag';
import { StatCard } from './ui/StatCard';
import { TabStrip } from './ui/TabStrip';
import type {
  ApprovalEvent,
  ApprovalInstance,
  ApprovalTask,
} from '../types/approval';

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

  const columns: TableColumnsType<ApprovalTask> = [
    {
      title: 'Approval task',
      key: 'task',
      render: (_, task) => (
        <Button type="link" onClick={() => void openTask(task)}>
          Step {task.stepIndex} · {task.approverRole}
        </Button>
      ),
    },
    {
      title: 'Source document',
      key: 'instance',
      render: (_, task) => (
        <Typography.Text type="secondary">
          Instance {task.instanceId.slice(0, 8)}…
        </Typography.Text>
      ),
    },
    { title: 'Approver role', dataIndex: 'approverRole', key: 'role' },
    { title: 'Step', dataIndex: 'stepIndex', key: 'step', width: 72 },
    {
      title: 'Decision status',
      dataIndex: 'status',
      key: 'status',
      render: (s: string) => <StatusTag status={s} />,
    },
  ];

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
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      {!embedded ? (
        <Flex justify="space-between" align="center">
          <Typography.Text type="secondary">
            Signed in as <strong>{session.email}</strong>
          </Typography.Text>
          <Space>
            <Button onClick={() => void loadInbox()}>Refresh</Button>
            <Button onClick={onSignOut}>Sign out</Button>
          </Space>
        </Flex>
      ) : null}

      <TabStrip
        tabs={[...INBOX_TABS]}
        activeId={activeTab}
        onChange={(id) =>
          setActiveTab(id as (typeof INBOX_TABS)[number]['id'])
        }
      />

      <Row gutter={[16, 16]}>
        {kpis.map((k) => (
          <Col xs={24} sm={12} lg={6} key={k.label}>
            <StatCard label={k.label} value={k.value} hint={k.hint} />
          </Col>
        ))}
      </Row>

      {error ? <Alert type="error" message={error} showIcon /> : null}

      <div className="inbox-split">
      <Card bordered={false}>
        <FilterBar>
          <Input.Search
            allowClear
            placeholder="Search by document, owner or reference…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            disabled={activeTab === 'history'}
            style={{ minWidth: 240, maxWidth: 360 }}
          />
          <Button onClick={() => void loadInbox()}>Refresh</Button>
        </FilterBar>

        {activeTab === 'history' ? (
          <Typography.Text type="secondary">
            Completed decisions will appear here when audit/history API is
            wired (out of scope for PMS-89).
          </Typography.Text>
        ) : (
          <Table
            rowKey="id"
            size="middle"
            loading={loading}
            columns={columns}
            dataSource={filteredInbox}
            rowClassName={(row) =>
              selectedTaskId === row.id ? 'ant-table-row-selected' : ''
            }
            locale={{
              emptyText: <Empty description="No pending approvals in this queue" />,
            }}
            scroll={{ x: 'max-content' }}
            pagination={false}
          />
        )}
      </Card>

      <Card title="Approval decision detail" bordered={false}>
        {!detail || !selectedTask ? (
          <Typography.Text type="secondary">
            Select a task to review document context.
          </Typography.Text>
        ) : (
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            <Space wrap aria-label="Workflow steps">
              {detail.tasks.map((t) => (
                <Tag key={t.id}>
                  {String(t.stepIndex).padStart(2, '0')} · {t.approverRole}{' '}
                  <StatusTag status={t.status} />
                </Tag>
              ))}
            </Space>
            <Row gutter={16}>
              <Col xs={24} md={12}>
                <Card size="small" title="Source document" bordered={false}>
                  <Typography.Paragraph>
                    {formatDocumentLabel(detail.documentType, detail.documentId)}
                  </Typography.Paragraph>
                  <Typography.Text type="secondary">
                    Workflow {detail.workflowName} · amount {detail.amount}
                  </Typography.Text>
                  {docHref ? (
                    <div style={{ marginTop: 8 }}>
                      <Link to={docHref}>
                        <Button size="small">Open document</Button>
                      </Link>
                    </div>
                  ) : null}
                </Card>
              </Col>
              <Col xs={24} md={12}>
                <Card size="small" title="Approver eligibility" bordered={false}>
                  <Typography.Text type="secondary">
                    Role {selectedTask.approverRole}
                    {selectedTask.delegatedToRole
                      ? ` · delegated to ${selectedTask.delegatedToRole}`
                      : ''}
                  </Typography.Text>
                  <div style={{ marginTop: 8 }}>
                    <Tag color={canAct ? 'processing' : 'default'}>
                      {canAct
                        ? 'Awaiting authorized decision'
                        : 'View only'}
                    </Tag>
                  </div>
                </Card>
              </Col>
            </Row>

            {events.length > 0 ? (
              <Timeline
                items={events.map((ev) => ({
                  key: ev.id,
                  children: (
                    <>
                      <Typography.Text strong>{ev.actionType}</Typography.Text>
                      {ev.comment ? ` — ${ev.comment}` : ''}
                      <br />
                      <Typography.Text type="secondary">
                        {new Date(ev.createdAt).toLocaleString()}
                      </Typography.Text>
                    </>
                  ),
                }))}
              />
            ) : null}

            <div>
              <Typography.Text>Decision comment</Typography.Text>
              <Input.TextArea
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Required for return / reject"
                style={{ marginTop: 8 }}
              />
            </div>

            {canAct ? (
              <Space>
                <Button
                  type="primary"
                  loading={actionBusy}
                  onClick={() => void runAction('approve')}
                >
                  Approve
                </Button>
                <Button loading={actionBusy} onClick={() => void runAction('return')}>
                  Return for changes
                </Button>
                <Button
                  danger
                  loading={actionBusy}
                  onClick={() => void runAction('reject')}
                >
                  Reject
                </Button>
              </Space>
            ) : null}
          </Space>
        )}
      </Card>
      </div>
    </Space>
  );
}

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
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      {!embedded ? (
        <Flex justify="space-between" align="flex-start">
          <div>
            <Typography.Text type="secondary">Approval inbox</Typography.Text>
            <Typography.Title level={4} style={{ margin: 0 }}>
              Pending tasks
            </Typography.Title>
            <Typography.Text>
              Signed in as <strong>{session.email}</strong>
            </Typography.Text>
          </div>
          <Space>
            <Button onClick={() => void onRefresh()}>Refresh</Button>
            <Button onClick={onSignOut}>Sign out</Button>
          </Space>
        </Flex>
      ) : (
        <Button onClick={() => void onRefresh()}>Refresh</Button>
      )}
      {error ? <Alert type="error" message={error} showIcon /> : null}
      <Row gutter={16}>
        <Col xs={24} lg={10}>
          <Card title="Your queue" bordered={false}>
            {loading ? (
              <Typography.Text type="secondary">Loading…</Typography.Text>
            ) : null}
            {!loading && inbox.length === 0 ? (
              <Empty description="No pending approvals" />
            ) : (
              <Space direction="vertical" style={{ width: '100%' }}>
                {inbox.map((task) => (
                  <Button
                    key={task.id}
                    type={selectedTaskId === task.id ? 'primary' : 'default'}
                    block
                    style={{ height: 'auto', textAlign: 'left' }}
                    onClick={() => void onOpenTask(task)}
                  >
                    <div>Step {task.stepIndex} · {task.approverRole}</div>
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      Instance {task.instanceId.slice(0, 8)}…
                    </Typography.Text>
                  </Button>
                ))}
              </Space>
            )}
          </Card>
        </Col>
        <Col xs={24} lg={14}>
          <Card title="Detail" bordered={false}>
            {!detail ? (
              <Typography.Text type="secondary">Select a task.</Typography.Text>
            ) : (
              <Space direction="vertical" style={{ width: '100%' }}>
                <Typography.Text>
                  <strong>Workflow:</strong> {detail.workflowName}
                </Typography.Text>
                <Typography.Text>
                  <strong>Document:</strong> {detail.documentType} /{' '}
                  {detail.documentId.slice(0, 8)}…
                </Typography.Text>
                <Typography.Text>
                  <strong>Status:</strong> <StatusTag status={detail.status} />
                </Typography.Text>
                {events.length > 0 ? (
                  <Timeline
                    items={events.map((ev) => ({
                      key: ev.id,
                      children: (
                        <>
                          <Typography.Text strong>{ev.actionType}</Typography.Text>
                          {ev.comment ? ` — ${ev.comment}` : ''}
                        </>
                      ),
                    }))}
                  />
                ) : null}
                {canAct ? (
                  <>
                    <Input.TextArea
                      value={comment}
                      onChange={(e) => onComment(e.target.value)}
                      rows={2}
                      placeholder="Comment"
                    />
                    <Space>
                      <Button
                        type="primary"
                        loading={actionBusy}
                        onClick={() => void onRunAction('approve')}
                      >
                        Approve
                      </Button>
                      <Button
                        loading={actionBusy}
                        onClick={() => void onRunAction('return')}
                      >
                        Return
                      </Button>
                      <Button
                        danger
                        loading={actionBusy}
                        onClick={() => void onRunAction('reject')}
                      >
                        Reject
                      </Button>
                    </Space>
                  </>
                ) : null}
              </Space>
            )}
          </Card>
        </Col>
      </Row>
    </Space>
  );
}