import {
  useGoodsReceiptsApi,
} from '../../api/goods-receipts';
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
} from 'antd';
import type { TableColumnsType } from 'antd';

import { useAuth } from '../../context/AuthContext';
import { StatusTag } from '../../components/layout/StatusTag';
import { PageHeader } from '../../components/ui/PageHeader';
import type { GoodsReceiptDetail } from '../../types/goods-receipt';

type GrnLineRow = GoodsReceiptDetail['lines'][number];

export function BuyerGoodsReceiptDetailPage() {
  const { getGoodsReceipt, postGoodsReceipt } = useGoodsReceiptsApi();

  const { id } = useParams<{ id: string }>();
  const { session } = useAuth();
  const [grn, setGrn] = useState<GoodsReceiptDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [postBusy, setPostBusy] = useState(false);

  async function load(): Promise<void> {
    if (!session?.token || !id) return;
    setLoading(true);
    setError(null);
    try {
      setGrn(await getGoodsReceipt(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load failed');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [session?.token, id]);

  async function handlePost(): Promise<void> {
    if (!session?.token || !id) return;
    setPostBusy(true);
    setError(null);
    try {
      await postGoodsReceipt(id, crypto.randomUUID());
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Post failed');
    } finally {
      setPostBusy(false);
    }
  }

  const lineColumns: TableColumnsType<GrnLineRow> = useMemo(
    () => [
      {
        title: 'PO line',
        dataIndex: 'purchaseOrderLineId',
        render: (v: string) => `${v.slice(0, 8)}…`,
      },
      { title: 'Accepted', dataIndex: 'quantityAccepted' },
      { title: 'Rejected', dataIndex: 'quantityRejected' },
    ],
    [],
  );

  if (loading) {
    return <Skeleton active paragraph={{ rows: 8 }} />;
  }

  if (error && !grn) {
    return (
      <Result
        status="error"
        title="Could not load goods receipt"
        subTitle={error}
        extra={
          <Link to="/buyer/goods-receipts">
            <Button type="primary">All GRNs</Button>
          </Link>
        }
      />
    );
  }

  if (!grn) {
    return (
      <Result
        status="404"
        title="Not found"
        extra={
          <Link to="/buyer/goods-receipts">
            <Button type="primary">All GRNs</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="ws-list">
      <PageHeader
        kicker="Procurement / Fulfillment"
        title={grn.documentNumber}
        description="Goods receipt lines and posting status"
        actions={
          <Space wrap>
            {grn.status === 'draft' ? (
              <Button type="primary" loading={postBusy} onClick={() => void handlePost()}>
                Post GRN
              </Button>
            ) : null}
            <Link to="/buyer/goods-receipts">
              <Button>All GRNs</Button>
            </Link>
          </Space>
        }
      />

      {error ? (
        <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
      ) : null}

      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <Card title="Header" size="small" variant="borderless">
          <Descriptions column={{ xs: 1, md: 2 }} size="small">
            <Descriptions.Item label="Status">
              <StatusTag status={grn.status} />
            </Descriptions.Item>
            <Descriptions.Item label="Purchase order">
              <Link to={`/buyer/purchase-orders/${grn.purchaseOrderId}`}>Open PO</Link>
            </Descriptions.Item>
            <Descriptions.Item label="Posted">
              {grn.postedAt
                ? new Date(grn.postedAt).toLocaleString()
                : 'Not posted'}
            </Descriptions.Item>
          </Descriptions>
        </Card>

        <Card title="Receipt lines" variant="borderless">
          <Table
            rowKey="id"
            size="middle"
            pagination={false}
            columns={lineColumns}
            dataSource={grn.lines}
            scroll={{ x: 'max-content' }}
          />
        </Card>
      </Space>
    </div>
  );
}