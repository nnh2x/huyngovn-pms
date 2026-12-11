import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card } from 'antd';
import type { TableColumnsType } from 'antd';
import { useSourcingEventsApi } from '../../api/sourcing-events';
import { KeywordSearchPanel } from '../../components/ui/CollapsibleSearchPanel';
import { TableToolbar } from '../../components/ui/TableToolbar';
import { StatusTag } from '../../components/layout/StatusTag';
import { EnterpriseTable } from '../../components/ui/EnterpriseTable';
import { ErrorState } from '../../components/ui/ErrorState';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/LocaleProvider';
import type { SourcingEventListItem } from '../../types/sourcing';
import type { SourcingEventTab } from '../../types/enums';

type Props = {
  kicker: string;
  title: string;
  description: string;
  defaultTab: SourcingEventTab;
};

export function BuyerSourcingHubPage({
  kicker,
  title,
  description,
  defaultTab,
}: Props) {
  const { listSourcingEvents } = useSourcingEventsApi();

  const { session } = useAuth();
  const { t } = useI18n();
  const [rows, setRows] = useState<SourcingEventListItem[]>([]);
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
      const res = await listSourcingEvents({
        page,
        limit: pageSize,
        search: keyword.trim() || undefined,
      });
      setRows(res.data);
      setTotal(res.meta.total);
      if (res.data.length === 0 && res.meta.total > 0 && page > 1) setPage(page - 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [session?.token, page, pageSize, keyword, listSourcingEvents]);

  function applySearch() {
    setKeyword(keywordDraft.trim());
    setPage(1);
  }

  function resetSearch() {
    setKeywordDraft('');
    setKeyword('');
    setPage(1);
  }

  useEffect(() => {
    void load();
  }, [load]);

  const columns: TableColumnsType<SourcingEventListItem> = [
    {
      title: t('supplier.inv.col.event'),
      dataIndex: 'documentNumber',
      key: 'event',
      render: (num: string, row) => (
        <Link to={`/buyer/${row.eventType}/${row.id}?tab=${defaultTab}`}>
          <strong>{num}</strong>
        </Link>
      ),
    },
    {
      title: t('rfq.field.title'),
      dataIndex: 'title',
      key: 'title',
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      render: (s: string) => <StatusTag status={s} />,
    },
    {
      title: '',
      key: 'actions',
      render: (_, row) => (
        <Link to={`/buyer/${row.eventType}/${row.id}?tab=${defaultTab}`}>
          <Button type="link" size="small">
            {t('common.open')}
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <div className="ws-list ws-list--fill">
      <PageHeader kicker={kicker} title={title} description={description} />

      <KeywordSearchPanel
        value={keywordDraft}
        onChange={setKeywordDraft}
        onSearch={applySearch}
        onReset={resetSearch}
        loading={loading}
        placeholder={t('pr.search')}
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

        <EnterpriseTable<SourcingEventListItem>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={rows}
          emptyText={t('common.empty')}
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
