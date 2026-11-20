import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  approveSourcingAward,
  createPurchaseOrdersFromAward,
  upsertSourcingAward,
} from '../../api/sourcing-events';
import { getSupplierQuotation } from '../../api/supplier-quotations';
import { Badge } from '../ui/Badge';
import type {
  QuotationComparison,
  SourcingAward,
  SourcingEventDetail,
} from '../../types/sourcing';

type Props = {
  token: string;
  event: SourcingEventDetail;
  comparison: QuotationComparison | null;
  award: SourcingAward | null;
  onUpdated: (award: SourcingAward) => void;
  onError: (message: string) => void;
  onPurchaseOrdersCreated?: () => void;
};

export function SourcingAwardPanel({
  token,
  event,
  comparison,
  award,
  onUpdated,
  onError,
  onPurchaseOrdersCreated,
}: Props) {
  const [selectedQuoteId, setSelectedQuoteId] = useState('');
  const [busy, setBusy] = useState<'save' | 'approve' | 'po' | null>(null);
  const [createdPoIds, setCreatedPoIds] = useState<string[]>([]);

  const quotes = comparison?.quotations ?? [];
  const canEdit = Boolean(comparison?.quotationsOpenedAt);
  const locked = award?.status === 'approved';

  async function awardAllFromQuote(): Promise<void> {
    if (!selectedQuoteId) {
      onError('Pick a submitted quotation.');
      return;
    }
    setBusy('save');
    try {
      const quote = await getSupplierQuotation(token, selectedQuoteId);
      const amountByEventLine = new Map(
        event.lines.map((l) => [l.id, l.amount]),
      );
      const allocations = quote.lines.map((ql) => ({
        sourcingEventLineId: ql.sourcingEventLineId,
        supplierQuotationId: quote.id,
        supplierQuotationLineId: ql.id,
        awardedAmount:
          amountByEventLine.get(ql.sourcingEventLineId) ?? ql.lineTotal,
      }));
      const next = await upsertSourcingAward(token, event.id, allocations);
      onUpdated(next);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Save award failed');
    } finally {
      setBusy(null);
    }
  }

  async function createPos(): Promise<void> {
    setBusy('po');
    try {
      const res = await createPurchaseOrdersFromAward(token, event.id, {
        idempotencyKey: crypto.randomUUID(),
      });
      setCreatedPoIds(res.purchaseOrders.map((p) => p.id));
      onPurchaseOrdersCreated?.();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Create PO failed');
    } finally {
      setBusy(null);
    }
  }

  async function approve(): Promise<void> {
    setBusy('approve');
    try {
      const next = await approveSourcingAward(
        token,
        event.id,
        crypto.randomUUID(),
      );
      onUpdated(next);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Approve failed');
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="ui-data-panel">
      {!canEdit ? (
        <p className="ui-muted">
          Open quotations on this event before drafting an award.
        </p>
      ) : null}

      {award?.status ? (
        <p>
          <Badge status={award.status} />{' '}
          {award.totalAwardedAmount
            ? `Total awarded: ${award.totalAwardedAmount}`
            : null}
        </p>
      ) : (
        <p className="ui-muted">No award draft yet.</p>
      )}

      {award && award.allocations.length > 0 ? (
        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th>Event line</th>
                <th>Quote line</th>
                <th>Awarded</th>
              </tr>
            </thead>
            <tbody>
              {award.allocations.map((row, i) => (
                <tr key={`${row.sourcingEventLineId}-${i}`}>
                  <td className="ui-muted">
                    {row.sourcingEventLineId.slice(0, 8)}…
                  </td>
                  <td className="ui-muted">
                    {row.supplierQuotationLineId.slice(0, 8)}…
                  </td>
                  <td>{row.awardedAmount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {canEdit && !locked ? (
        <div
          className="ui-form-grid"
          style={{ marginTop: '1rem', alignItems: 'end' }}
        >
          <label>
            Award all lines to quotation
            <select
              value={selectedQuoteId}
              onChange={(e) => setSelectedQuoteId(e.target.value)}
            >
              <option value="">— Select quote —</option>
              {quotes.map((q) => (
                <option key={q.quotationId} value={q.quotationId}>
                  {q.documentNumber} ({q.totalAmount} {q.currency})
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="ui-btn ui-btn--primary"
            disabled={busy !== null || !selectedQuoteId}
            onClick={() => void awardAllFromQuote()}
          >
            {busy === 'save' ? 'Saving…' : 'Save award draft'}
          </button>
          <button
            type="button"
            className="ui-btn ui-btn--ghost"
            disabled={
              busy !== null ||
              !award?.allocations?.length ||
              award.status === 'approved'
            }
            onClick={() => void approve()}
          >
            {busy === 'approve' ? 'Approving…' : 'Approve award'}
          </button>
        </div>
      ) : null}

      {award?.status === 'approved' ? (
        <div className="ui-form-actions" style={{ marginTop: '1rem' }}>
          <button
            type="button"
            className="ui-btn ui-btn--primary"
            disabled={busy !== null}
            onClick={() => void createPos()}
          >
            {busy === 'po' ? 'Creating…' : 'Create purchase orders'}
          </button>
        </div>
      ) : null}

      {createdPoIds.length > 0 ? (
        <ul className="approval-inbox__timeline" style={{ marginTop: '0.75rem' }}>
          {createdPoIds.map((poId) => (
            <li key={poId}>
              <Link to={`/buyer/purchase-orders/${poId}`} className="ui-link">
                Open PO {poId.slice(0, 8)}…
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}