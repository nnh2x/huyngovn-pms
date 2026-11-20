import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  listMySupplierQuotations,
  submitSupplierQuotation,
} from '../../api/supplier-quotations';
import { useAuth } from '../../context/AuthContext';
import { useMocks } from '../../config/features';
import { mockQuotations } from '../../data/mock/procurement';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import type { SupplierQuotationListItem } from '../../types/sourcing';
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

export function SupplierQuotationsPage() {
  const { session } = useAuth();
  const [rows, setRows] = useState<SupplierQuotationListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      if (useMocks) {
        setRows(
          mockQuotations.map((m) => ({
            id: m.id,
            documentNumber: m.doc,
            sourcingEventId: m.event,
            status: m.status,
            totalAmount: m.total.replace(/\D/g, '') + '.00',
            revisionNumber: m.version,
            updatedAt: new Date().toISOString(),
          })),
        );
      } else {
        const data = await listMySupplierQuotations(session.token);
        setRows(data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load quotations');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [session?.token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(id: string): Promise<void> {
    if (!session?.token || useMocks) return;
    setBusyId(id);
    setError(null);
    try {
      await submitSupplierQuotation(session.token, id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submit failed');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <PageHeader
        kicker="Supplier / Sourcing"
        title="Quotations"
        description="Draft, submit, and track quotation versions for accepted invitations"
        actions={
          <Link to="/supplier/invitations" className="ui-btn ui-btn--primary">
            From invitations
          </Link>
        }
      />

      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}
      {loading ? <p className="ui-muted">Loading…</p> : null}

      <section className="ui-data-panel">
        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th>Quotation</th>
                <th>Event</th>
                <th>Total</th>
                <th>Revision</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.documentNumber}</strong>
                  </td>
                  <td className="ui-muted">
                    {row.sourcingEventId.slice(0, 8)}…
                  </td>
                  <td>{formatMoney(row.totalAmount)}</td>
                  <td>v{row.revisionNumber}</td>
                  <td>
                    <Badge status={row.status} />
                  </td>
                  <td>
                    <div className="approval-inbox__actions">
                      <Link
                        to={`/supplier/quotations/${row.id}`}
                        className="ui-btn ui-btn--ghost"
                      >
                        Open
                      </Link>
                      {row.status === 'draft' && !useMocks ? (
                        <button
                          type="button"
                          className="ui-btn ui-btn--primary"
                          disabled={busyId === row.id}
                          onClick={() => void submit(row.id)}
                        >
                          Submit
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && rows.length === 0 ? (
          <p className="ui-muted">
            No quotations yet. Accept an invitation, then create a quote from
            the invitations inbox.
          </p>
        ) : null}
      </section>
    </>
  );
}