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
import { listSourcingEvents } from '../../api/sourcing-events';
import { useAuth } from '../../context/AuthContext';
import { FilterBar } from '../../components/layout/FilterBar';
import { StatusTag } from '../../components/layout/StatusTag';
import { PageHeader } from '../../components/ui/PageHeader';
import type { SourcingEventListItem } from '../../types/sourcing';

const TABS = [
  { value: 'all', label: 'All events' },
  { value: 'rfq', label: 'RFQ' },
  { value: 'rfp', label: 'RFP' },
] as const;

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' }).format(
      new Date(iso),
    );
  } catch {
    return iso;
  }
}

export function BuyerSourcingPage() {
  const { session } = useAuth();
  const [rows, setRows] = useState<SourcingEventListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] =
    useState<(typeof TABS)[number]['value']>('all');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await listSourcingEvents(session.token, { page, limit: pageSize });
      setRows(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events');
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
      if (activeTab !== 'all' && row.eventType !== activeTab) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        row.documentNumber.toLowerCase().includes(q) ||
        row.title.toLowerCase().includes(q)
      );
    });
  }, [rows, activeTab, search]);

  const columns: TableColumnsType<SourcingEventListItem> = [
    {
      title: 'Code',
      dataIndex: 'documentNumber',
      key: 'code',
      render: (num: string, row) => (
        <Link to={`/buyer/sourcing/${row.id}`}>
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
      title: 'Type',
      dataIndex: 'eventType',
      key: 'type',
      render: (t: string) => t.toUpperCase(),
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
        <Link to={`/buyer/sourcing/${row.id}`}>
          <Button type="link" size="small">
            Open
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        kicker="Procurement / Buyer"
        title="RFQ / RFP"
        description="Create and manage sourcing events from approved purchase requisitions"
        actions={
          <Link to="/buyer/sourcing/new">
            <Button type="primary">Create event</Button>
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

      <Card bordered={false}>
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
          dataSource={filtered}
          locale={{ emptyText: <Empty description="No sourcing events" /> }}
          scroll={{ x: 'max-content' }}
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50],
            showTotal: (t) => `${t} events`,
            onChange: (p, size) => {
              setPage(p);
              setPageSize(size);
            },
          }}
        />
      </Card>
    </>
  );
}