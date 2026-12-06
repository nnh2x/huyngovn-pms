import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Card, Empty, Table } from 'antd';
import type { TableColumnsType } from 'antd';
import {
  usePurchaseOrdersApi,
} from '../../api/purchase-orders';
import { useAuth } from '../../context/AuthContext';
import { FilterBar } from '../../components/layout/FilterBar';
import { StatusTag } from '../../components/layout/StatusTag';
import { PageHeader } from '../../components/ui/PageHeader';
import type { PurchaseOrderListItem } from '../../types/purchase-order';
import { useI18n } from '../../i18n/LocaleProvider';

function formatMoney(v: string, currency: string): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return v;
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: currency || 'VND',
    maximumFractionDigits: 0,
  }).format(n);
}

export function SupplierPurchaseOrdersPage() {
  const { listMyPurchaseOrders } = usePurchaseOrdersApi();

  const { session } = useAuth();
  const { t } = useI18n();
  const [rows, setRows] = useState<PurchaseOrderListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      setRows(await listMyPurchaseOrders());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [session?.token, session?.tenantId]);

  useEffect(() => {
    void load();
  }, [load]);

  const columns: TableColumnsType<PurchaseOrderListItem> = [
    {
      title: 'PO number',
      dataIndex: 'documentNumber',
      key: 'documentNumber',
      render: (num, row) => (
        <Link to={`/supplier/purchase-orders/${row.id}`}>
          <strong>{num}</strong>
        </Link>
      ),
    },
    {
      title: 'Total',
      key: 'total',
      align: 'right',
      render: (_, row) => formatMoney(row.totalAmount, row.currency),
    },
    {
      title: 'Your ACK',
      dataIndex: 'supplierConfirmationStatus',
      key: 'ack',
      render: (s: string) => (
        <StatusTag status={s} label={s.replaceAll('_', ' ')} />
      ),
    },
    {
      title: 'Issued',
      dataIndex: 'issuedAt',
      key: 'issued',
      render: (iso: string | null) =>
        iso ? new Date(iso).toLocaleDateString() : '—',
    },
  ];

  return (
    <div className="ws-list">
      <PageHeader
        kicker={t('kicker.supplierFulfillment')}
        title={t('supplierPo.title')}
        description={t('supplierPo.desc')}
      />

      <Card variant="borderless">
        <FilterBar>
          <Button onClick={() => void load()}>Refresh</Button>
        </FilterBar>

        {error ? (
          <Alert
            type="error"
            message={error}
            showIcon
            style={{ marginBottom: 16 }}
          />
        ) : null}

        <Table
          rowKey="id"
          size="middle"
          loading={loading}
          columns={columns}
          dataSource={rows}
          locale={{
            emptyText: <Empty description="No issued purchase orders." />,
          }}
          scroll={{ x: 'max-content' }}
          pagination={{
            pageSize: 20,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50],
            showTotal: (t) => `${t} orders`,
          }}
        />
      </Card>
    </div>
  );
}