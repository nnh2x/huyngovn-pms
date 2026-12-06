import {
  useSupplierInvoicesApi,
} from '../../api/supplier-invoices';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Card, Empty, Input, Table } from 'antd';
import type { TableColumnsType } from 'antd';

import { useAuth } from '../../context/AuthContext';
import { FilterBar } from '../../components/layout/FilterBar';
import { StatusTag } from '../../components/layout/StatusTag';
import { PageHeader } from '../../components/ui/PageHeader';
import type { SupplierInvoiceListItem } from '../../types/supplier-invoice';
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

export function BuyerInvoiceMatchingPage() {
  const { listSupplierInvoices } = useSupplierInvoicesApi();

  const { session } = useAuth();
  const { t } = useI18n();
  const [rows, setRows] = useState<SupplierInvoiceListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await listSupplierInvoices({ page, limit: pageSize });
      setRows(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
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
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        row.supplierInvoiceNumber.toLowerCase().includes(q) ||
        row.purchaseOrderId.toLowerCase().includes(q)
      );
    });
  }, [rows, search]);

  const columns: TableColumnsType<SupplierInvoiceListItem> = [
    {
      title: 'Invoice',
      dataIndex: 'supplierInvoiceNumber',
      key: 'invoice',
      render: (num: string) => <strong>{num}</strong>,
    },
    {
      title: 'PO',
      dataIndex: 'purchaseOrderId',
      key: 'po',
      render: (id: string) => (
        <Link to={`/buyer/purchase-orders/${id}`}>{id.slice(0, 8)}…</Link>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (s: string) => <StatusTag status={s} />,
    },
    {
      title: 'Total',
      key: 'total',
      align: 'right',
      render: (_, row) => formatMoney(row.totalAmount, row.currency),
    },
    {
      title: 'Date',
      dataIndex: 'invoiceDate',
      key: 'invoiceDate',
    },
    {
      title: '',
      key: 'actions',
      render: (_, row) => (
        <Link to={`/buyer/invoice-matching/${row.id}`}>
          <Button type="link" size="small">
            Open
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <div className="ws-list">
      <PageHeader
        kicker={t('kicker.invoice')}
        title={t('invoice.title')}
        description={t('invoice.desc')}
      />

      <Card variant="borderless">
        <FilterBar>
          <Input.Search
            allowClear
            placeholder="Search invoice # or PO id…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 220, maxWidth: 320 }}
            aria-label="Search invoices"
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
          locale={{ emptyText: <Empty description="No supplier invoices yet." /> }}
          scroll={{ x: 'max-content' }}
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50],
            showTotal: (t) => `${t} invoices`,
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