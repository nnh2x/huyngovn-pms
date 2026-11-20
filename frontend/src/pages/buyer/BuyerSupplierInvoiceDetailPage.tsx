import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  getSupplierInvoice,
  listInvoiceMatchRuns,
  runInvoiceMatch,
} from '../../api/supplier-invoices';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import type {
  InvoiceMatchRun,
  SupplierInvoiceDetail,
} from '../../types/supplier-invoice';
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

export function BuyerSupplierInvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { session } = useAuth();
  const [invoice, setInvoice] = useState<SupplierInvoiceDetail | null>(null);
  const [runs, setRuns] = useState<InvoiceMatchRun[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [matchBusy, setMatchBusy] = useState(false);

  const load = useCallback(async () => {
    if (!session?.token || !id) return;
    setLoading(true);
    setError(null);
    try {
      const [inv, matchRuns] = await Promise.all([
        getSupplierInvoice(session.token, id),
        listInvoiceMatchRuns(session.token, id).catch(() => []),
      ]);
      setInvoice(inv);
      setRuns(matchRuns);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load failed');
      setInvoice(null);
    } finally {
      setLoading(false);
    }
  }, [session?.token, id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function runMatch(): Promise<void> {
    if (!session?.token || !id || !invoice) return;
    if (invoice.status !== 'submitted') {
      setError('Only submitted invoices can be matched.');
      return;
    }
    setMatchBusy(true);
    setError(null);
    try {
      await runInvoiceMatch(session.token, id, crypto.randomUUID());
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Match failed');
    } finally {
      setMatchBusy(false);
    }
  }

  if (loading) return <p className="ui-muted">Loading…</p>;
  if (error && !invoice) {
    return (
      <>
        <p className="ui-alert ui-alert--danger">{error}</p>
        <Link to="/buyer/invoice-matching">← Invoices</Link>
      </>
    );
  }
  if (!invoice) {
    return (
      <>
        <p className="ui-alert ui-alert--danger">Not found</p>
        <Link to="/buyer/invoice-matching">← Invoices</Link>
      </>
    );
  }

  return (
    <>
      <PageHeader
        kicker="Procurement / Invoice matching"
        title={invoice.supplierInvoiceNumber}
        description="PO · GRN · invoice line comparison"
        actions={
          <>
            <Link to="/buyer/invoice-matching" className="ui-btn ui-btn--ghost">
              All invoices
            </Link>
            {invoice.status === 'submitted' ? (
              <button
                type="button"
                className="ui-btn ui-btn--primary"
                disabled={matchBusy}
                onClick={() => void runMatch()}
              >
                {matchBusy ? 'Running…' : 'Run 3-way match'}
              </button>
            ) : null}
          </>
        }
      />

      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}

      <section className="ui-data-panel">
        <dl className="ui-dl">
          <div>
            <dt>Status</dt>
            <dd>
              <Badge status={invoice.status} />
            </dd>
          </div>
          <div>
            <dt>Total</dt>
            <dd>{formatMoney(invoice.totalAmount, invoice.currency)}</dd>
          </div>
          <div>
            <dt>Purchase order</dt>
            <dd>
              <Link
                to={`/buyer/purchase-orders/${invoice.purchaseOrderId}`}
                className="ui-link"
              >
                Open PO
              </Link>
            </dd>
          </div>
        </dl>
        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Line total</th>
              </tr>
            </thead>
            <tbody>
              {invoice.lines.map((line) => (
                <tr key={line.id}>
                  <td>{line.lineNumber}</td>
                  <td>{formatMoney(line.lineTotal, invoice.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="ui-data-panel" style={{ marginTop: '1rem' }}>
        <h2 className="ui-section-title">Match runs</h2>
        {runs.length === 0 ? (
          <p className="ui-muted">No match runs yet.</p>
        ) : (
          <ul className="approval-inbox__timeline">
            {runs.map((run) => (
              <li key={run.id}>
                <Badge status={run.status} />
                <span>
                  {run.lines.length} line{run.lines.length === 1 ? '' : 's'}
                </span>
                <time className="ui-muted">
                  {new Date(run.createdAt).toLocaleString()}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}