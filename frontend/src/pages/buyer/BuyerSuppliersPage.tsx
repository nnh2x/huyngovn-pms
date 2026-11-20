import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  inviteBuyerSupplier,
  listBuyerSuppliers,
  updateBuyerSupplierStatus,
  type BuyerSupplierLink,
} from '../../api/buyer-suppliers';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import '../../components/ui/ui.css';

export function BuyerSuppliersPage() {
  const { session } = useAuth();
  const [rows, setRows] = useState<BuyerSupplierLink[]>([]);
  const [supplierTenantId, setSupplierTenantId] = useState('');
  const [supplierTaxId, setSupplierTaxId] = useState('');
  const [categories, setCategories] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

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

  async function onInvite(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!session?.token) return;
    setBusy(true);
    try {
      await inviteBuyerSupplier(session.token, {
        supplierTenantId: supplierTenantId.trim() || undefined,
        supplierTaxId: supplierTaxId.trim() || undefined,
        categories: categories
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
      });
      setSupplierTenantId('');
      setSupplierTaxId('');
      setCategories('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invite failed');
    } finally {
      setBusy(false);
    }
  }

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
                <th />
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
                  <td>
                    {row.status === 'suspended' ? (
                      <button
                        type="button"
                        className="ui-btn ui-btn--ghost"
                        disabled={busy}
                        onClick={() =>
                          void (async () => {
                            if (!session?.token) return;
                            setBusy(true);
                            try {
                              await updateBuyerSupplierStatus(session.token, row.id, 'activate');
                              await load();
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'Update failed');
                            } finally {
                              setBusy(false);
                            }
                          })()
                        }
                      >
                        Activate
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="ui-btn ui-btn--ghost"
                        disabled={busy}
                        onClick={() =>
                          void (async () => {
                            if (!session?.token) return;
                            setBusy(true);
                            try {
                              await updateBuyerSupplierStatus(session.token, row.id, 'suspend');
                              await load();
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'Update failed');
                            } finally {
                              setBusy(false);
                            }
                          })()
                        }
                      >
                        Suspend
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <form className="ui-data-panel" style={{ marginTop: '1rem' }} onSubmit={(e) => void onInvite(e)}>
        <h2 className="ui-section-title">Invite supplier</h2>
        <div className="ui-form-grid">
          <label>
            Supplier tenant ID
            <input value={supplierTenantId} onChange={(e) => setSupplierTenantId(e.target.value)} />
          </label>
          <label>
            Tax ID (if no tenant ID)
            <input value={supplierTaxId} onChange={(e) => setSupplierTaxId(e.target.value)} />
          </label>
          <label>
            Categories
            <input
              value={categories}
              onChange={(e) => setCategories(e.target.value)}
              placeholder="electronics, logistics"
            />
          </label>
        </div>
        <div className="ui-form-actions" style={{ marginTop: '1rem' }}>
          <button type="submit" className="ui-btn ui-btn--primary" disabled={busy}>
            Send invite
          </button>
        </div>
      </form>
    </>
  );
}