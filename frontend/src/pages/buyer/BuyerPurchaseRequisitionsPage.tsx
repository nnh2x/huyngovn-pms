import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Empty,
  Input,
  Row,
  Segmented,
  Select,
  Space,
  Statistic,
  Table,
} from 'antd';
import type { TableColumnsType } from 'antd';
import dayjs from 'dayjs';
import { listOrgUnits } from '../../api/organization';
import { listPurchaseRequisitions } from '../../api/purchase-requisitions';
import { useAuth } from '../../context/AuthContext';
import { FilterBar } from '../../components/layout/FilterBar';
import { StatusTag } from '../../components/layout/StatusTag';
import { PageHeader } from '../../components/ui/PageHeader';
import { downloadTextFile, rowsToCsv } from '../../utils/csv';
import type { PurchaseRequisitionListItem } from '../../types/purchase-requisition';

const STATUS_OPTIONS = [
  { value: '', label: 'Status: All' },
  { value: 'draft', label: 'Status: draft' },
  { value: 'pending_approval', label: 'Status: pending approval' },
  { value: 'approved', label: 'Status: approved' },
  { value: 'closed', label: 'Status: closed' },
  { value: 'cancelled', label: 'Status: cancelled' },
];

const PR_TABS = [
  { value: 'all', label: 'All requests' },
  { value: 'drafts', label: 'My drafts' },
  { value: 'approval', label: 'Awaiting approval' },
] as const;

function formatMoney(v: string): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return v;
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(n);
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function BuyerPurchaseRequisitionsPage() {
  const { session } = useAuth();
  const [rows, setRows] = useState<PurchaseRequisitionListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [activeTab, setActiveTab] =
    useState<(typeof PR_TABS)[number]['value']>('all');
  const [orgUnitId, setOrgUnitId] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [orgUnits, setOrgUnits] = useState<
    { id: string; code: string; name: string }[]
  >([]);
  const [exporting, setExporting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session?.token) return;
    void listOrgUnits(session.token, { limit: 200 })
      .then((res) =>
        setOrgUnits(
          res.data.map((u) => ({ id: u.id, code: u.code, name: u.name })),
        ),
      )
      .catch(() => undefined);
  }, [session?.token]);

  useEffect(() => {
    if (activeTab === 'drafts') setStatus('draft');
    else if (activeTab === 'approval') setStatus('pending_approval');
    else if (activeTab === 'all') setStatus('');
  }, [activeTab]);

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await listPurchaseRequisitions(session.token, {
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
    page,
    pageSize,
    q,
    status,
    orgUnitId,
    createdFrom,
    createdTo,
  ]);

  async function exportCsv(): Promise<void> {
    if (!session?.token) return;
    setExporting(true);
    setError(null);
    try {
      const res = await listPurchaseRequisitions(session.token, {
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
        title: 'Drafts',
        value: rows.filter((r) => r.status === 'draft').length,
        suffix: 'on page',
      },
      {
        title: 'Awaiting approval',
        value: rows.filter((r) => r.status === 'pending_approval').length,
        suffix: 'on page',
      },
      {
        title: 'Approved',
        value: rows.filter((r) => r.status === 'approved').length,
        suffix: 'on page',
      },
      {
        title: 'In list',
        value: total,
        suffix: 'matching filter',
      },
    ],
    [rows, total],
  );

  const columns: TableColumnsType<PurchaseRequisitionListItem> = [
    {
      title: 'PR number',
      dataIndex: 'documentNumber',
      key: 'documentNumber',
      render: (num, row) => (
        <Link to={`/buyer/purchase-requisitions/${row.id}`}>
          <strong>{num}</strong>
        </Link>
      ),
    },
    {
      title: 'Requester / department',
      key: 'requester',
      render: () => '—',
    },
    {
      title: 'Need by',
      key: 'needBy',
      render: () => '—',
    },
    {
      title: 'Estimated total',
      dataIndex: 'totalAmount',
      key: 'totalAmount',
      align: 'right',
      render: (v: string) => formatMoney(v),
    },
    {
      title: 'Budget',
      dataIndex: 'budgetStatus',
      key: 'budgetStatus',
      render: (s: string) => <StatusTag status={s} />,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (s: string) => <StatusTag status={s} />,
    },
    {
      title: 'Updated',
      dataIndex: 'updatedAt',
      key: 'updatedAt',
      render: (v: string) => formatDate(v),
    },
  ];

  return (
    <>
      <PageHeader
        kicker="Procurement / Buyer"
        title="Purchase requisitions"
        description="Create, track and amend requests with line-level budget allocation"
        actions={
          <Link to="/buyer/purchase-requisitions/new">
            <Button type="primary">Create requisition</Button>
          </Link>
        }
      />

      <Segmented
        value={activeTab}
        options={PR_TABS.map((t) => ({ value: t.value, label: t.label }))}
        onChange={(value) => {
          setActiveTab(value as (typeof PR_TABS)[number]['value']);
          setPage(1);
        }}
        style={{ marginBottom: 16 }}
      />

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        {summaryKpis.map((k) => (
          <Col key={k.title} xs={12} sm={12} md={6}>
            <Card size="small" bordered={false}>
              <Statistic
                title={k.title}
                value={k.value}
                suffix={
                  <span style={{ fontSize: 12, fontWeight: 400 }}>
                    {k.suffix}
                  </span>
                }
              />
            </Card>
          </Col>
        ))}
      </Row>

      <Card bordered={false}>
        <FilterBar>
          <Input.Search
            allowClear
            placeholder="Search by document, owner or reference…"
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
            options={STATUS_OPTIONS}
            onChange={(value) => {
              setStatus(value);
              setActiveTab('all');
              setPage(1);
            }}
            style={{ minWidth: 180 }}
            aria-label="Status filter"
          />
          <DatePicker
            placeholder="Created from"
            value={createdFrom ? dayjs(createdFrom) : null}
            onChange={(d) => {
              setCreatedFrom(d ? d.format('YYYY-MM-DD') : '');
              setPage(1);
            }}
            style={{ width: 140 }}
          />
          <DatePicker
            placeholder="Created to"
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
              setOrgUnitId(value);
              setPage(1);
            }}
            style={{ minWidth: 200 }}
            placeholder="Org: All"
            allowClear
            options={[
              { value: '', label: 'Org: All' },
              ...orgUnits.map((u) => ({
                value: u.id,
                label: `${u.code} — ${u.name}`,
              })),
            ]}
          />
          <Space wrap>
            <Button loading={exporting} onClick={() => void exportCsv()}>
              Export CSV
            </Button>
            <Button onClick={() => void load()}>Refresh</Button>
          </Space>
        </FilterBar>

        {error ? (
          <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
        ) : null}

        <Table
          rowKey="id"
          size="middle"
          loading={loading}
          columns={columns}
          dataSource={rows}
          locale={{
            emptyText: (
              <Empty description="No PRs match the current filters." />
            ),
          }}
          scroll={{ x: 'max-content' }}
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50],
            showTotal: (t) => `${t} records`,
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