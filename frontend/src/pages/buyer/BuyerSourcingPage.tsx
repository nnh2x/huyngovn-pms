import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Empty,
  Input,
  Table,
} from 'antd';
import type { TableColumnsType } from 'antd';
import {
  useSourcingEventsApi,
} from '../../api/sourcing-events';
import { useAuth } from '../../context/AuthContext';
import { FilterBar } from '../../components/layout/FilterBar';
import { StatusTag } from '../../components/layout/StatusTag';
import { PageHeader } from '../../components/ui/PageHeader';
import type { SourcingEventListItem } from '../../types/sourcing';
import { useI18n } from '../../i18n/LocaleProvider';

type SourcingKind = 'rfq' | 'rfp';

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' }).format(
      new Date(iso),
    );
  } catch {
    return iso;
  }
}

export function BuyerSourcingPage({ eventType }: { eventType: SourcingKind }) {
  const { listSourcingEvents } = useSourcingEventsApi();

  const { session } = useAuth();
  const { t } = useI18n();
  const [rows, setRows] = useState<SourcingEventListItem[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const listPath = `/buyer/${eventType}`;
  const copy =
    eventType === 'rfq'
      ? { title: t('rfq.title'), desc: t('rfq.desc'), create: t('rfq.create'), kicker: t('kicker.rfq') }
      : { title: t('rfp.title'), desc: t('rfp.desc'), create: t('rfp.create'), kicker: t('kicker.rfp') };

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      const collected: SourcingEventListItem[] = [];
      let pageNo = 1;
      let total = 0;
      do {
        const res = await listSourcingEvents({
          page: pageNo,
          limit: 100,
        });
        collected.push(...res.data);
        total = res.meta.total;
        pageNo += 1;
        if (res.data.length === 0) break;
      } while (collected.length < total && pageNo <= 10);
      setRows(collected.filter((row) => row.eventType === eventType));
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [session?.token, eventType]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (row) =>
        row.documentNumber.toLowerCase().includes(q) ||
        row.title.toLowerCase().includes(q),
    );
  }, [rows, search]);

  const pageRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  const columns: TableColumnsType<SourcingEventListItem> = [
    {
      title: 'Code',
      dataIndex: 'documentNumber',
      key: 'code',
      render: (num: string, row) => (
        <Link to={`${listPath}/${row.id}`}>
          <strong>{num}</strong>
        </Link>
      ),
    },
    {
      title: 'Title',
      dataIndex: 'title',
      key: 'title',
    },
    {
      title: 'Response deadline',
      dataIndex: 'responseDeadline',
      key: 'deadline',
      render: (iso: string) => formatDate(iso),
    },
    {
      title: 'Quotations',
      key: 'quotations',
      render: (_, row) =>
        row.quotationsOpenedAt ? (
          <StatusTag status="open" label="Open" />
        ) : (
          <span style={{ color: 'var(--ant-color-text-secondary)' }}>Not opened</span>
        ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (s: string) => <StatusTag status={s} />,
    },
    {
      title: '',
      key: 'actions',
      render: (_, row) => (
        <Link to={`${listPath}/${row.id}`}>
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
        kicker={copy.kicker}
        title={copy.title}
        description={copy.desc}
        actions={
          <Link to={`${listPath}/new`}>
            <Button type="primary">{copy.create}</Button>
          </Link>
        }
      />

      <Card variant="borderless">
        <FilterBar>
          <Input.Search
            allowClear
            placeholder="Search by code or title…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 220, maxWidth: 320 }}
            aria-label="Search sourcing events"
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
          dataSource={pageRows}
          locale={{
            emptyText: (
              <Empty
                description={eventType === 'rfq' ? t('rfq.empty') : t('rfp.empty')}
              />
            ),
          }}
          scroll={{ x: 'max-content' }}
          pagination={{
            current: page,
            pageSize,
            total: filtered.length,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50],
            showTotal: (n) => `${n}`,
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