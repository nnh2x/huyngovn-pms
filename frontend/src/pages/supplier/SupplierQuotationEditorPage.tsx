import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getInvitationQuoteForm } from '../../api/sourcing-invitations';
import {
  createSupplierQuotation,
  getSupplierQuotation,
  submitSupplierQuotation,
  updateSupplierQuotationDraft,
} from '../../api/supplier-quotations';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import type { QuoteFormContext, SupplierQuotationDetail } from '../../types/sourcing';
import '../../components/ui/ui.css';

type LineInput = {
  sourcingEventLineId: string;
  lineNumber: number;
  amount: string;
  unitPrice: string;
};

export function SupplierQuotationEditorPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const invitationId = searchParams.get('invitationId');
  const isCreate = id === 'new';
  const { session } = useAuth();
  const navigate = useNavigate();

  const [quote, setQuote] = useState<SupplierQuotationDetail | null>(null);
  const [formCtx, setFormCtx] = useState<QuoteFormContext | null>(null);
  const [currency, setCurrency] = useState('VND');
  const [validityDate, setValidityDate] = useState('2030-12-31');
  const [leadTimeDays, setLeadTimeDays] = useState('14');
  const [lines, setLines] = useState<LineInput[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<'save' | 'submit' | null>(null);

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      if (isCreate) {
        if (!invitationId) {
          throw new Error('Missing invitationId query parameter.');
        }
        const ctx = await getInvitationQuoteForm(session.token, invitationId);
        setFormCtx(ctx);
        setLines(
          ctx.lines.map((l) => ({
            sourcingEventLineId: l.id,
            lineNumber: l.lineNumber,
            amount: l.amount,
            unitPrice: l.amount,
          })),
        );
        setQuote(null);
      } else if (id) {
        const detail = await getSupplierQuotation(session.token, id);
        setQuote(detail);
        setCurrency(detail.currency);
        setValidityDate(detail.validityDate.slice(0, 10));
        setLeadTimeDays(String(detail.leadTimeDays ?? 0));
        setLines(
          detail.lines.map((l, index) => ({
            sourcingEventLineId: l.sourcingEventLineId,
            lineNumber: index + 1,
            amount: l.lineTotal,
            unitPrice: l.unitPrice,
          })),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load failed');
    } finally {
      setLoading(false);
    }
  }, [session?.token, id, isCreate, invitationId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveDraft(): Promise<void> {
    if (!session?.token) return;
    setBusy('save');
    setError(null);
    try {
      const payload = {
        currency,
        validityDate,
        leadTimeDays: Number(leadTimeDays) || 0,
        lines: lines.map((l) => ({
          sourcingEventLineId: l.sourcingEventLineId,
          unitPrice: l.unitPrice,
          lineTotal: l.unitPrice,
        })),
      };
      if (isCreate && invitationId) {
        const created = await createSupplierQuotation(session.token, {
          sourcingEventSupplierInvitationId: invitationId,
          ...payload,
        });
        void navigate(`/supplier/quotations/${created.id}`, { replace: true });
      } else if (id) {
        const updated = await updateSupplierQuotationDraft(
          session.token,
          id,
          payload,
        );
        setQuote(updated);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(null);
    }
  }

  async function submit(): Promise<void> {
    if (!session?.token || !quote?.id) return;
    setBusy('submit');
    setError(null);
    try {
      await submitSupplierQuotation(session.token, quote.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submit failed');
    } finally {
      setBusy(null);
    }
  }

  async function onSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    await saveDraft();
  }

  if (loading) return <p className="ui-muted">Loading…</p>;

  const title = quote?.documentNumber ?? formCtx?.documentNumber ?? 'New quotation';

  return (
    <>
      <PageHeader
        kicker="Supplier / Quotations"
        title={title}
        description={
          formCtx?.title ?? quote
            ? `Event ${quote!.sourcingEventId.slice(0, 8)}…`
            : 'Compose quote lines before deadline'
        }
        actions={
          <>
            <Link to="/supplier/quotations" className="ui-btn ui-btn--ghost">
              Back to list
            </Link>
            {quote?.status === 'draft' ? (
              <button
                type="button"
                className="ui-btn ui-btn--primary"
                disabled={busy !== null}
                onClick={() => void submit()}
              >
                {busy === 'submit' ? 'Submitting…' : 'Submit quotation'}
              </button>
            ) : null}
          </>
        }
      />
      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}
      {quote ? (
        <p>
          <Badge status={quote.status} /> Total: {quote.totalAmount}
        </p>
      ) : null}

      <form className="ui-data-panel" onSubmit={(e) => void onSubmit(e)}>
        <div className="ui-form-grid">
          <label>
            Currency
            <input
              value={currency}
              maxLength={3}
              onChange={(e) => setCurrency(e.target.value.toUpperCase())}
              disabled={quote?.status !== 'draft' && !isCreate}
            />
          </label>
          <label>
            Validity date
            <input
              type="date"
              value={validityDate}
              onChange={(e) => setValidityDate(e.target.value)}
              disabled={quote?.status !== 'draft' && !isCreate}
            />
          </label>
          <label>
            Lead time (days)
            <input
              type="number"
              min={0}
              value={leadTimeDays}
              onChange={(e) => setLeadTimeDays(e.target.value)}
              disabled={quote?.status !== 'draft' && !isCreate}
            />
          </label>
        </div>

        <div className="ui-table-wrap" style={{ marginTop: '1rem' }}>
          <table className="ui-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Event line budget</th>
                <th>Unit price</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => (
                <tr key={line.sourcingEventLineId}>
                  <td>{line.lineNumber}</td>
                  <td>{line.amount}</td>
                  <td>
                    <input
                      value={line.unitPrice}
                      onChange={(e) =>
                        setLines((prev) =>
                          prev.map((r) =>
                            r.sourcingEventLineId === line.sourcingEventLineId
                              ? { ...r, unitPrice: e.target.value }
                              : r,
                          ),
                        )
                      }
                      disabled={quote?.status !== 'draft' && !isCreate}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {(quote?.status === 'draft' || isCreate) && (
          <div className="ui-form-actions" style={{ marginTop: '1rem' }}>
            <button
              type="submit"
              className="ui-btn ui-btn--primary"
              disabled={busy !== null}
            >
              {busy === 'save' ? 'Saving…' : 'Save draft'}
            </button>
          </div>
        )}
      </form>
    </>
  );
}