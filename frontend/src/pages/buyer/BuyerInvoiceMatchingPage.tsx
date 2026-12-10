import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, Input } from 'antd';
import type { TableColumnsType } from 'antd';
import { useSupplierInvoicesApi } from '../../api/supplier-invoices';
import { FilterBar } from '../../components/layout/FilterBar';
import { StatusTag } from '../../components/layout/StatusTag';
import { EnterpriseTable } from '../../components/ui/EnterpriseTable';
import { ErrorState } from '../../components/ui/ErrorState';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAuth } from '../../context/AuthContext';
import { usePurchaseOrderLookup } from '../../hooks/usePurchaseOrderLookup';
import { useI18n } from '../../i18n/LocaleProvider';
import type { SupplierInvoiceListItem } from '../../types/supplier-invoice';
import { formatDate, formatMoney } from '../../utils/format';

export function BuyerInvoiceMatchingPage() {
  const { listSupplierInvoices } = useSupplierInvoicesApi();
  const { getPoNumber } = usePurchaseOrderLookup();

  const { session } = useAuth();
  const { t, locale } = useI18n();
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
  }, [session?.token, page, pageSize, listSupplierInvoices]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    return rows.filter((row) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      const poNumber = getPoNumber(row.purchaseOrderId).toLowerCase();
      return (
        row.supplierInvoiceNumber.toLowerCase().includes(q) ||
        row.purchaseOrderId.toLowerCase().includes(q) ||
        poNumber.includes(q)
      );
    });
  }, [rows, search, getPoNumber]);

  const columns: TableColumnsType<SupplierInvoiceListItem> = [
    {
      title: t('invoice.col.number'),
      dataIndex: 'supplierInvoiceNumber',
      key: 'invoice',
      render: (num: string, row) => (
        <Link to={`/buyer/invoice-matching/${row.id}`}>
          <strong>{num}</strong>
        </Link>
      ),
    },
    {
      title: t('invoice.col.po'),
      dataIndex: 'purchaseOrderId',
      key: 'po',
      render: (id: string) => (
        <Link to={`/buyer/purchase-orders/${id}`}>{getPoNumber(id)}</Link>
      ),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      render: (s: string) => <StatusTag status={s} />,
    },
    {
      title: t('common.total'),
      key: 'total',
      align: 'right',
      render: (_, row) => formatMoney(row.totalAmount, row.currency, locale),
    },
    {
      title: t('invoice.col.date'),
      dataIndex: 'invoiceDate',
      key: 'invoiceDate',
      render: (iso: string) => formatDate(iso, locale),
    },
    {
      title: '',
      key: 'actions',
      render: (_, row) => (
        <Link to={`/buyer/invoice-matching/${row.id}`}>
          <Button type="link" size="small">
            {t('common.open')}
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <div className="ws-list ws-list--fill">
      <PageHeader
        kicker={t('kicker.invoice')}
        title={t('invoice.title')}
        description={t('invoice.desc')}
      />

      <Card variant="borderless">
        <FilterBar>
          <Input.Search
            allowClear
            placeholder={t('invoice.searchPh')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 220, maxWidth: 320 }}
            aria-label={t('invoice.searchPh')}
          />
          <Button onClick={() => void load()}>{t('common.refresh')}</Button>
        </FilterBar>

        {error ? (
          <ErrorState
            message={error}
            onRetry={() => void load()}
            style={{ marginBottom: 16 }}
          />
        ) : null}

        <EnterpriseTable<SupplierInvoiceListItem>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={filtered}
          emptyText={t('invoice.empty')}
          pagination={{
            current: page,
            pageSize,
            total,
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
