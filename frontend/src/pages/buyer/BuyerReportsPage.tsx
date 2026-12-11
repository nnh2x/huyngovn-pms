import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  Col,
  Input,
  List,
  Pagination,
  Row,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { useAuditApi, type AuditEvent } from '../../api/audit';
import { useProcurementDashboardApi } from '../../api/procurement-dashboard';
import { CollapsibleSearchPanel, FilterField, SearchFilterForm } from '../../components/ui/CollapsibleSearchPanel';
import { TableToolbar } from '../../components/ui/TableToolbar';
import { EnterpriseTable } from '../../components/ui/EnterpriseTable';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { useAuth } from '../../context/AuthContext';
import { useSupplierLookup } from '../../hooks/useSupplierLookup';
import { useI18n } from '../../i18n/LocaleProvider';
import type { ProcurementDashboard } from '../../types/procurement-dashboard';
import { formatDate, formatMoney } from '../../utils/format';

const AUDIT_PAGE_SIZE = 25;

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
  const { getSupplierLabel } = useSupplierLookup();

  const { session } = useAuth();
  const { t, locale } = useI18n();
  const [dash, setDash] = useState<ProcurementDashboard | null>(null);
  const [dashLoading, setDashLoading] = useState(true);
  const [auditRows, setAuditRows] = useState<AuditEvent[]>([]);
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditResourceType, setAuditResourceType] = useState('');
  const [auditAction, setAuditAction] = useState('');
  const [auditResourceDraft, setAuditResourceDraft] = useState('');
  const [auditActionDraft, setAuditActionDraft] = useState('');

  function applyAuditSearch() {
    setAuditResourceType(auditResourceDraft);
    setAuditAction(auditActionDraft);
    setAuditPage(1);
  }

  function resetAuditSearch() {
    setAuditResourceDraft('');
    setAuditResourceType('');
    setAuditActionDraft('');
    setAuditAction('');
    setAuditPage(1);
  }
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
  }, [session?.token, auditPage, auditResourceType, auditAction, listAuditEvents]);

  const loadDashboard = useCallback(async () => {
    if (!session?.token) return;
    setDashLoading(true);
    try {
      setDash(await getProcurementDashboard());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setDashLoading(false);
    }
  }, [session?.token, getProcurementDashboard]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    void loadAudit();
  }, [loadAudit]);

  const auditColumns: TableColumnsType<AuditEvent> = useMemo(
    () => [
      {
        title: t('reports.audit.col.time'),
        dataIndex: 'createdAt',
        key: 'time',
        render: (iso: string) => formatDate(iso, locale, true),
      },
      { title: t('reports.audit.col.action'), dataIndex: 'action', key: 'action' },
      {
        title: t('reports.audit.col.resource'),
        key: 'resource',
        render: (_, row) => (
          <Typography.Text
            type="secondary"
            copyable={row.resourceId ? { text: row.resourceId } : false}
          >
            {row.resourceType}
            {row.resourceId ? ` · #${row.resourceId.slice(0, 8)}` : ''}
          </Typography.Text>
        ),
      },
      {
        title: t('reports.audit.col.actor'),
        key: 'actor',
        render: (_, row) =>
          row.actorUserId ? (
            <Typography.Text type="secondary" copyable={{ text: row.actorUserId }}>
              #{row.actorUserId.slice(0, 8)}
            </Typography.Text>
          ) : (
            <Typography.Text type="secondary">—</Typography.Text>
          ),
      },
    ],
    [t, locale],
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
        <ErrorState
          message={error}
          onRetry={() => {
            void loadDashboard();
            void loadAudit();
          }}
          style={{ marginBottom: 16 }}
        />
      ) : null}

      {dashLoading ? (
        <LoadingSkeleton variant="dashboard" showHeader={false} tabs={0} statCards={4} />
      ) : dash ? (
        <>
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} lg={6}>
              <StatCard
                label={t('reports.kpi.totalPr')}
                value={String(dash.purchaseRequisitions.total)}
                hint={t('dash.kpi.openPrHint')}
              />
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <StatCard
                label={t('reports.kpi.pendingPr')}
                value={String(
                  dash.purchaseRequisitions.countsByStatus.pending_approval ?? 0,
                )}
                hint={t('dash.kpi.pendingHint')}
              />
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <StatCard
                label={t('reports.kpi.issuedPo')}
                value={formatMoney(dash.purchaseOrders.issuedTotalAmount, 'VND', locale)}
                hint={`${dash.purchaseOrders.total} PO`}
              />
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <StatCard
                label={t('reports.kpi.openShip')}
                value={String(dash.delivery.openShipments)}
                hint={`${dash.delivery.lateByPlannedShipDate} ${t('dash.kpi.late')}`}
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
              locale={{ emptyText: t('dash.noSpend') }}
              renderItem={(row) => (
                <List.Item>
                  {getSupplierLabel(row.supplierTenantId)} —{' '}
                  {formatMoney(row.totalAmount, 'VND', locale)} ({row.orderCount} PO)
                </List.Item>
              )}
            />
          </Card>
        </>
      ) : null}

      <Card title={t('reports.audit')} variant="borderless" style={{ marginTop: 16 }}>
        <CollapsibleSearchPanel
          onSearch={applyAuditSearch}
          onReset={resetAuditSearch}
          loading={auditLoading}
        >
          <SearchFilterForm>
            <FilterField label={t('reports.audit.resourcePh')}>
              <Input
                allowClear
                placeholder={t('reports.audit.resourcePh')}
                value={auditResourceDraft}
                onChange={(e) => setAuditResourceDraft(e.target.value)}
              />
            </FilterField>
            <FilterField label={t('reports.audit.actionPh')}>
              <Input
                allowClear
                placeholder={t('reports.audit.actionPh')}
                value={auditActionDraft}
                onChange={(e) => setAuditActionDraft(e.target.value)}
              />
            </FilterField>
          </SearchFilterForm>
        </CollapsibleSearchPanel>
        <TableToolbar
          onRefresh={() => void loadAudit()}
          refreshLoading={auditLoading}
          extra={
            <Button
              disabled={auditRows.length === 0}
              onClick={downloadCsv}
            >
              {t('common.export')}
            </Button>
          }
        />

        <EnterpriseTable<AuditEvent>
          rowKey="id"
          loading={auditLoading}
          columns={auditColumns}
          dataSource={auditRows}
          pagination={false}
        />

        {auditTotal > AUDIT_PAGE_SIZE ? (
          <Pagination
            style={{ marginTop: 16 }}
            current={auditPage}
            pageSize={AUDIT_PAGE_SIZE}
            total={auditTotal}
            showSizeChanger={false}
            onChange={(p) => setAuditPage(p)}
            showTotal={(totalCount) => `${totalCount} ${t('common.records')}`}
          />
        ) : null}
      </Card>
    </div>
  );
}
