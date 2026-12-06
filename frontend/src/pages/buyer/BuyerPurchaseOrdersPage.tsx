import {
  usePurchaseOrdersApi,
} from '../../api/purchase-orders';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Empty,
  Input,
  Segmented,
  Table,
} from 'antd';
import type { TableColumnsType } from 'antd';

import { useAuth } from '../../context/AuthContext';
import { FilterBar } from '../../components/layout/FilterBar';
import { StatusTag } from '../../components/layout/StatusTag';
import { PageHeader } from '../../components/ui/PageHeader';
import type { PurchaseOrderListItem } from '../../types/purchase-order';
import { useI18n } from '../../i18n/LocaleProvider';

const TABS = [
  { value: 'all', label: 'All orders' },
  { value: 'issued', label: 'Issued' },
  { value: 'draft', label: 'Draft & approval' },
] as const;

function formatMoney(v: string, currency: string): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return v;
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: currency || 'VND',
    maximumFractionDigits: 0,
  }).format(n);
}

export function BuyerPurchaseOrdersPage() {
  const { listPurchaseOrders } = usePurchaseOrdersApi();

  const { session } = useAuth();
  const { t } = useI18n();
  const [rows, setRows] = useState<PurchaseOrderListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] =
    useState<(typeof TABS)[number]['value']>('all');

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await listPurchaseOrders({
        page,
        limit: pageSize,
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load POs');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [session?.token, page, pageSize]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    return rows.filter((row) => {
      if (activeTab === 'issued' && row.status !== 'issued') return false;
      if (
        activeTab === 'draft' &&
        !['draft', 'pending_approval', 'approved'].includes(row.status)
      ) {
        return false;
      }
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return row.documentNumber.toLowerCase().includes(q);
    });
  }, [rows, activeTab, search]);

  const columns: TableColumnsType<PurchaseOrderListItem> = [
    {
      title: 'PO number',
      dataIndex: 'documentNumber',
      key: 'documentNumber',
      render: (num, row) => (
        <Link to={`/buyer/purchase-orders/${row.id}`}>
          <strong>{num}</strong>
        </Link>
      ),
    },
    {
      title: 'Supplier',
      dataIndex: 'supplierTenantId',
      key: 'supplier',
      render: (id: string) => `${id.slice(0, 8)}…`,
    },
    {
      title: 'Total',
      key: 'total',
      align: 'right',
      render: (_, row) => formatMoney(row.totalAmount, row.currency),
    },
    {
      title: 'PO status',
      dataIndex: 'status',
      key: 'status',
      render: (s: string) => <StatusTag status={s} />,
    },
    {
      title: 'Supplier ACK',
      dataIndex: 'supplierConfirmationStatus',
      key: 'ack',
      render: (s: string) => (
        <StatusTag status={s} label={s.replaceAll('_', ' ')} />
      ),
    },
  ];

  return (
    <div className="ws-list">
      <PageHeader
        kicker={t('kicker.buyer')}
        title={t('po.title')}
        description={t('po.desc')}
        actions={
          <Link to="/buyer/rfq">
            <Button type="primary">From sourcing / award</Button>
          </Link>
        }
      />

      <Segmented
        value={activeTab}
        options={TABS.map((t) => ({ value: t.value, label: t.label }))}
        onChange={(value) =>
          setActiveTab(value as (typeof TABS)[number]['value'])
        }
        style={{ marginBottom: 16 }}
      />

      <Card variant="borderless">
        <FilterBar>
          <Input.Search
            allowClear
            placeholder="Search PO number…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 220, maxWidth: 320 }}
          />
          <Button onClick={() => void load()}>Refresh</Button>
        </FilterBar>

        {error ? (
          <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
        ) : null}

        <Table
          rowKey="id"
          size="middle"
          loading={loading}
          columns={columns}
          dataSource={filtered}
          locale={{ emptyText: <Empty description="No purchase orders" /> }}
          scroll={{ x: 'max-content' }}
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50],
            showTotal: (t) => `${t} orders`,
            onChange: (p, size) => {
              setPage(p);
              setPageSize(size);
            },
          }}
        />
      </Card>
    </div>
  );
}