import {
  useItemsApi,
} from '../../api/items';
import {
  usePurchaseRequisitionsApi,
} from '../../api/purchase-requisitions';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Result,
  Skeleton,
  Table,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';


import type { ItemMaster } from '../../types/item';
import { useAuth } from '../../context/AuthContext';
import { StatusTag } from '../../components/layout/StatusTag';
import { DetailWorkspace } from '../../components/layout/workspaces';
import type { PurchaseRequisitionDetail } from '../../types/purchase-requisition';
import { useI18n } from '../../i18n/LocaleProvider';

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
  const { getPurchaseRequisition, submitPurchaseRequisition } = usePurchaseRequisitionsApi();
  const { listItems } = useItemsApi();

  const { id } = useParams<{ id: string }>();
  const { session } = useAuth();
  const { t } = useI18n();
  const [pr, setPr] = useState<PurchaseRequisitionDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitBusy, setSubmitBusy] = useState(false);
  const [catalog, setCatalog] = useState<ItemMaster[]>([]);

  useEffect(() => {
    if (!session?.token) return;
    void listItems()
      .then(setCatalog)
      .catch(() => setCatalog([]));
  }, [session?.token]);

  useEffect(() => {
    if (!session?.token || !id) return;
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const row = await getPurchaseRequisition(id);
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
      const updated = await submitPurchaseRequisition(id);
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
    <DetailWorkspace
      backTo="/buyer/purchase-requisitions"
      backLabel={t('pr.all')}
      kicker={t('kicker.buyer')}
      title={pr.documentNumber}
      description={pr.title ?? t('pr.detailDesc')}
      actions={<StatusTag status={pr.status} />}
      summary={
        <Card title={t('pr.summary')} size="small" variant="borderless">
          <Descriptions column={{ xs: 1, md: 2 }} size="small">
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
            <Descriptions.Item label="Tổng giá trị">
              {formatMoney(String(lineTotal))}
            </Descriptions.Item>
            <Descriptions.Item label="Số dòng">{pr.lines.length}</Descriptions.Item>
            <Descriptions.Item label="Ghi chú" span={2}>
              {pr.notes ?? '—'}
            </Descriptions.Item>
          </Descriptions>
        </Card>
      }
      aside={
        pr.status === 'draft' ? (
          <Card title={t('pr.submitCard')} size="small" variant="borderless">
            <Typography.Paragraph type="secondary">
              {t('pr.submitBody')}
            </Typography.Paragraph>
            <Button type="primary" loading={submitBusy} onClick={() => void submit()}>
              {t('pr.submit')}
            </Button>
          </Card>
        ) : null
      }
    >
      {error ? <Alert type="error" message={error} showIcon /> : null}
      <Card title={t('pr.lineItems')} variant="borderless">
        <Table
          rowKey="id"
          size="middle"
          columns={lineColumns}
          dataSource={pr.lines}
          pagination={false}
          scroll={{ x: 'max-content' }}
        />
      </Card>
    </DetailWorkspace>
  );
}