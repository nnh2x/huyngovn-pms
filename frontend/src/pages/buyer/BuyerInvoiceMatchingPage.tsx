import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listSupplierInvoices } from '../../api/supplier-invoices';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import type { SupplierInvoiceListItem } from '../../types/supplier-invoice';
import '../../components/ui/ui.css';

function formatMoney(v: string, currency: string): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return v;
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: currency || 'VND',
    maximumFractionDigits: 0,
  }).format(n);
}

export function BuyerInvoiceMatchingPage() {
  const { session } = useAuth();
  const [rows, setRows] = useState<SupplierInvoiceListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await listSupplierInvoices(session.token, { page, limit: 20 });
      setRows(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [session?.token, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = rows.filter((row) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      row.supplierInvoiceNumber.toLowerCase().includes(q) ||
      row.purchaseOrderId.toLowerCase().includes(q)
    );
  });

  return (
    <>
      <PageHeader
        kicker="Procurement / Accounts payable"
        title="Invoice matching"
        description="3-way match supplier invoices against PO and goods receipts"
      />

      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}
      {loading ? <p className="ui-muted">Loading…</p> : null}

      <section className="ui-data-panel">
        <div className="ui-toolbar">
          <input
            className="ui-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice # or PO id…"
            aria-label="Search invoices"
          />
        </div>
        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>PO</th>
                <th>Status</th>
                <th>Total</th>
                <th>Date</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.supplierInvoiceNumber}</strong>
                  </td>
                  <td>
                    <Link
                      to={`/buyer/purchase-orders/${row.purchaseOrderId}`}
                      className="ui-link"
                    >
                      {row.purchaseOrderId.slice(0, 8)}…
                    </Link>
                  </td>
                  <td>
                    <Badge status={row.status} />
                  </td>
                  <td>{formatMoney(row.totalAmount, row.currency)}</td>
                  <td>{row.invoiceDate}</td>
                  <td>
                    <Link
                      to={`/buyer/invoice-matching/${row.id}`}
                      className="ui-btn ui-btn--ghost"
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && filtered.length === 0 ? (
          <p className="ui-muted">No supplier invoices yet.</p>
        ) : null}
        {total > 20 ? (
          <div className="ui-toolbar" style={{ marginTop: '0.75rem' }}>
            <button
              type="button"
              className="ui-btn ui-btn--ghost"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </button>
            <span className="ui-muted">
              Page {page} · {total} total
            </span>
            <button
              type="button"
              className="ui-btn ui-btn--ghost"
              disabled={page * 20 >= total}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        ) : null}
      </section>
    </>
  );
}