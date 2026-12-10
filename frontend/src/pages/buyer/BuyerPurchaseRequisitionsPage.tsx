import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, DatePicker, Input, Segmented, Select, Space } from 'antd';
import dayjs from 'dayjs';
import { useOrganizationApi } from '../../api/organization';
import { usePurchaseRequisitionsApi } from '../../api/purchase-requisitions';
import { FilterBar } from '../../components/layout/FilterBar';
import { StatusTag } from '../../components/layout/StatusTag';
import { ListWorkspace, SummaryChip } from '../../components/layout/workspaces';
import {
  EnterpriseTable,
  type EnterpriseColumnsType,
} from '../../components/ui/EnterpriseTable';
import { ErrorState } from '../../components/ui/ErrorState';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/LocaleProvider';
import type { PurchaseRequisitionListItem } from '../../types/purchase-requisition';
import {
  PurchaseRequisitionStatus,
  PurchaseRequisitionTab,
} from '../../types/enums';
import { downloadTextFile, rowsToCsv } from '../../utils/csv';
import { formatDate, formatMoney } from '../../utils/format';

import type { MessageKey } from '../../i18n/messages';

type PrTabOption = { value: PurchaseRequisitionTab; labelKey: MessageKey };

const PR_TABS: PrTabOption[] = [
  { value: PurchaseRequisitionTab.All, labelKey: 'pr.tab.all' },
  { value: PurchaseRequisitionTab.Drafts, labelKey: 'pr.tab.drafts' },
  { value: PurchaseRequisitionTab.Approval, labelKey: 'pr.tab.approval' },
];

export function BuyerPurchaseRequisitionsPage() {
  const { listPurchaseRequisitions } = usePurchaseRequisitionsApi();
  const { listOrgUnits } = useOrganizationApi();

  const { session } = useAuth();
  const { t, locale } = useI18n();
  const [rows, setRows] = useState<PurchaseRequisitionListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<PurchaseRequisitionStatus | ''>('');
  const [activeTab, setActiveTab] =
    useState<PurchaseRequisitionTab>(PurchaseRequisitionTab.All);
  const [orgUnitId, setOrgUnitId] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [orgUnits, setOrgUnits] = useState<
    { id: string; code: string; name: string }[]
  >([]);
  const [exporting, setExporting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const statusOptions = useMemo(
    () => [
      { value: '', label: t('pr.filter.all') },
      { value: PurchaseRequisitionStatus.Draft, label: t('status.draft') },
      { value: PurchaseRequisitionStatus.PendingApproval, label: t('status.pending_approval') },
      { value: PurchaseRequisitionStatus.Approved, label: t('status.approved') },
      { value: PurchaseRequisitionStatus.Closed, label: t('status.closed') },
      { value: PurchaseRequisitionStatus.Cancelled, label: t('status.cancelled') },
    ],
    [t],
  );

  useEffect(() => {
    if (!session?.token) return;
    void listOrgUnits({ limit: 200 })
      .then((res) =>
        setOrgUnits(
          res.data.map((u) => ({ id: u.id, code: u.code, name: u.name })),
        ),
      )
      .catch(() => undefined);
  }, [session?.token, listOrgUnits]);

  useEffect(() => {
    if (activeTab === PurchaseRequisitionTab.Drafts) setStatus(PurchaseRequisitionStatus.Draft);
    else if (activeTab === PurchaseRequisitionTab.Approval) setStatus(PurchaseRequisitionStatus.PendingApproval);
    else if (activeTab === PurchaseRequisitionTab.All) setStatus('');
  }, [activeTab]);

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await listPurchaseRequisitions({
        tenantId: session.tenantId ?? undefined,
        page,
        limit: pageSize,
        q: q.trim() || undefined,
        status: status || undefined,
        orgUnitId: orgUnitId || undefined,
        createdFrom: createdFrom || undefined,
        createdTo: createdTo || undefined,
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load PRs');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [
    session?.token,
    session?.tenantId,
    page,
    pageSize,
    q,
    status,
    orgUnitId,
    createdFrom,
    createdTo,
    listPurchaseRequisitions,
  ]);

  async function exportCsv(): Promise<void> {
    if (!session?.token) return;
    setExporting(true);
    setError(null);
    try {
      const res = await listPurchaseRequisitions({
        tenantId: session.tenantId ?? undefined,
        page: 1,
        limit: 500,
        q: q.trim() || undefined,
        status: status || undefined,
        orgUnitId: orgUnitId || undefined,
        createdFrom: createdFrom || undefined,
        createdTo: createdTo || undefined,
      });
      const csv = rowsToCsv(
        [
          'documentNumber',
          'status',
          'totalAmount',
          'budgetStatus',
          'createdAt',
          'updatedAt',
        ],
        res.data.map((r) => [
          r.documentNumber,
          r.status,
          r.totalAmount,
          r.budgetStatus,
          r.createdAt,
          r.updatedAt,
        ]),
      );
      downloadTextFile(
        `purchase-requisitions-${new Date().toISOString().slice(0, 10)}.csv`,
        csv,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  }

  useEffect(() => {
    void load();
  }, [load]);

  const summaryKpis = useMemo(
    () => [
      {
        title: t('pr.kpi.drafts'),
        value: rows.filter((r) => r.status === 'draft').length,
        suffix: t('pr.kpi.onPage'),
      },
      {
        title: t('pr.kpi.awaiting'),
        value: rows.filter((r) => r.status === 'pending_approval').length,
        suffix: t('pr.kpi.onPage'),
      },
      {
        title: t('pr.kpi.approved'),
        value: rows.filter((r) => r.status === 'approved').length,
        suffix: t('pr.kpi.onPage'),
      },
      {
        title: t('pr.kpi.inList'),
        value: total,
        suffix: t('pr.kpi.matching'),
      },
    ],
    [rows, total, t],
  );

  const columns: EnterpriseColumnsType<PurchaseRequisitionListItem> = [
    {
      title: t('pr.col.number'),
      dataIndex: 'documentNumber',
      key: 'documentNumber',
      // Per-column API search: filters.q maps to the list API's `q` param.
      searchKey: 'q',
      searchPlaceholder: t('pr.search'),
      render: (num, row) => (
        <Link to={`/buyer/purchase-requisitions/${row.id}`}>
          <strong>{num}</strong>
        </Link>
      ),
    },
    {
      title: t('pr.col.total'),
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      align: 'right',
      render: (v: string) => formatMoney(v, 'VND', locale),
    },
    {
      title: t('pr.col.budget'),
      dataIndex: 'budgetStatus',
      key: 'budgetStatus',
      render: (s: string) => <StatusTag status={s} />,
    },
    {
      title: t('pr.col.status'),
      dataIndex: 'status',
      key: 'status',
      render: (s: string) => <StatusTag status={s} />,
    },
    {
      title: t('pr.col.updated'),
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      render: (v: string) => formatDate(v, locale, true),
    },
  ];

  return (
    <ListWorkspace
      kicker={t('kicker.buyer')}
      title={t('pr.title')}
      description={t('pr.desc')}
      actions={
        <Link to="/buyer/purchase-requisitions/new">
          <Button type="primary">{t('pr.create')}</Button>
        </Link>
      }
      tabs={
        <Segmented
          value={activeTab}
          options={PR_TABS.map((tab) => ({
            value: tab.value,
            label: t(tab.labelKey),
          }))}
          onChange={(value) => {
            setActiveTab(value as PurchaseRequisitionTab);
            setPage(1);
          }}
        />
      }
      summary={summaryKpis.map((k) => (
        <SummaryChip key={k.title} label={`${k.title} · ${k.suffix}`} value={k.value} />
      ))}
    >
      <Card variant="borderless">
        <FilterBar>
          <Input.Search
            allowClear
            placeholder={t('pr.search')}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            onSearch={() => void load()}
            style={{ minWidth: 260, maxWidth: 360 }}
          />
          <Select
            value={status}
            options={statusOptions}
            onChange={(value) => {
              setStatus(value);
              setActiveTab(PurchaseRequisitionTab.All);
              setPage(1);
            }}
            style={{ minWidth: 180 }}
            aria-label={t('pr.col.status')}
          />
          <DatePicker
            placeholder={t('pr.filter.from')}
            value={createdFrom ? dayjs(createdFrom) : null}
            onChange={(d) => {
              setCreatedFrom(d ? d.format('YYYY-MM-DD') : '');
              setPage(1);
            }}
            style={{ width: 140 }}
          />
          <DatePicker
            placeholder={t('pr.filter.to')}
            value={createdTo ? dayjs(createdTo) : null}
            onChange={(d) => {
              setCreatedTo(d ? d.format('YYYY-MM-DD') : '');
              setPage(1);
            }}
            style={{ width: 140 }}
          />
          <Select
            value={orgUnitId}
            onChange={(value) => {
              setOrgUnitId(value ?? '');
              setPage(1);
            }}
            style={{ minWidth: 200 }}
            placeholder={t('pr.filter.orgAll')}
            allowClear
            options={[
              { value: '', label: t('pr.filter.orgAll') },
              ...orgUnits.map((u) => ({
                value: u.id,
                label: `${u.code} — ${u.name}`,
              })),
            ]}
          />
          <Space wrap>
            <Button loading={exporting} onClick={() => void exportCsv()}>
              {t('common.export')}
            </Button>
            <Button onClick={() => void load()}>{t('common.refresh')}</Button>
          </Space>
        </FilterBar>

        {error ? (
          <ErrorState
            message={error}
            onRetry={() => void load()}
            style={{ marginBottom: 16 }}
          />
        ) : null}

        <EnterpriseTable<PurchaseRequisitionListItem>
          tableId="buyer-purchase-requisitions"
          onColumnSearch={(filters) => {
            setQ(filters.q ?? '');
            setPage(1);
          }}
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={rows}
          emptyText={t('pr.empty')}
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
    </ListWorkspace>
  );
}
