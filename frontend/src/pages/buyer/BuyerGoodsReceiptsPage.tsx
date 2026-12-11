import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card } from 'antd';
import type { TableColumnsType } from 'antd';
import { useGoodsReceiptsApi } from '../../api/goods-receipts';
import { KeywordSearchPanel } from '../../components/ui/CollapsibleSearchPanel';
import { TableToolbar } from '../../components/ui/TableToolbar';
import { StatusTag } from '../../components/layout/StatusTag';
import { EnterpriseTable } from '../../components/ui/EnterpriseTable';
import { ErrorState } from '../../components/ui/ErrorState';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAuth } from '../../context/AuthContext';
import { usePurchaseOrderLookup } from '../../hooks/usePurchaseOrderLookup';
import { useI18n } from '../../i18n/LocaleProvider';
import type { GoodsReceiptListItem } from '../../types/goods-receipt';
import { formatDate } from '../../utils/format';

export function BuyerGoodsReceiptsPage() {
  const { listGoodsReceipts } = useGoodsReceiptsApi();
  const { getPoNumber } = usePurchaseOrderLookup();

  const { session } = useAuth();
  const { t, locale } = useI18n();
  const [rows, setRows] = useState<GoodsReceiptListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [keywordDraft, setKeywordDraft] = useState('');
  const [keyword, setKeyword] = useState('');

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await listGoodsReceipts({
        page,
        limit: pageSize,
        search: keyword.trim() || undefined,
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load receipts');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [session?.token, page, pageSize, keyword, listGoodsReceipts]);

  useEffect(() => {
    void load();
  }, [load]);

  function applySearch() {
    setKeyword(keywordDraft.trim());
    setPage(1);
  }

  function resetSearch() {
    setKeywordDraft('');
    setKeyword('');
    setPage(1);
  }

  const columns: TableColumnsType<GoodsReceiptListItem> = [
    {
      title: t('grn.col.number'),
      dataIndex: 'documentNumber',
      key: 'documentNumber',
      render: (num: string, row) => (
        <Link to={`/buyer/goods-receipts/${row.id}`}>
          <strong>{num}</strong>
        </Link>
      ),
    },
    {
      title: t('grn.col.po'),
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
      title: t('grn.col.posted'),
      dataIndex: 'postedAt',
      key: 'postedAt',
      render: (postedAt: string | null) => formatDate(postedAt, locale, true),
    },
    {
      title: '',
      key: 'actions',
      render: (_, row) => (
        <Link to={`/buyer/goods-receipts/${row.id}`}>
          <Button type="link" size="small">
            {t('common.view')}
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <div className="ws-list ws-list--fill">
      <PageHeader
        kicker={t('kicker.fulfillment')}
        title={t('grn.title')}
        description={t('grn.desc')}
        actions={
          <Link to="/buyer/goods-receipts/new">
            <Button type="primary">{t('grn.create')}</Button>
          </Link>
        }
      />

      <KeywordSearchPanel
        value={keywordDraft}
        onChange={setKeywordDraft}
        onSearch={applySearch}
        onReset={resetSearch}
        loading={loading}
        placeholder={t('grn.searchPh')}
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

        <EnterpriseTable<GoodsReceiptListItem>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={rows}
          emptyText={t('grn.empty')}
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
