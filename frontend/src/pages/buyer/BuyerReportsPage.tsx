import { useEffect, useState } from 'react';
import { getProcurementDashboard } from '../../api/procurement-dashboard';
import { useAuth } from '../../context/AuthContext';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import type { ProcurementDashboard } from '../../types/procurement-dashboard';
import '../../components/ui/ui.css';

function formatMoney(v: string): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return v;
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(n);
}

export function BuyerReportsPage() {
  const { session } = useAuth();
  const [dash, setDash] = useState<ProcurementDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session?.token) return;
    void (async () => {
      try {
        setDash(await getProcurementDashboard(session.token));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load');
      }
    })();
  }, [session?.token]);

  return (
    <>
      <PageHeader
        kicker="Procurement / Insights"
        title="Reports & KPIs"
        description="Snapshot from procurement dashboard API (export UI later)"
      />
      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}
      {!dash ? <p className="ui-muted">Loading…</p> : null}
      {dash ? (
        <>
          <div className="ui-grid-4">
            <StatCard
              label="Purchase requisitions"
              value={String(dash.purchaseRequisitions.total)}
              hint="All statuses"
            />
            <StatCard
              label="Purchase orders"
              value={String(dash.purchaseOrders.total)}
              hint="All statuses"
            />
            <StatCard
              label="Issued PO value"
              value={formatMoney(dash.purchaseOrders.issuedTotalAmount)}
              hint="Issued only"
            />
            <StatCard
              label="Open shipments"
              value={String(dash.delivery.openShipments)}
              hint="Fulfillment"
            />
          </div>
          <section className="ui-data-panel" style={{ marginTop: '1rem' }}>
            <h2 className="ui-section-title">Spend by supplier</h2>
            <ul className="approval-inbox__timeline">
              {dash.spend.bySupplier.map((row) => (
                <li key={row.supplierTenantId}>
                  {row.supplierTenantId.slice(0, 8)}… —{' '}
                  {formatMoney(row.totalAmount)} ({row.orderCount} POs)
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : null}
    </>
  );
}