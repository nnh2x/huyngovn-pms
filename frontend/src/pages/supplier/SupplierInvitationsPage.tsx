import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Card, Empty, Space, Table, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import {
  useSourcingInvitationsApi,
} from '../../api/sourcing-invitations';
import { useAuth } from '../../context/AuthContext';
import { FilterBar } from '../../components/layout/FilterBar';
import { StatusTag } from '../../components/layout/StatusTag';
import { PageHeader } from '../../components/ui/PageHeader';
import type { SourcingInvitationInboxItem } from '../../types/sourcing';
import { useI18n } from '../../i18n/LocaleProvider';

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' }).format(
      new Date(iso),
    );
  } catch {
    return iso;
  }
}

export function SupplierInvitationsPage() {
  const { listSupplierInvitationInbox, acceptSourcingInvitation, declineSourcingInvitation } = useSourcingInvitationsApi();

  const { session } = useAuth();
  const { t } = useI18n();
  const [rows, setRows] = useState<SourcingInvitationInboxItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      const data = await listSupplierInvitationInbox();
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load inbox');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [session?.token, session?.tenantId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function respond(
    id: string,
    action: 'accept' | 'decline',
  ): Promise<void> {
    if (!session?.token) return;
    setBusyId(id);
    setError(null);
    try {
      if (action === 'accept') {
        await acceptSourcingInvitation(id);
      } else {
        await declineSourcingInvitation(id);
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusyId(null);
    }
  }

  const columns: TableColumnsType<SourcingInvitationInboxItem> = [
    {
      title: 'Event',
      key: 'event',
      render: (_, row) => (
        <>
          <Typography.Text strong>
            {row.sourcingEventId.slice(0, 8)}…
          </Typography.Text>
          <br />
          <Typography.Text type="secondary">
            Invitation {row.id.slice(0, 8)}…
          </Typography.Text>
        </>
      ),
    },
    {
      title: 'Invited',
      dataIndex: 'createdAt',
      key: 'invited',
      render: (iso: string) => formatDate(iso),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (s: string) => <StatusTag status={s} />,
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, row) => {
        if (row.status === 'pending') {
          return (
            <Space wrap>
              <Button
                type="primary"
                disabled={busyId === row.id}
                loading={busyId === row.id}
                onClick={() => void respond(row.id, 'accept')}
              >
                Accept
              </Button>
              <Button
                disabled={busyId === row.id}
                onClick={() => void respond(row.id, 'decline')}
              >
                Decline
              </Button>
            </Space>
          );
        }
        if (row.status === 'accepted') {
          return (
            <Link to={`/supplier/quotations/new?invitationId=${row.id}`}>
              <Button type="primary">Create quotation</Button>
            </Link>
          );
        }
        return <Typography.Text type="secondary">—</Typography.Text>;
      },
    },
  ];

  return (
    <div className="ws-list">
      <PageHeader
        kicker={t('kicker.supplierSourcing')}
        title={t('invitations.title')}
        description={t('invitations.desc')}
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
            emptyText: <Empty description="No invitations in your inbox." />,
          }}
          scroll={{ x: 'max-content' }}
          pagination={{
            pageSize: 20,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50],
            showTotal: (t) => `${t} invitations`,
          }}
        />
      </Card>
    </div>
  );
}