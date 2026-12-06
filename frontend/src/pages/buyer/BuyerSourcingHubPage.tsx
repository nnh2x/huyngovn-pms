import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Card, Empty, Table } from 'antd';
import type { TableColumnsType } from 'antd';
import {
  useSourcingEventsApi,
} from '../../api/sourcing-events';
import { useAuth } from '../../context/AuthContext';
import { StatusTag } from '../../components/layout/StatusTag';
import { PageHeader } from '../../components/ui/PageHeader';
import type { SourcingEventListItem } from '../../types/sourcing';

type Props = {
  kicker: string;
  title: string;
  description: string;
  defaultTab: 'evaluation' | 'quotes';
};

export function BuyerSourcingHubPage({
  kicker,
  title,
  description,
  defaultTab,
}: Props) {
  const { listSourcingEvents } = useSourcingEventsApi();

  const { session } = useAuth();
  const [rows, setRows] = useState<SourcingEventListItem[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    try {
      const res = await listSourcingEvents({ limit: 50 });
      setRows(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [session?.token]);

  useEffect(() => {
    void load();
  }, [load]);

  const columns: TableColumnsType<SourcingEventListItem> = [
    {
      title: 'Event',
      dataIndex: 'documentNumber',
      key: 'event',
    },
    {
      title: 'Title',
      dataIndex: 'title',
      key: 'title',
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
        <Link to={`/buyer/${row.eventType}/${row.id}?tab=${defaultTab}`}>
          <Button type="link" size="small">
            Open
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <div className="ws-list">
      <PageHeader kicker={kicker} title={title} description={description} />

      <Card variant="borderless">
        {error ? (
          <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
        ) : null}

        <Table
          rowKey="id"
          size="middle"
          loading={loading}
          columns={columns}
          dataSource={rows}
          locale={{ emptyText: <Empty description="No sourcing events" /> }}
          scroll={{ x: 'max-content' }}
          pagination={{
            current: page,
            pageSize,
            total: rows.length,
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
    </div>
  );
}