import { useCallback, useEffect, useState } from 'react';
import { listBudgetLedger, type BudgetLedgerEntry } from '../../api/budget-ledger';
import { useAuth } from '../../context/AuthContext';
import { PageHeader } from '../../components/ui/PageHeader';
import '../../components/ui/ui.css';

export function BuyerBudgetPage() {
  const { session } = useAuth();
  const [rows, setRows] = useState<BudgetLedgerEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    try {
      setRows(await listBudgetLedger(session.token));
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
        kicker="Procurement / Finance"
        title="Budget control"
        description="Immutable ledger entries for allocations, reserves, commits, and consumption"
      />
      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}
      {loading ? <p className="ui-muted">Loading…</p> : null}
      <section className="ui-data-panel">
        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Source</th>
                <th>Account</th>
                <th>Allocated Δ</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 100).map((row) => (
                <tr key={row.id}>
                  <td>{row.eventType}</td>
                  <td>
                    {row.sourceType} / {row.sourceId.slice(0, 8)}…
                  </td>
                  <td>{row.budgetAccountId.slice(0, 8)}…</td>
                  <td>{row.allocatedDelta}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length > 100 ? (
          <p className="ui-muted">Showing first 100 of {rows.length} entries.</p>
        ) : null}
      </section>
    </>
  );
}