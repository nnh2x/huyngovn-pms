import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getProcurementDashboard } from '../../api/procurement-dashboard';
import { useAuth } from '../../context/AuthContext';
import { useMocks } from '../../config/features';
import {
  buyerKpis,
  pipelineStages,
  recentActivity,
} from '../../data/mock/dashboard';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { TabStrip } from '../../components/ui/TabStrip';
import type { ProcurementDashboard } from '../../types/procurement-dashboard';
import '../../components/ui/ui.css';
import '../shared/page-widgets.css';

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
    if (!session?.token || useMocks) return;
    void (async () => {
      try {
        const data = await getProcurementDashboard(session.token);
        setDash(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Dashboard failed');
      }
    })();
  }, [session?.token]);

  const kpis = useMocks
    ? [
        {
          label: 'Open purchase requests',
          value: buyerKpis[0]?.value ?? '—',
          hint: buyerKpis[0]?.hint,
        },
        {
          label: 'Pending approvals',
          value: buyerKpis[1]?.value ?? '—',
          hint: buyerKpis[1]?.hint,
        },
        {
          label: 'Active purchase orders',
          value: buyerKpis[2]?.value ?? '—',
          hint: buyerKpis[2]?.hint,
        },
        {
          label: 'Budget utilization',
          value: buyerKpis[3]?.value ?? '—',
          hint: buyerKpis[3]?.hint,
        },
      ]
    : dash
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

  const pipeline = useMocks
    ? pipelineStages
    : dash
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
          <Link to="/buyer/approvals" className="ui-btn ui-btn--primary">
            Open work queue
          </Link>
        }
      />
      <TabStrip
        tabs={[...OVERVIEW_TABS]}
        activeId={activeTab}
        onChange={(id) =>
          setActiveTab(id as (typeof OVERVIEW_TABS)[number]['id'])
        }
      />
      <div className="ui-grid-4">
        {kpis.map((k) => (
          <StatCard key={k.label} label={k.label} value={k.value} hint={k.hint} />
        ))}
      </div>

      {activeTab === 'overview' ? (
        <div className="ui-grid-2" style={{ marginTop: '1rem' }}>
          <section className="ui-data-panel">
            <h2 className="ui-section-title">Document pipeline</h2>
            <ul className="pipeline-list">
              {pipeline.map((s) => (
                <li key={s.id}>
                  <span>{s.label}</span>
                  <div className="pipeline-bar">
                    <div style={{ width: `${s.pct}%` }} />
                  </div>
                  <strong>{s.count}</strong>
                </li>
              ))}
            </ul>
          </section>
          <section className="ui-data-panel">
            <h2 className="ui-section-title">Spend by supplier</h2>
            {useMocks ? (
              <ul className="activity-list">
                {recentActivity.map((a) => (
                  <li key={a.id}>
                    <time>{a.time}</time>
                    <p>{a.text}</p>
                  </li>
                ))}
              </ul>
            ) : dash && dash.spend.bySupplier.length > 0 ? (
              <ul className="activity-list">
                {dash.spend.bySupplier.slice(0, 5).map((s) => (
                  <li key={s.supplierTenantId}>
                    <p>{s.supplierTenantId.slice(0, 8)}…</p>
                    <span className="muted">
                      {s.orderCount} PO · {formatMoney(s.totalAmount)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ui-muted">No issued PO spend yet.</p>
            )}
          </section>
        </div>
      ) : (
        <section className="ui-data-panel">
          <p className="ui-muted">
            {activeTab === 'my-work'
              ? 'Tasks assigned to your role will appear here (PMS-89 approvals).'
              : 'Invoice and match exceptions will surface here.'}
          </p>
        </section>
      )}

      <section className="ui-data-panel" style={{ marginTop: '1rem' }}>
        <h2 className="ui-section-title">Insights without invented financial values</h2>
        <p className="ui-muted">
          Budget, spend and supplier metrics require authorized PMS APIs.
        </p>
        <ul className="activity-list">
          <li>
            <span className="ui-chip ui-chip--brand">Approvals</span>
            <p>Check tasks assigned to your role</p>
          </li>
          <li>
            <span className="ui-chip ui-chip--brand">Exceptions</span>
            <p>Investigate unmatched invoices</p>
          </li>
        </ul>
      </section>
    </>
  );
}