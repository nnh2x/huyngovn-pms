import {
  useProcurementDashboardApi,
} from '../../api/procurement-dashboard';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  List,
  Row,
  Typography,
} from 'antd';

import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/LocaleProvider';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { TabStrip } from '../../components/ui/TabStrip';
import type { ProcurementDashboard } from '../../types/procurement-dashboard';

function formatMoney(v: string): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return v;
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(n);
}

const OVERVIEW_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'my-work', label: 'My work' },
  { id: 'exceptions', label: 'Exception queue' },
] as const;

export function BuyerDashboardPage() {
  const { getProcurementDashboard } = useProcurementDashboardApi();

  const { session } = useAuth();
  const { t } = useI18n();
  const [dash, setDash] = useState<ProcurementDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] =
    useState<(typeof OVERVIEW_TABS)[number]['id']>('overview');

  useEffect(() => {
    if (!session?.token) return;
    void (async () => {
      try {
        const data = await getProcurementDashboard();
        setDash(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Dashboard failed');
      }
    })();
  }, [session?.token]);

  const kpis = dash
    ? [
        {
          label: t('dash.kpi.openPr'),
          value: String(dash.purchaseRequisitions.total),
          hint: t('dash.kpi.openPrHint'),
        },
        {
          label: t('dash.kpi.pending'),
          value: String(
            dash.purchaseRequisitions.countsByStatus.pending_approval ?? 0,
          ),
          hint: t('dash.kpi.pendingHint'),
        },
        {
          label: t('dash.kpi.po'),
          value: String(dash.purchaseOrders.total),
          hint: formatMoney(dash.purchaseOrders.issuedTotalAmount),
        },
        {
          label: t('dash.kpi.ship'),
          value: String(dash.delivery.openShipments),
          hint: `${dash.delivery.lateByPlannedShipDate} ${t('dash.kpi.late')}`,
        },
      ]
    : error
      ? [{ label: 'Dashboard', value: '—', hint: error }]
      : [{ label: 'Dashboard', value: '…', hint: 'Loading' }];

  const pipeline = dash
    ? [
        { id: 'pr', label: 'PR', count: dash.purchaseRequisitions.total },
        { id: 'po', label: 'PO', count: dash.purchaseOrders.total },
        { id: 'ship', label: t('dash.shipments'), count: dash.delivery.openShipments },
      ]
    : [];

  return (
    <div className="ws-list">
      <PageHeader
        kicker={t('kicker.buyer')}
        title={t('dash.title')}
        description={t('dash.desc')}
        actions={
          <Link to="/buyer/approvals">
            <Button type="primary">{t('dash.openQueue')}</Button>
          </Link>
        }
      />
      {error ? (
        <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
      ) : null}
      <TabStrip
        tabs={OVERVIEW_TABS.map((tab) => ({
          id: tab.id,
          label:
            tab.id === 'overview'
              ? t('dash.tab.overview')
              : tab.id === 'my-work'
                ? t('dash.tab.myWork')
                : t('dash.tab.exceptions'),
        }))}
        activeId={activeTab}
        onChange={(id) =>
          setActiveTab(id as (typeof OVERVIEW_TABS)[number]['id'])
        }
      />
      <Row gutter={[16, 16]}>
        {kpis.map((k) => (
          <Col xs={24} sm={12} lg={6} key={k.label}>
            <StatCard label={k.label} value={k.value} hint={k.hint} />
          </Col>
        ))}
      </Row>

      {activeTab === 'overview' ? (
        <div className="dash-panels">
          <Card title={t('dash.pipeline')} variant="borderless">
            <div className="dash-metrics">
              {pipeline.map((s) => (
                <div className="dash-metric" key={s.id}>
                  <span>{s.label}</span>
                  <strong>{s.count}</strong>
                </div>
              ))}
            </div>
          </Card>
          <Card title={t('dash.spend')} variant="borderless">
            {dash && dash.spend.bySupplier.length > 0 ? (
              <List
                dataSource={dash.spend.bySupplier.slice(0, 5)}
                renderItem={(s) => (
                  <List.Item>
                    <List.Item.Meta
                      title={`${s.supplierTenantId.slice(0, 8)}…`}
                      description={`${s.orderCount} PO · ${formatMoney(s.totalAmount)}`}
                    />
                  </List.Item>
                )}
              />
            ) : (
              <Typography.Text type="secondary">
                {t('dash.noSpend')}
              </Typography.Text>
            )}
          </Card>
        </div>
      ) : (
        <Card variant="borderless" style={{ marginTop: 16 }}>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              activeTab === 'my-work'
                ? t('dash.myWorkEmpty')
                : t('dash.exceptionEmpty')
            }
          >
            <Link
              to={
                activeTab === 'my-work'
                  ? '/buyer/approvals'
                  : '/buyer/invoice-matching'
              }
            >
              <Button type="primary">
                {activeTab === 'my-work' ? t('dash.openApprovals') : t('dash.openMatching')}
              </Button>
            </Link>
          </Empty>
        </Card>
      )}
    </div>
  );
}