import { useCallback, useEffect, useState } from 'react';
import { listAuditEvents } from '../../api/audit';
import { getProcurementDashboard } from '../../api/procurement-dashboard';
import { useAuth } from '../../context/AuthContext';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import type { AuditEvent } from '../../api/audit';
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

function auditToCsv(rows: AuditEvent[]): string {
  const header = ['id', 'action', 'resourceType', 'resourceId', 'actorUserId', 'createdAt'];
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
  const { session } = useAuth();
  const [dash, setDash] = useState<ProcurementDashboard | null>(null);
  const [auditRows, setAuditRows] = useState<AuditEvent[]>([]);
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditResourceType, setAuditResourceType] = useState('');
  const [auditAction, setAuditAction] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadAudit = useCallback(async () => {
    if (!session?.token) return;
    try {
      const res = await listAuditEvents(session.token, {
        page: auditPage,
        limit: 25,
        resourceType: auditResourceType.trim() || undefined,
        action: auditAction.trim() || undefined,
      });
      setAuditRows(res.data);
      setAuditTotal(res.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Audit load failed');
    }
  }, [session?.token, auditPage, auditResourceType, auditAction]);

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

  useEffect(() => {
    void loadAudit();
  }, [loadAudit]);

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
    <>
      <PageHeader
        kicker="Procurement / Insights"
        title="Reports & KPIs"
        description="Dashboard KPIs plus audit log export"
      />
      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}
      {!dash ? <p className="ui-muted">Loading dashboard…</p> : null}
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

      <section className="ui-data-panel" style={{ marginTop: '1rem' }}>
        <div className="ui-data-panel__controls">
          <h2 className="ui-section-title">Audit log</h2>
          <div className="ui-form__row" style={{ gap: '0.5rem', flexWrap: 'wrap' }}>
            <input
              className="ui-input"
              placeholder="Resource type"
              value={auditResourceType}
              onChange={(e) => {
                setAuditPage(1);
                setAuditResourceType(e.target.value);
              }}
            />
            <input
              className="ui-input"
              placeholder="Action contains"
              value={auditAction}
              onChange={(e) => {
                setAuditPage(1);
                setAuditAction(e.target.value);
              }}
            />
          </div>
          <button
            type="button"
            className="ui-btn ui-btn--ghost"
            disabled={auditRows.length === 0}
            onClick={downloadCsv}
          >
            Export page to CSV
          </button>
        </div>
        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Action</th>
                <th>Resource</th>
                <th>Actor</th>
              </tr>
            </thead>
            <tbody>
              {auditRows.map((row) => (
                <tr key={row.id}>
                  <td>{new Date(row.createdAt).toLocaleString()}</td>
                  <td>{row.action}</td>
                  <td className="ui-muted">
                    {row.resourceType}
                    {row.resourceId ? ` · ${row.resourceId.slice(0, 8)}…` : ''}
                  </td>
                  <td className="ui-muted">
                    {row.actorUserId?.slice(0, 8) ?? '—'}…
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {auditTotal > 25 ? (
          <div className="ui-pagination">
            <button
              type="button"
              className="ui-chip ui-chip--neutral"
              disabled={auditPage <= 1}
              onClick={() => setAuditPage((p) => p - 1)}
            >
              ‹ Previous
            </button>
            <span className="ui-muted">
              Page {auditPage} · {auditTotal} events
            </span>
            <button
              type="button"
              className="ui-chip ui-chip--neutral"
              disabled={auditPage * 25 >= auditTotal}
              onClick={() => setAuditPage((p) => p + 1)}
            >
              Next ›
            </button>
          </div>
        ) : null}
      </section>
    </>
  );
}