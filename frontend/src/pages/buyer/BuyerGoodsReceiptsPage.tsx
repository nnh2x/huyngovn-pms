import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listGoodsReceipts } from '../../api/goods-receipts';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import type { GoodsReceiptListItem } from '../../types/goods-receipt';
import '../../components/ui/ui.css';

export function BuyerGoodsReceiptsPage() {
  const { session } = useAuth();
  const [rows, setRows] = useState<GoodsReceiptListItem[]>([]);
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
      const res = await listGoodsReceipts(session.token, { page, limit: 20 });
      setRows(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load receipts');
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
      row.documentNumber.toLowerCase().includes(q) ||
      row.purchaseOrderId.toLowerCase().includes(q)
    );
  });

  return (
    <>
      <PageHeader
        kicker="Procurement / Fulfillment"
        title="Goods receipts"
        description="GRNs posted against purchase orders — open a row for lines and status"
        actions={
          <Link to="/buyer/goods-receipts/new" className="ui-btn ui-btn--primary">
            Create GRN
          </Link>
        }
      />

      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}
      {loading ? <p className="ui-muted">Loading…</p> : null}

      <section className="ui-data-panel">
        <div className="ui-toolbar">
          <input
            className="ui-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search GRN or PO id…"
            aria-label="Search goods receipts"
          />
        </div>
        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th>GRN</th>
                <th>PO</th>
                <th>Status</th>
                <th>Posted</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.documentNumber}</strong>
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
                  <td>
                    {row.postedAt
                      ? new Date(row.postedAt).toLocaleString()
                      : '—'}
                  </td>
                  <td>
                    <Link
                      to={`/buyer/goods-receipts/${row.id}`}
                      className="ui-btn ui-btn--ghost"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && filtered.length === 0 ? (
          <p className="ui-muted">No goods receipts in this tenant yet.</p>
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