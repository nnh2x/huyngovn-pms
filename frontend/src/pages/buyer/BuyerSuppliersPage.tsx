import { useCallback, useEffect, useState } from 'react';
import {
  listBuyerSuppliers,
  type BuyerSupplierLink,
} from '../../api/buyer-suppliers';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import '../../components/ui/ui.css';

export function BuyerSuppliersPage() {
  const { session } = useAuth();
  const [rows, setRows] = useState<BuyerSupplierLink[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    try {
      setRows(await listBuyerSuppliers(session.token));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [session?.token]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <PageHeader
        kicker="Procurement / Suppliers"
        title="Buyer–supplier links"
        description="Registered relationships and onboarding status"
      />
      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}
      {loading ? <p className="ui-muted">Loading…</p> : null}
      <section className="ui-data-panel">
        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th>Supplier tenant</th>
                <th>Status</th>
                <th>Categories</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.supplierTenantId.slice(0, 8)}…</td>
                  <td>
                    <Badge status={row.status} />
                  </td>
                  <td>{row.categories.join(', ') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}