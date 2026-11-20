import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listPurchaseOrders } from '../../api/purchase-orders';
import { useAuth } from '../../context/AuthContext';
import { useMocks } from '../../config/features';
import { mockPurchaseOrders } from '../../data/mock/procurement';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import { TabStrip } from '../../components/ui/TabStrip';
import type { PurchaseOrderListItem } from '../../types/purchase-order';
import '../../components/ui/ui.css';

const TABS = [
  { id: 'all', label: 'All orders' },
  { id: 'issued', label: 'Issued' },
  { id: 'draft', label: 'Draft & approval' },
] as const;

function formatMoney(v: string, currency: string): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return v;
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: currency || 'VND',
    maximumFractionDigits: 0,
  }).format(n);
}

export function BuyerPurchaseOrdersPage() {
  const { session } = useAuth();
  const [rows, setRows] = useState<PurchaseOrderListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] =
    useState<(typeof TABS)[number]['id']>('all');

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      if (useMocks) {
        setRows(
          mockPurchaseOrders.map((m) => ({
            id: m.id,
            documentNumber: m.documentNumber,
            status: m.status,
            approvalStatus: 'approved',
            supplierConfirmationStatus: m.supplierConfirmationStatus,
            supplierTenantId: 'mock-supplier',
            currency: 'VND',
            totalAmount: m.totalAmount,
            issuedAt: m.status === 'issued' ? new Date().toISOString() : null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          })),
        );
        setTotal(mockPurchaseOrders.length);
      } else {
        const res = await listPurchaseOrders(session.token, { page, limit: 20 });
        setRows(res.data);
        setTotal(res.meta.total);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load POs');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [session?.token, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = rows.filter((row) => {
    if (activeTab === 'issued' && row.status !== 'issued') return false;
    if (
      activeTab === 'draft' &&
      !['draft', 'pending_approval', 'approved'].includes(row.status)
    ) {
      return false;
    }
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return row.documentNumber.toLowerCase().includes(q);
  });

  return (
    <>
      <PageHeader
        kicker="Procurement / Buyer"
        title="Purchase order management"
        description="Issue, track supplier confirmation, delivery, receipts and revisions"
        actions={
          <button type="button" className="ui-btn ui-btn--primary" disabled>
            Create from award
          </button>
        }
      />
      <TabStrip
        tabs={[...TABS]}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as (typeof TABS)[number]['id'])}
      />

      <section className="ui-data-panel">
        <div className="ui-data-panel__controls">
          <label className="ui-search-surface">
            <span aria-hidden="true">⌕</span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search PO number…"
              aria-label="Search purchase orders"
            />
          </label>
          <button
            type="button"
            className="ui-btn ui-btn--ghost"
            onClick={() => void load()}
          >
            Refresh
          </button>
        </div>

        {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}
        {loading ? <p className="ui-muted">Loading…</p> : null}

        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th>PO number</th>
                <th>Supplier</th>
                <th>Total</th>
                <th>PO status</th>
                <th>Supplier ACK</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id}>
                  <td>
                    <Link to={`/buyer/purchase-orders/${row.id}`}>
                      <strong>{row.documentNumber}</strong>
                    </Link>
                  </td>
                  <td className="ui-muted">
                    {row.supplierTenantId.slice(0, 8)}…
                  </td>
                  <td>{formatMoney(row.totalAmount, row.currency)}</td>
                  <td>
                    <Badge status={row.status} />
                  </td>
                  <td>
                    <Badge
                      status={row.supplierConfirmationStatus}
                      label={row.supplierConfirmationStatus}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!useMocks && total > 20 ? (
          <div className="ui-pagination">
            <button
              type="button"
              className="ui-chip ui-chip--neutral"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              ‹ Previous
            </button>
            <span className="ui-muted">
              Page {page} · {total} orders
            </span>
            <button
              type="button"
              className="ui-chip ui-chip--neutral"
              disabled={page * 20 >= total}
              onClick={() => setPage((p) => p + 1)}
            >
              Next ›
            </button>
          </div>
        ) : null}
      </section>
    </>
  );
}