import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Form,
  Input,
  Result,
  Skeleton,
  Space,
  Table,
  Timeline,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import {
  usePaymentRequestsApi,
} from '../../api/payment-requests';
import {
  useSupplierInvoicesApi,
} from '../../api/supplier-invoices';
import type { PaymentRequest } from '../../api/payment-requests';
import { useAuth } from '../../context/AuthContext';
import { StatusTag } from '../../components/layout/StatusTag';
import { PageHeader } from '../../components/ui/PageHeader';
import type {
  InvoiceMatchRun,
  SupplierInvoiceDetail,
} from '../../types/supplier-invoice';

function formatMoney(v: string, currency: string): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return v;
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: currency || 'VND',
    maximumFractionDigits: 0,
  }).format(n);
}

type InvoiceLineRow = SupplierInvoiceDetail['lines'][number];

export function BuyerSupplierInvoiceDetailPage() {
  const { listInvoicePaymentRequests, createInvoicePaymentRequest, postPaymentRequest } = usePaymentRequestsApi();
  const { getSupplierInvoice, listInvoiceMatchRuns, runInvoiceMatch } = useSupplierInvoicesApi();

  const { id } = useParams<{ id: string }>();
  const { session } = useAuth();
  const [invoice, setInvoice] = useState<SupplierInvoiceDetail | null>(null);
  const [runs, setRuns] = useState<InvoiceMatchRun[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [matchBusy, setMatchBusy] = useState(false);
  const [payments, setPayments] = useState<PaymentRequest[]>([]);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentRef, setPaymentRef] = useState('');
  const [paymentBusy, setPaymentBusy] = useState(false);

  const load = useCallback(async () => {
    if (!session?.token || !id) return;
    setLoading(true);
    setError(null);
    try {
      const [inv, matchRuns, payRows] = await Promise.all([
        getSupplierInvoice(id),
        listInvoiceMatchRuns(id).catch(() => []),
        listInvoicePaymentRequests(id).catch(() => []),
      ]);
      setInvoice(inv);
      setRuns(matchRuns);
      setPayments(payRows);
      setPaymentAmount((prev) => (prev ? prev : inv.totalAmount));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load failed');
      setInvoice(null);
    } finally {
      setLoading(false);
    }
  }, [session?.token, id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function createPayment(): Promise<void> {
    if (!session?.token || !id) return;
    setPaymentBusy(true);
    setError(null);
    try {
      await createInvoicePaymentRequest(id, {
        idempotencyKey: crypto.randomUUID(),
        paymentAmount: paymentAmount.trim(),
        paymentReference: paymentRef.trim() || undefined,
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment request failed');
    } finally {
      setPaymentBusy(false);
    }
  }

  async function postPayment(paymentRequestId: string): Promise<void> {
    if (!session?.token) return;
    setPaymentBusy(true);
    setError(null);
    try {
      await postPaymentRequest(paymentRequestId,
        crypto.randomUUID(),
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Post payment failed');
    } finally {
      setPaymentBusy(false);
    }
  }

  async function runMatch(): Promise<void> {
    if (!session?.token || !id || !invoice) return;
    if (invoice.status !== 'submitted') {
      setError('Only submitted invoices can be matched.');
      return;
    }
    setMatchBusy(true);
    setError(null);
    try {
      await runInvoiceMatch(id, crypto.randomUUID());
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Match failed');
    } finally {
      setMatchBusy(false);
    }
  }

  const lineColumns: TableColumnsType<InvoiceLineRow> = useMemo(
    () => [
      { title: '#', dataIndex: 'lineNumber', width: 56 },
      {
        title: 'Line total',
        dataIndex: 'lineTotal',
        align: 'right',
        render: (v) => formatMoney(v, invoice?.currency ?? 'VND'),
      },
    ],
    [invoice?.currency],
  );

  const paymentColumns: TableColumnsType<PaymentRequest> = useMemo(
    () => [
      {
        title: 'Amount',
        dataIndex: 'paymentAmount',
        render: (v) => formatMoney(v, invoice?.currency ?? 'VND'),
      },
      {
        title: 'Reference',
        dataIndex: 'paymentReference',
        render: (v) => v ?? '—',
      },
      {
        title: 'Status',
        dataIndex: 'status',
        render: (status) => <StatusTag status={status} />,
      },
      {
        title: '',
        key: 'actions',
        render: (_, p) =>
          p.status === 'draft' ? (
            <Button
              size="small"
              loading={paymentBusy}
              onClick={() => void postPayment(p.id)}
            >
              Post
            </Button>
          ) : null,
      },
    ],
    [invoice?.currency, paymentBusy],
  );

  if (loading) {
    return <Skeleton active paragraph={{ rows: 10 }} />;
  }

  if (error && !invoice) {
    return (
      <Result
        status="error"
        title="Could not load invoice"
        subTitle={error}
        extra={
          <Link to="/buyer/invoice-matching">
            <Button type="primary">All invoices</Button>
          </Link>
        }
      />
    );
  }

  if (!invoice) {
    return (
      <Result
        status="404"
        title="Not found"
        extra={
          <Link to="/buyer/invoice-matching">
            <Button type="primary">All invoices</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="ws-list">
      <PageHeader
        kicker="Procurement / Invoice matching"
        title={invoice.supplierInvoiceNumber}
        description="PO · GRN · invoice line comparison"
        actions={
          <Space wrap>
            {invoice.status === 'submitted' ? (
              <Button type="primary" loading={matchBusy} onClick={() => void runMatch()}>
                Run 3-way match
              </Button>
            ) : null}
            <Link to="/buyer/invoice-matching">
              <Button>All invoices</Button>
            </Link>
          </Space>
        }
      />

      {error ? (
        <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
      ) : null}

      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
            gap: 16,
          }}
        >
          <Card title="Invoice header" size="small" variant="borderless">
            <Descriptions column={{ xs: 1, md: 2 }} size="small">
              <Descriptions.Item label="Status">
                <StatusTag status={invoice.status} />
              </Descriptions.Item>
              <Descriptions.Item label="Total">
                {formatMoney(invoice.totalAmount, invoice.currency)}
              </Descriptions.Item>
              <Descriptions.Item label="Purchase order">
                <Link to={`/buyer/purchase-orders/${invoice.purchaseOrderId}`}>
                  Open PO
                </Link>
              </Descriptions.Item>
            </Descriptions>
          </Card>
        </div>

        <Card title="Invoice lines" variant="borderless">
          <Table
            rowKey="id"
            size="middle"
            pagination={false}
            columns={lineColumns}
            dataSource={invoice.lines}
            scroll={{ x: 'max-content' }}
          />
        </Card>

        <Card title="Payment requests" variant="borderless">
          <Form layout="vertical" className="form-span">
            <Form.Item label="Amount" required>
              <Input
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
              />
            </Form.Item>
            <Form.Item label="Reference">
              <Input
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                placeholder="Optional"
              />
            </Form.Item>
            <Form.Item>
              <Button
                type="primary"
                loading={paymentBusy}
                onClick={() => void createPayment()}
              >
                Create payment request
              </Button>
            </Form.Item>
          </Form>
          {payments.length === 0 ? (
            <Typography.Text type="secondary">No payment requests yet.</Typography.Text>
          ) : (
            <Table
              rowKey="id"
              size="middle"
              pagination={false}
              columns={paymentColumns}
              dataSource={payments}
              scroll={{ x: 'max-content' }}
            />
          )}
        </Card>

        <Card title="Match runs" variant="borderless">
          {runs.length === 0 ? (
            <Typography.Text type="secondary">No match runs yet.</Typography.Text>
          ) : (
            <Timeline
              items={runs.map((run) => ({
                key: run.id,
                children: (
                  <Space>
                    <StatusTag status={run.status} />
                    <span>
                      {run.lines.length} line{run.lines.length === 1 ? '' : 's'}
                    </span>
                    <Typography.Text type="secondary">
                      {new Date(run.createdAt).toLocaleString()}
                    </Typography.Text>
                  </Space>
                ),
              }))}
            />
          )}
        </Card>
      </Space>
    </div>
  );
}