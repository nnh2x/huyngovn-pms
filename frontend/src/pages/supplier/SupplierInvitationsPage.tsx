import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { App as AntApp, Button, Card, Space, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import { useSourcingInvitationsApi } from '../../api/sourcing-invitations';
import { useSupplierQuotationsApi } from '../../api/supplier-quotations';
import { KeywordSearchPanel } from '../../components/ui/CollapsibleSearchPanel';
import { TableToolbar } from '../../components/ui/TableToolbar';
import { StatusTag } from '../../components/layout/StatusTag';
import { confirmDialog } from '../../components/ui/ConfirmDialog';
import { EnterpriseTable } from '../../components/ui/EnterpriseTable';
import { ErrorState } from '../../components/ui/ErrorState';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/LocaleProvider';
import type { SourcingInvitationInboxItem } from '../../types/sourcing';
import { formatDate } from '../../utils/format';

export function SupplierInvitationsPage() {
  const {
    listSupplierInvitationInbox,
    acceptSourcingInvitation,
    declineSourcingInvitation,
  } = useSourcingInvitationsApi();
  const { listMySupplierQuotations } = useSupplierQuotationsApi();
  const { message } = AntApp.useApp();

  const { session } = useAuth();
  const { t, locale } = useI18n();
  const [rows, setRows] = useState<SourcingInvitationInboxItem[]>([]);
  const [activeQuoteByInvitation, setActiveQuoteByInvitation] = useState<
    Record<string, { id: string; status: string }>
  >({});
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
        row.sourcingEventId.toLowerCase().includes(q) ||
        row.status.toLowerCase().includes(q),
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
      const [data, mine] = await Promise.all([
        listSupplierInvitationInbox(),
        listMySupplierQuotations().catch(() => []),
      ]);
      setRows(data);
      const byInvitation: Record<string, { id: string; status: string }> = {};
      for (const q of mine) {
        const invId = q.sourcingEventSupplierInvitationId;
        if (
          invId &&
          (q.status === 'draft' || q.status === 'submitted') &&
          !byInvitation[invId]
        ) {
          byInvitation[invId] = { id: q.id, status: q.status };
        }
      }
      setActiveQuoteByInvitation(byInvitation);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load inbox');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [session?.token, session?.tenantId, listSupplierInvitationInbox, listMySupplierQuotations]);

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
      message.success(t('common.saved'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusyId(null);
    }
  }

  const columns: TableColumnsType<SourcingInvitationInboxItem> = [
    {
      title: t('supplier.inv.col.event'),
      key: 'event',
      render: (_, row) => (
        <Typography.Text strong copyable={{ text: row.sourcingEventId }}>
          #{row.sourcingEventId.slice(0, 8)}
        </Typography.Text>
      ),
    },
    {
      title: t('supplier.inv.col.invited'),
      dataIndex: 'createdAt',
      key: 'invited',
      render: (iso: string) => formatDate(iso, locale),
    },
    {
      title: t('common.status'),
      dataIndex: 'status',
      key: 'status',
      render: (s: string) => <StatusTag status={s} />,
    },
    {
      title: t('common.actions'),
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
                {t('supplier.inv.accept')}
              </Button>
              <Button
                danger
                disabled={busyId === row.id}
                onClick={() =>
                  confirmDialog({
                    title: t('supplier.inv.confirmDeclineTitle'),
                    content: t('supplier.inv.confirmDeclineDesc'),
                    okText: t('supplier.inv.decline'),
                    cancelText: t('common.cancel'),
                    danger: true,
                    onOk: () => respond(row.id, 'decline'),
                  })
                }
              >
                {t('supplier.inv.decline')}
              </Button>
            </Space>
          );
        }
        if (row.status === 'accepted') {
          const active = activeQuoteByInvitation[row.id];
          if (active) {
            return (
              <Link to={`/supplier/quotations/${active.id}`}>
                <Button type="primary">
                  {active.status === 'draft'
                    ? t('supplier.inv.continueQuote')
                    : t('common.open')}
                </Button>
              </Link>
            );
          }
          return (
            <Link to={`/supplier/quotations/new?invitationId=${row.id}`}>
              <Button type="primary">{t('supplier.inv.createQuote')}</Button>
            </Link>
          );
        }
        return <Typography.Text type="secondary">—</Typography.Text>;
      },
    },
  ];

  return (
    <div className="ws-list ws-list--fill">
      <PageHeader
        kicker={t('kicker.supplierSourcing')}
        title={t('invitations.title')}
        description={t('invitations.desc')}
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

        <EnterpriseTable<SourcingInvitationInboxItem>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={filteredRows}
          emptyText={t('supplier.inv.empty')}
        />
      </Card>
    </div>
  );
}
