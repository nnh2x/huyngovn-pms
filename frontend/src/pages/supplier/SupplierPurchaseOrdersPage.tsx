import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card } from 'antd';
import type { TableColumnsType } from 'antd';
import { usePurchaseOrdersApi } from '../../api/purchase-orders';
import { KeywordSearchPanel } from '../../components/ui/CollapsibleSearchPanel';
import { TableToolbar } from '../../components/ui/TableToolbar';
import { StatusTag } from '../../components/layout/StatusTag';
import { EnterpriseTable } from '../../components/ui/EnterpriseTable';
import { ErrorState } from '../../components/ui/ErrorState';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/LocaleProvider';
import type { PurchaseOrderListItem } from '../../types/purchase-order';
import { formatDate, formatMoney } from '../../utils/format';

export function SupplierPurchaseOrdersPage() {
  const { listMyPurchaseOrders } = usePurchaseOrdersApi();

  const { session } = useAuth();
  const { t, locale } = useI18n();
  const [rows, setRows] = useState<PurchaseOrderListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [keywordDraft, setKeywordDraft] = useState('');
  const [keyword, setKeyword] = useState('');

  const filteredRows = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => row.documentNumber.toLowerCase().includes(q));
  }, [rows, keyword]);

  function applySearch() {
    setKeyword(keywordDraft.trim());
  }

  function resetSearch() {
    setKeywordDraft('');
    setKeyword('');
  }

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
  }, [session?.token, session?.tenantId, listMyPurchaseOrders]);

  useEffect(() => {
    void load();
  }, [load]);

  const columns: TableColumnsType<PurchaseOrderListItem> = [
    {
      title: t('po.col.number'),
      dataIndex: 'documentNumber',
      key: 'documentNumber',
      render: (num, row) => (
        <Link to={`/supplier/purchase-orders/${row.id}`}>
          <strong>{num}</strong>
        </Link>
      ),
    },
    {
      title: t('common.total'),
      key: 'total',
      align: 'right',
      render: (_, row) => formatMoney(row.totalAmount, row.currency, locale),
    },
    {
      title: t('supplier.po.col.ack'),
      dataIndex: 'supplierConfirmationStatus',
      key: 'ack',
      render: (s: string) => <StatusTag status={s} />,
    },
    {
      title: t('supplier.po.col.issued'),
      dataIndex: 'issuedAt',
      key: 'issued',
      render: (iso: string | null) => formatDate(iso, locale),
    },
  ];

  return (
    <div className="ws-list ws-list--fill">
      <PageHeader
        kicker={t('kicker.supplierFulfillment')}
        title={t('supplierPo.title')}
        description={t('supplierPo.desc')}
      />

      <KeywordSearchPanel
        value={keywordDraft}
        onChange={setKeywordDraft}
        onSearch={applySearch}
        onReset={resetSearch}
        loading={loading}
      />

      <Card variant="borderless">
        <TableToolbar
          onRefresh={() => void load()}
          refreshLoading={loading}
        />

        {error ? (
          <ErrorState
            message={error}
            onRetry={() => void load()}
            style={{ marginBottom: 16 }}
          />
        ) : null}

        <EnterpriseTable<PurchaseOrderListItem>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={filteredRows}
          emptyText={t('supplier.po.empty')}
        />
      </Card>
    </div>
  );
}
