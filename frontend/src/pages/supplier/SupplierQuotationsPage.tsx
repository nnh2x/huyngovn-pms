import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { App as AntApp, Button, Card, Space, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import { useSupplierQuotationsApi } from '../../api/supplier-quotations';
import { KeywordSearchPanel } from '../../components/ui/CollapsibleSearchPanel';
import { TableToolbar } from '../../components/ui/TableToolbar';
import { StatusTag } from '../../components/layout/StatusTag';
import { EnterpriseTable } from '../../components/ui/EnterpriseTable';
import { ErrorState } from '../../components/ui/ErrorState';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/LocaleProvider';
import type { SupplierQuotationListItem } from '../../types/sourcing';
import { formatMoney } from '../../utils/format';

export function SupplierQuotationsPage() {
  const { listMySupplierQuotations, submitSupplierQuotation } =
    useSupplierQuotationsApi();
  const { message } = AntApp.useApp();

  const { session } = useAuth();
  const { t, locale } = useI18n();
  const [rows, setRows] = useState<SupplierQuotationListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [keywordDraft, setKeywordDraft] = useState('');
  const [keyword, setKeyword] = useState('');

  const filteredRows = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (row) =>
        row.documentNumber.toLowerCase().includes(q) ||
        row.sourcingEventId.toLowerCase().includes(q),
    );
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
      const data = await listMySupplierQuotations();
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load quotations');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [session?.token, listMySupplierQuotations]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(id: string): Promise<void> {
    if (!session?.token) return;
    setBusyId(id);
    setError(null);
    try {
      await submitSupplierQuotation(id);
      message.success(t('common.submittedSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submit failed');
    } finally {
      setBusyId(null);
    }
  }

  const columns: TableColumnsType<SupplierQuotationListItem> = [
    {
      title: t('supplier.quote.col.number'),
      dataIndex: 'documentNumber',
      key: 'documentNumber',
      render: (num: string, row) => (
        <Link to={`/supplier/quotations/${row.id}`}>
          <strong>{num}</strong>
        </Link>
      ),
    },
    {
      title: t('supplier.quote.col.event'),
      dataIndex: 'sourcingEventId',
      key: 'event',
      render: (id: string) => (
        <Typography.Text type="secondary" copyable={{ text: id }}>
          #{id.slice(0, 8)}
        </Typography.Text>
      ),
    },
    {
      title: t('common.total'),
      dataIndex: 'totalAmount',
      key: 'total',
      align: 'right',
      render: (v: string) => formatMoney(v, 'VND', locale),
    },
    {
      title: t('supplier.quote.col.revision'),
      dataIndex: 'revisionNumber',
      key: 'revision',
      render: (n: number) => `v${n}`,
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      render: (_, row) => (
        <StatusTag
          status={
            row.negotiationStatus === 'negotiating'
              ? 'negotiating'
              : row.negotiationStatus === 'negotiated'
                ? 'negotiated'
                : row.status
          }
        />
      ),
    },
    {
      title: '',
      key: 'actions',
      render: (_, row) => (
        <Space wrap>
          <Link to={`/supplier/quotations/${row.id}`}>
            <Button>{t('common.open')}</Button>
          </Link>
          {row.status === 'draft' ? (
            <Button
              type="primary"
              disabled={busyId === row.id}
              loading={busyId === row.id}
              onClick={() => void submit(row.id)}
            >
              {t('supplier.quote.submit')}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <div className="ws-list ws-list--fill">
      <PageHeader
        kicker={t('kicker.supplierSourcing')}
        title={t('quotations.title')}
        description={t('quotations.desc')}
        actions={
          <Link to="/supplier/invitations">
            <Button type="primary">{t('supplier.quote.fromInvitations')}</Button>
          </Link>
        }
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

        <EnterpriseTable<SupplierQuotationListItem>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={filteredRows}
          emptyText={t('supplier.quote.empty')}
        />
      </Card>
    </div>
  );
}
