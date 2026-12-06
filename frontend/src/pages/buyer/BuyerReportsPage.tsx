import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Input,
  List,
  Pagination,
  Row,
  Skeleton,
  Table,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import {
  useAuditApi,
} from '../../api/audit';
import {
  useProcurementDashboardApi,
} from '../../api/procurement-dashboard';
import { useAuth } from '../../context/AuthContext';
import { FilterBar } from '../../components/layout/FilterBar';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import type { AuditEvent } from '../../api/audit';
import type { ProcurementDashboard } from '../../types/procurement-dashboard';
import { useI18n } from '../../i18n/LocaleProvider';

const AUDIT_PAGE_SIZE = 25;

function formatMoney(v: string): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return v;
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(n);
}

function auditToCsv(rows: AuditEvent[]): string {
  const header = [
    'id',
    'action',
    'resourceType',
    'resourceId',
    'actorUserId',
    'createdAt',
  ];
  const escape = (v: string | null) => {
    const s = v ?? '';
    if (s.includes(',') || s.includes('"')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const lines = [header.join(',')];
  for (const row of rows) {
    lines.push(
      [
        row.id,
        row.action,
        row.resourceType,
        row.resourceId,
        row.actorUserId,
        row.createdAt,
      ]
        .map((c) => escape(c))
        .join(','),
    );
  }
  return lines.join('\n');
}

export function BuyerReportsPage() {
  const { getProcurementDashboard } = useProcurementDashboardApi();
  const { listAuditEvents } = useAuditApi();

  const { session } = useAuth();
  const { t } = useI18n();
  const [dash, setDash] = useState<ProcurementDashboard | null>(null);
  const [dashLoading, setDashLoading] = useState(true);
  const [auditRows, setAuditRows] = useState<AuditEvent[]>([]);
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditResourceType, setAuditResourceType] = useState('');
  const [auditAction, setAuditAction] = useState('');
  const [auditLoading, setAuditLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAudit = useCallback(async () => {
    if (!session?.token) return;
    setAuditLoading(true);
    try {
      const res = await listAuditEvents({
        page: auditPage,
        limit: AUDIT_PAGE_SIZE,
        resourceType: auditResourceType.trim() || undefined,
        action: auditAction.trim() || undefined,
      });
      setAuditRows(res.data);
      setAuditTotal(res.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Audit load failed');
    } finally {
      setAuditLoading(false);
    }
  }, [session?.token, auditPage, auditResourceType, auditAction]);

  useEffect(() => {
    if (!session?.token) return;
    setDashLoading(true);
    void (async () => {
      try {
        setDash(await getProcurementDashboard());
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load');
      } finally {
        setDashLoading(false);
      }
    })();
  }, [session?.token]);

  useEffect(() => {
    void loadAudit();
  }, [loadAudit]);

  const auditColumns: TableColumnsType<AuditEvent> = useMemo(
    () => [
      {
        title: 'Time',
        dataIndex: 'createdAt',
        key: 'time',
        render: (iso: string) =>
          new Intl.DateTimeFormat('vi-VN', {
            dateStyle: 'medium',
            timeStyle: 'short',
          }).format(new Date(iso)),
      },
      { title: 'Action', dataIndex: 'action', key: 'action' },
      {
        title: 'Resource',
        key: 'resource',
        render: (_, row) => (
          <Typography.Text type="secondary">
            {row.resourceType}
            {row.resourceId ? ` · ${row.resourceId.slice(0, 8)}…` : ''}
          </Typography.Text>
        ),
      },
      {
        title: 'Actor',
        key: 'actor',
        render: (_, row) => (
          <Typography.Text type="secondary">
            {row.actorUserId?.slice(0, 8) ?? '—'}…
          </Typography.Text>
        ),
      },
    ],
    [],
  );

  function downloadCsv(): void {
    const blob = new Blob([auditToCsv(auditRows)], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit-events-page-${auditPage}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="ws-list">
      <PageHeader
        kicker={t('kicker.insights')}
        title={t('reports.title')}
        description={t('reports.desc')}
      />
      {error ? (
        <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
      ) : null}

      {dashLoading ? (
        <Skeleton active paragraph={{ rows: 2 }} style={{ marginBottom: 16 }} />
      ) : dash ? (
        <>
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} lg={6}>
              <StatCard
                label="Purchase requisitions"
                value={String(dash.purchaseRequisitions.total)}
                hint="All statuses"
              />
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <StatCard
                label="Purchase orders"
                value={String(dash.purchaseOrders.total)}
                hint="All statuses"
              />
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <StatCard
                label="Issued PO value"
                value={formatMoney(dash.purchaseOrders.issuedTotalAmount)}
                hint="Issued only"
              />
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <StatCard
                label="Open shipments"
                value={String(dash.delivery.openShipments)}
                hint="Fulfillment"
              />
            </Col>
          </Row>
          <Card
            title={t('reports.spend')}
            variant="borderless"
            style={{ marginTop: 16 }}
          >
            <List
              dataSource={dash.spend.bySupplier}
              renderItem={(row) => (
                <List.Item>
                  {row.supplierTenantId.slice(0, 8)}… —{' '}
                  {formatMoney(row.totalAmount)} ({row.orderCount} POs)
                </List.Item>
              )}
            />
          </Card>
        </>
      ) : null}

      <Card title={t('reports.audit')} variant="borderless" style={{ marginTop: 16 }}>
        <FilterBar>
          <Input
            allowClear
            placeholder="Resource type"
            value={auditResourceType}
            onChange={(e) => {
              setAuditPage(1);
              setAuditResourceType(e.target.value);
            }}
            style={{ width: 180 }}
          />
          <Input
            allowClear
            placeholder="Action contains"
            value={auditAction}
            onChange={(e) => {
              setAuditPage(1);
              setAuditAction(e.target.value);
            }}
            style={{ width: 180 }}
          />
          <Button
            disabled={auditRows.length === 0}
            onClick={downloadCsv}
          >
            Export page to CSV
          </Button>
        </FilterBar>

        <Table
          rowKey="id"
          size="middle"
          loading={auditLoading}
          columns={auditColumns}
          dataSource={auditRows}
          pagination={false}
          scroll={{ x: 'max-content' }}
        />

        {auditTotal > AUDIT_PAGE_SIZE ? (
          <Pagination
            style={{ marginTop: 16 }}
            current={auditPage}
            pageSize={AUDIT_PAGE_SIZE}
            total={auditTotal}
            showSizeChanger={false}
            onChange={(p) => setAuditPage(p)}
            showTotal={(total) => `Page ${auditPage} · ${total} events`}
          />
        ) : null}
      </Card>
    </div>
  );
}