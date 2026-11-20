import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Col,
  List,
  Progress,
  Row,
  Tag,
  Typography,
} from 'antd';
import { getProcurementDashboard } from '../../api/procurement-dashboard';
import { useAuth } from '../../context/AuthContext';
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
  const { session } = useAuth();
  const [dash, setDash] = useState<ProcurementDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] =
    useState<(typeof OVERVIEW_TABS)[number]['id']>('overview');

  useEffect(() => {
    if (!session?.token) return;
    void (async () => {
      try {
        const data = await getProcurementDashboard(session.token);
        setDash(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Dashboard failed');
      }
    })();
  }, [session?.token]);

  const kpis = dash
    ? [
        {
          label: 'Open purchase requests',
          value: String(dash.purchaseRequisitions.total),
          hint: 'PR in tenant',
        },
        {
          label: 'Pending approvals',
          value: String(
            dash.purchaseRequisitions.countsByStatus.pending_approval ?? 0,
          ),
          hint: 'PR in approval workflow',
        },
        {
          label: 'Active purchase orders',
          value: String(dash.purchaseOrders.total),
          hint: `Issued ${formatMoney(dash.purchaseOrders.issuedTotalAmount)}`,
        },
        {
          label: 'Open shipments',
          value: String(dash.delivery.openShipments),
          hint: `${dash.delivery.lateByPlannedShipDate} late`,
        },
      ]
    : error
      ? [{ label: 'Dashboard', value: '—', hint: error }]
      : [{ label: 'Dashboard', value: '…', hint: 'Loading' }];

  const pipeline = dash
    ? [
        {
          id: 'pr',
          label: 'PR',
          count: dash.purchaseRequisitions.total,
          pct: Math.min(100, dash.purchaseRequisitions.total * 10),
        },
        {
          id: 'po',
          label: 'PO',
          count: dash.purchaseOrders.total,
          pct: Math.min(100, dash.purchaseOrders.total * 10),
        },
        {
          id: 'ship',
          label: 'Shipments',
          count: dash.delivery.openShipments,
          pct: Math.min(100, dash.delivery.openShipments * 15),
        },
      ]
    : [];

  return (
    <>
      <PageHeader
        kicker="Procurement / Buyer"
        title="Executive overview"
        description="Work queue, document health, and procurement performance"
        actions={
          <Link to="/buyer/approvals">
            <Button type="primary">Open work queue</Button>
          </Link>
        }
      />
      {error ? (
        <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
      ) : null}
      <TabStrip
        tabs={[...OVERVIEW_TABS]}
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
        <Row gutter={16} style={{ marginTop: 16 }}>
          <Col xs={24} lg={12}>
            <Card title="Document pipeline" bordered={false}>
              <List
                dataSource={pipeline}
                renderItem={(s) => (
                  <List.Item>
                    <div style={{ width: '100%' }}>
                      <Typography.Text>{s.label}</Typography.Text>
                      <Progress percent={s.pct} showInfo={false} size="small" />
                      <Typography.Text strong>{s.count}</Typography.Text>
                    </div>
                  </List.Item>
                )}
              />
            </Card>
          </Col>
          <Col xs={24} lg={12}>
            <Card title="Spend by supplier" bordered={false}>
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
                  No issued PO spend yet.
                </Typography.Text>
              )}
            </Card>
          </Col>
        </Row>
      ) : (
        <Card bordered={false} style={{ marginTop: 16 }}>
          <Typography.Text type="secondary">
            {activeTab === 'my-work'
              ? 'Tasks assigned to your role will appear here (PMS-89 approvals).'
              : 'Invoice and match exceptions will surface here.'}
          </Typography.Text>
        </Card>
      )}

      <Card
        title="Insights without invented financial values"
        bordered={false}
        style={{ marginTop: 16 }}
      >
        <Typography.Paragraph type="secondary">
          Budget, spend and supplier metrics require authorized PMS APIs.
        </Typography.Paragraph>
        <List
          dataSource={[
            { tag: 'Approvals', text: 'Check tasks assigned to your role' },
            { tag: 'Exceptions', text: 'Investigate unmatched invoices' },
          ]}
          renderItem={(item) => (
            <List.Item>
              <Tag color="blue">{item.tag}</Tag>
              <Typography.Text>{item.text}</Typography.Text>
            </List.Item>
          )}
        />
      </Card>
    </>
  );
}