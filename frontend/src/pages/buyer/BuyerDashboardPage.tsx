import { useEffect, useState } from 'react';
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
import { MockBanner } from '../shared/MockBanner';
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

export function BuyerDashboardPage() {
  const { session } = useAuth();
  const [dash, setDash] = useState<ProcurementDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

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
    ? buyerKpis.map((k) => ({ label: k.label, value: k.value, hint: k.hint }))
    : dash
      ? [
          {
            label: 'Purchase requisitions',
            value: String(dash.purchaseRequisitions.total),
            hint: 'Tổng PR trong tenant',
          },
          {
            label: 'Purchase orders',
            value: String(dash.purchaseOrders.total),
            hint: `Issued ${formatMoney(dash.purchaseOrders.issuedTotalAmount)}`,
          },
          {
            label: 'RFQ / RFP',
            value: String(
              Object.values(dash.sourcingEvents.countsByType).reduce(
                (a, b) => a + b,
                0,
              ),
            ),
            hint: 'Sourcing events',
          },
          {
            label: 'Open shipments',
            value: String(dash.delivery.openShipments),
            hint: `${dash.delivery.lateByPlannedShipDate} trễ kế hoạch`,
          },
        ]
      : error
        ? [
            {
              label: 'Dashboard',
              value: '—',
              hint: error,
            },
          ]
        : [
            {
              label: 'Dashboard',
              value: '…',
              hint: 'Đang tải',
            },
          ];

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
      <MockBanner />
      <PageHeader
        title="Procurement dashboard"
        description="FE-03 — tổng quan theo Figma; số liệu từ API procurement-dashboard (PMS-70)."
      />
      <div className="ui-grid-4">
        {kpis.map((k) => (
          <StatCard key={k.label} label={k.label} value={k.value} hint={k.hint} />
        ))}
      </div>
      <div className="ui-grid-2" style={{ marginTop: '1rem' }}>
        <section className="ui-card">
          <h2>Pipeline</h2>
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
        <section className="ui-card">
          <h2>Spend by supplier</h2>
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
            <p className="ui-muted">Chưa có PO phát hành.</p>
          )}
        </section>
      </div>
    </>
  );
}