import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Descriptions,
  Form,
  Input,
  Result,
  Segmented,
  Skeleton,
  Space,
  Table,
  Timeline,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import dayjs from 'dayjs';
import {
  usePurchaseOrdersApi,
} from '../../api/purchase-orders';
import { useAuth } from '../../context/AuthContext';
import { StatusTag } from '../../components/layout/StatusTag';
import { PageHeader } from '../../components/ui/PageHeader';
import type {
  PoConfirmationEvent,
  PurchaseOrderDetail,
  PurchaseOrderLine,
  SupplierPoConfirmationAction,
} from '../../types/purchase-order';

function formatMoney(v: string, currency: string): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return v;
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: currency || 'VND',
    maximumFractionDigits: 0,
  }).format(n);
}

const CONFIRM_ACTIONS: {
  id: SupplierPoConfirmationAction;
  label: string;
  description: string;
}[] = [
  {
    id: 'acknowledge',
    label: 'Acknowledge',
    description: 'Confirm you can fulfill this PO as issued.',
  },
  {
    id: 'reject',
    label: 'Reject',
    description: 'Decline the order (optional comment for buyer).',
  },
  {
    id: 'request_date_change',
    label: 'Request date change',
    description: 'Propose a different delivery date.',
  },
];

export function SupplierPurchaseOrderDetailPage() {
  const { getPurchaseOrder, listPoConfirmationEvents, submitSupplierPoConfirmation } = usePurchaseOrdersApi();

  const { id } = useParams<{ id: string }>();
  const { session } = useAuth();
  const [po, setPo] = useState<PurchaseOrderDetail | null>(null);
  const [events, setEvents] = useState<PoConfirmationEvent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [action, setAction] =
    useState<SupplierPoConfirmationAction>('acknowledge');
  const [message, setMessage] = useState('');
  const [proposedDate, setProposedDate] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const load = useCallback(async () => {
    if (!session?.token || !id) return;
    setLoading(true);
    setError(null);
    try {
      const [detail, timeline] = await Promise.all([
        getPurchaseOrder(id),
        listPoConfirmationEvents(id),
      ]);
      setPo(detail);
      setEvents(timeline);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load failed');
      setPo(null);
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, [session?.token, id]);

  useEffect(() => {
    void load();
  }, [load]);

  const canConfirm =
    po?.status === 'issued' && po.supplierConfirmationStatus === 'pending';

  const lineColumns: TableColumnsType<PurchaseOrderLine> = useMemo(
    () => [
      { title: '#', dataIndex: 'lineNumber', key: 'lineNumber', width: 72 },
      {
        title: 'Line total',
        key: 'lineTotal',
        align: 'right',
        render: (_, line) => formatMoney(line.lineTotal, po?.currency ?? 'VND'),
      },
    ],
    [po?.currency],
  );

  async function submitConfirmation(): Promise<void> {
    if (!session?.token || !id || !canConfirm) return;
    if (action === 'request_date_change' && !proposedDate.trim()) {
      setError('Proposed delivery date is required for a date change request.');
      return;
    }
    setActionBusy(true);
    setError(null);
    try {
      await submitSupplierPoConfirmation(id, {
        action,
        idempotencyKey: crypto.randomUUID(),
        message: message.trim() || undefined,
        proposedDeliveryDate:
          action === 'request_date_change' ? proposedDate : undefined,
      });
      setMessage('');
      setProposedDate('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Confirmation failed');
    } finally {
      setActionBusy(false);
    }
  }

  if (loading) {
    return <Skeleton active paragraph={{ rows: 8 }} />;
  }

  if (error && !po) {
    return (
      <>
        <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
        <Link to="/supplier/purchase-orders">
          <Button type="link">← Back</Button>
        </Link>
      </>
    );
  }

  if (!po) {
    return (
      <Result
        status="404"
        title="Not found"
        extra={
          <Link to="/supplier/purchase-orders">
            <Button type="primary">← Back</Button>
          </Link>
        }
      />
    );
  }

  const activeAction = CONFIRM_ACTIONS.find((a) => a.id === action);

  return (
    <div className="ws-list">
      <PageHeader
        kicker="Supplier / Fulfillment"
        title={po.documentNumber}
        description="Review lines and respond to buyer-issued purchase orders"
        actions={
          <Link to="/supplier/purchase-orders">
            <Button>All POs</Button>
          </Link>
        }
      />

      {error ? (
        <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
      ) : null}

      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <Card title="Order summary" variant="borderless" size="small">
          <Descriptions column={{ xs: 1, sm: 2 }} size="small">
            <Descriptions.Item label="Status">
              <StatusTag status={po.status} />
            </Descriptions.Item>
            <Descriptions.Item label="Confirmation">
              <StatusTag status={po.supplierConfirmationStatus} />
            </Descriptions.Item>
            <Descriptions.Item label="Total">
              {formatMoney(po.totalAmount, po.currency)}
            </Descriptions.Item>
            <Descriptions.Item label="Issued">
              {po.issuedAt
                ? new Date(po.issuedAt).toLocaleString()
                : 'Not issued'}
            </Descriptions.Item>
          </Descriptions>
        </Card>

        {canConfirm ? (
          <Card title="Supplier confirmation" variant="borderless">
            <Typography.Paragraph type="secondary">
              Choose how you respond before fulfillment and shipments can
              proceed.
            </Typography.Paragraph>
            <Segmented
              value={action}
              options={CONFIRM_ACTIONS.map((opt) => ({
                value: opt.id,
                label: opt.label,
                disabled: actionBusy,
              }))}
              onChange={(value) =>
                setAction(value as SupplierPoConfirmationAction)
              }
              style={{ marginBottom: 12 }}
            />
            {activeAction ? (
              <Typography.Paragraph type="secondary">
                {activeAction.description}
              </Typography.Paragraph>
            ) : null}
            <Form layout="vertical">
              {action === 'request_date_change' ? (
                <Form.Item label="Proposed delivery date" required>
                  <DatePicker
                    style={{ width: '100%', maxWidth: 280 }}
                    value={proposedDate ? dayjs(proposedDate) : null}
                    onChange={(d) =>
                      setProposedDate(d ? d.format('YYYY-MM-DD') : '')
                    }
                    disabled={actionBusy}
                  />
                </Form.Item>
              ) : null}
              <Form.Item label="Comment (optional)">
                <Input.TextArea
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  disabled={actionBusy}
                  placeholder="Context for the buyer…"
                />
              </Form.Item>
              <Button
                type="primary"
                loading={actionBusy}
                onClick={() => void submitConfirmation()}
              >
                Submit response
              </Button>
            </Form>
          </Card>
        ) : (
          <Card title="Supplier confirmation" variant="borderless">
            <Typography.Text type="secondary">
              {po.status !== 'issued'
                ? 'Confirmation is available only after the buyer issues this PO.'
                : 'Your response is on record — no further action required here.'}
            </Typography.Text>
          </Card>
        )}

        <Card title="Confirmation history" variant="borderless">
          {events.length === 0 ? (
            <Typography.Text type="secondary">
              No confirmation events yet.
            </Typography.Text>
          ) : (
            <Timeline
              items={events.map((ev) => ({
                key: ev.id,
                children: (
                  <>
                    <Typography.Text strong>
                      {ev.eventType.replaceAll('_', ' ')}
                    </Typography.Text>
                    {ev.proposedDeliveryDate ? (
                      <span> — proposed {ev.proposedDeliveryDate}</span>
                    ) : null}
                    {ev.message ? (
                      <Typography.Paragraph type="secondary">
                        {ev.message}
                      </Typography.Paragraph>
                    ) : null}
                    <Typography.Text type="secondary">
                      {new Date(ev.createdAt).toLocaleString()}
                    </Typography.Text>
                  </>
                ),
              }))}
            />
          )}
        </Card>

        <Card title="Line items" variant="borderless">
          <Table
            rowKey="id"
            size="middle"
            pagination={false}
            columns={lineColumns}
            dataSource={po.lines}
            scroll={{ x: 'max-content' }}
          />
        </Card>
      </Space>
    </div>
  );
}