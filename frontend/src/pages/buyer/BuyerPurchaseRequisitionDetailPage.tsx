import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Result,
  Skeleton,
  Space,
  Table,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { listItems } from '../../api/items';
import {
  getPurchaseRequisition,
  submitPurchaseRequisition,
} from '../../api/purchase-requisitions';
import type { ItemMaster } from '../../types/item';
import { useAuth } from '../../context/AuthContext';
import { StatusTag } from '../../components/layout/StatusTag';
import { PageHeader } from '../../components/ui/PageHeader';
import type { PurchaseRequisitionDetail } from '../../types/purchase-requisition';

function formatMoney(v: string): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return v;
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(n);
}

type LineRow = PurchaseRequisitionDetail['lines'][number];

export function BuyerPurchaseRequisitionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { session } = useAuth();
  const [pr, setPr] = useState<PurchaseRequisitionDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitBusy, setSubmitBusy] = useState(false);
  const [catalog, setCatalog] = useState<ItemMaster[]>([]);

  useEffect(() => {
    if (!session?.token) return;
    void listItems(session.token)
      .then(setCatalog)
      .catch(() => setCatalog([]));
  }, [session?.token]);

  useEffect(() => {
    if (!session?.token || !id) return;
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const row = await getPurchaseRequisition(session.token, id);
        setPr(row);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Load failed');
      } finally {
        setLoading(false);
      }
    })();
  }, [session?.token, id]);

  const lineTotal = useMemo(() => {
    if (!pr) return 0;
    return pr.lines.reduce((sum, line) => sum + Number(line.amount ?? 0), 0);
  }, [pr]);

  const lineColumns: TableColumnsType<LineRow> = useMemo(
    () => [
      { title: '#', dataIndex: 'lineNumber', width: 56 },
      {
        title: 'Item',
        key: 'item',
        render: (_, line) => {
          const item = catalog.find((i) => i.id === line.itemMasterId);
          if (item) return `${item.itemCode} — ${item.name}`;
          if (line.itemMasterId) return `${line.itemMasterId.slice(0, 8)}…`;
          return '—';
        },
      },
      { title: 'Số lượng', dataIndex: 'quantity', render: (v) => v ?? '—' },
      {
        title: 'Đơn giá',
        dataIndex: 'unitPrice',
        align: 'right',
        render: (v) => (v ? formatMoney(String(v)) : '—'),
      },
      {
        title: 'Thành tiền',
        dataIndex: 'amount',
        align: 'right',
        render: (v) => formatMoney(String(v)),
      },
    ],
    [catalog],
  );

  async function submit(): Promise<void> {
    if (!session?.token || !id) return;
    setSubmitBusy(true);
    setError(null);
    try {
      const updated = await submitPurchaseRequisition(session.token, id);
      setPr(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submit failed');
    } finally {
      setSubmitBusy(false);
    }
  }

  if (loading) {
    return <Skeleton active paragraph={{ rows: 8 }} />;
  }

  if (error && !pr) {
    return (
      <Result
        status="error"
        title="Could not load purchase requisition"
        subTitle={error}
        extra={
          <Link to="/buyer/purchase-requisitions">
            <Button type="primary">Back to list</Button>
          </Link>
        }
      />
    );
  }

  if (!pr) {
    return (
      <Result
        status="404"
        title="Not found"
        extra={
          <Link to="/buyer/purchase-requisitions">
            <Button type="primary">Back to list</Button>
          </Link>
        }
      />
    );
  }

  return (
    <>
      <PageHeader
        kicker="Procurement / Buyer"
        title={pr.documentNumber}
        description={
          pr.title ??
          'Purchase requisition detail — line-level budget allocation'
        }
        actions={
          <Space wrap>
            {pr.status === 'draft' ? (
              <Button
                type="primary"
                loading={submitBusy}
                onClick={() => void submit()}
              >
                Submit for approval
              </Button>
            ) : null}
            <Link to="/buyer/purchase-requisitions">
              <Button>All requests</Button>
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
          <Card title="Thông tin" size="small" bordered={false}>
            <Descriptions column={1} size="small">
              <Descriptions.Item label="Trạng thái">
                <StatusTag status={pr.status} />
              </Descriptions.Item>
              <Descriptions.Item label="Phê duyệt">
                <StatusTag status={pr.approvalStatus} />
              </Descriptions.Item>
              <Descriptions.Item label="Phiên bản">
                Rev {pr.revisionNumber}
              </Descriptions.Item>
              <Descriptions.Item label="Cần hàng">
                {pr.neededByDate ?? '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Ghi chú">
                {pr.notes ?? '—'}
              </Descriptions.Item>
            </Descriptions>
          </Card>
          <Card title="Tổng giá trị" size="small" bordered={false}>
            <Typography.Title level={3} style={{ margin: 0 }}>
              {formatMoney(String(lineTotal))}
            </Typography.Title>
            <Typography.Text type="secondary">
              {pr.lines.length} dòng
            </Typography.Text>
          </Card>
        </div>

        <Card title="Line items" bordered={false}>
          <Table
            rowKey="id"
            size="middle"
            columns={lineColumns}
            dataSource={pr.lines}
            pagination={false}
            scroll={{ x: 'max-content' }}
          />
        </Card>
      </Space>
    </>
  );
}