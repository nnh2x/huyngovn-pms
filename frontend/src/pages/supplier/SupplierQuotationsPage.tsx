import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Empty,
  Space,
  Table,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import {
  useSupplierQuotationsApi,
} from '../../api/supplier-quotations';
import { useAuth } from '../../context/AuthContext';
import { FilterBar } from '../../components/layout/FilterBar';
import { StatusTag } from '../../components/layout/StatusTag';
import { PageHeader } from '../../components/ui/PageHeader';
import type { SupplierQuotationListItem } from '../../types/sourcing';
import { useI18n } from '../../i18n/LocaleProvider';

function formatMoney(v: string): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return v;
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(n);
}

export function SupplierQuotationsPage() {
  const { listMySupplierQuotations, submitSupplierQuotation } = useSupplierQuotationsApi();

  const { session } = useAuth();
  const { t } = useI18n();
  const [rows, setRows] = useState<SupplierQuotationListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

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
  }, [session?.token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(id: string): Promise<void> {
    if (!session?.token) return;
    setBusyId(id);
    setError(null);
    try {
      await submitSupplierQuotation(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submit failed');
    } finally {
      setBusyId(null);
    }
  }

  const columns: TableColumnsType<SupplierQuotationListItem> = [
    {
      title: 'Quotation',
      dataIndex: 'documentNumber',
      key: 'documentNumber',
      render: (num: string) => <Typography.Text strong>{num}</Typography.Text>,
    },
    {
      title: 'Event',
      dataIndex: 'sourcingEventId',
      key: 'event',
      render: (id: string) => (
        <Typography.Text type="secondary">{id.slice(0, 8)}…</Typography.Text>
      ),
    },
    {
      title: 'Total',
      dataIndex: 'totalAmount',
      key: 'total',
      align: 'right',
      render: (v: string) => formatMoney(v),
    },
    {
      title: 'Revision',
      dataIndex: 'revisionNumber',
      key: 'revision',
      render: (n: number) => `v${n}`,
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
        <Space wrap>
          <Link to={`/supplier/quotations/${row.id}`}>
            <Button>Open</Button>
          </Link>
          {row.status === 'draft' ? (
            <Button
              type="primary"
              disabled={busyId === row.id}
              loading={busyId === row.id}
              onClick={() => void submit(row.id)}
            >
              Submit
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <div className="ws-list">
      <PageHeader
        kicker={t('kicker.supplierSourcing')}
        title={t('quotations.title')}
        description={t('quotations.desc')}
        actions={
          <Link to="/supplier/invitations">
            <Button type="primary">From invitations</Button>
          </Link>
        }
      />

      <Card variant="borderless">
        <FilterBar>
          <Button onClick={() => void load()}>Refresh</Button>
        </FilterBar>

        {error ? (
          <Alert
            type="error"
            message={error}
            showIcon
            style={{ marginBottom: 16 }}
          />
        ) : null}

        <Table
          rowKey="id"
          size="middle"
          loading={loading}
          columns={columns}
          dataSource={rows}
          locale={{
            emptyText: (
              <Empty description="No quotations yet. Accept an invitation, then create a quote from the invitations inbox." />
            ),
          }}
          scroll={{ x: 'max-content' }}
          pagination={{
            pageSize: 20,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50],
            showTotal: (t) => `${t} quotations`,
          }}
        />
      </Card>
    </div>
  );
}