import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  getPurchaseOrder,
  listPoConfirmationEvents,
  submitSupplierPoConfirmation,
} from '../../api/purchase-orders';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import type {
  PoConfirmationEvent,
  PurchaseOrderDetail,
  SupplierPoConfirmationAction,
} from '../../types/purchase-order';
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

const CONFIRM_ACTIONS: {
  id: SupplierPoConfirmationAction;
  label: string;
  description: string;
}[] = [
  {
    id: 'acknowledge',
    label: 'Acknowledge',
    description: 'Confirm you can fulfill this PO as issued.',
  },
  {
    id: 'reject',
    label: 'Reject',
    description: 'Decline the order (optional comment for buyer).',
  },
  {
    id: 'request_date_change',
    label: 'Request date change',
    description: 'Propose a different delivery date.',
  },
];

export function SupplierPurchaseOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { session } = useAuth();
  const [po, setPo] = useState<PurchaseOrderDetail | null>(null);
  const [events, setEvents] = useState<PoConfirmationEvent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [action, setAction] =
    useState<SupplierPoConfirmationAction>('acknowledge');
  const [message, setMessage] = useState('');
  const [proposedDate, setProposedDate] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const load = useCallback(async () => {
    if (!session?.token || !id) return;
    setLoading(true);
    setError(null);
    try {
      const [detail, timeline] = await Promise.all([
        getPurchaseOrder(session.token, id),
        listPoConfirmationEvents(session.token, id),
      ]);
      setPo(detail);
      setEvents(timeline);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load failed');
      setPo(null);
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, [session?.token, id]);

  useEffect(() => {
    void load();
  }, [load]);

  const canConfirm =
    po?.status === 'issued' && po.supplierConfirmationStatus === 'pending';

  async function submitConfirmation(): Promise<void> {
    if (!session?.token || !id || !canConfirm) return;
    if (action === 'request_date_change' && !proposedDate.trim()) {
      setError('Proposed delivery date is required for a date change request.');
      return;
    }
    setActionBusy(true);
    setError(null);
    try {
      await submitSupplierPoConfirmation(session.token, id, {
        action,
        idempotencyKey: crypto.randomUUID(),
        message: message.trim() || undefined,
        proposedDeliveryDate:
          action === 'request_date_change' ? proposedDate : undefined,
      });
      setMessage('');
      setProposedDate('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Confirmation failed');
    } finally {
      setActionBusy(false);
    }
  }

  if (loading) return <p className="ui-muted">Loading…</p>;
  if (error && !po) {
    return (
      <>
        <p className="ui-alert ui-alert--danger">{error}</p>
        <Link to="/supplier/purchase-orders">← Back</Link>
      </>
    );
  }
  if (!po) {
    return (
      <>
        <p className="ui-alert ui-alert--danger">Not found</p>
        <Link to="/supplier/purchase-orders">← Back</Link>
      </>
    );
  }

  return (
    <>
      <PageHeader
        kicker="Supplier / Fulfillment"
        title={po.documentNumber}
        description="Review lines and respond to buyer-issued purchase orders"
        actions={
          <Link to="/supplier/purchase-orders" className="ui-btn ui-btn--ghost">
            All POs
          </Link>
        }
      />

      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}

      <section className="ui-data-panel">
        <dl className="ui-dl">
          <div>
            <dt>Status</dt>
            <dd>
              <Badge status={po.status} />
            </dd>
          </div>
          <div>
            <dt>Confirmation</dt>
            <dd>
              <Badge status={po.supplierConfirmationStatus} />
            </dd>
          </div>
          <div>
            <dt>Total</dt>
            <dd>{formatMoney(po.totalAmount, po.currency)}</dd>
          </div>
          <div>
            <dt>Issued</dt>
            <dd>
              {po.issuedAt
                ? new Date(po.issuedAt).toLocaleString()
                : 'Not issued'}
            </dd>
          </div>
        </dl>
      </section>

      {canConfirm ? (
        <section className="ui-data-panel" style={{ marginTop: '1rem' }}>
          <h2 className="ui-section-title">Supplier confirmation</h2>
          <p className="ui-muted">
            Choose how you respond before fulfillment and shipments can
            proceed.
          </p>
          <div className="ui-chip-row" style={{ margin: '0.75rem 0' }}>
            {CONFIRM_ACTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={
                  action === opt.id
                    ? 'ui-chip ui-chip--active'
                    : 'ui-chip ui-chip--ghost'
                }
                onClick={() => setAction(opt.id)}
                disabled={actionBusy}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <p className="ui-muted">
            {CONFIRM_ACTIONS.find((a) => a.id === action)?.description}
          </p>
          {action === 'request_date_change' ? (
            <label className="ui-field" style={{ display: 'block' }}>
              <span>Proposed delivery date</span>
              <input
                type="date"
                className="ui-input"
                value={proposedDate}
                onChange={(e) => setProposedDate(e.target.value)}
                disabled={actionBusy}
              />
            </label>
          ) : null}
          <label className="ui-field" style={{ display: 'block' }}>
            <span>Comment (optional)</span>
            <textarea
              className="ui-input"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              disabled={actionBusy}
              placeholder="Context for the buyer…"
            />
          </label>
          <button
            type="button"
            className="ui-btn ui-btn--primary"
            disabled={actionBusy}
            onClick={() => void submitConfirmation()}
          >
            {actionBusy ? 'Submitting…' : 'Submit response'}
          </button>
        </section>
      ) : (
        <section className="ui-data-panel" style={{ marginTop: '1rem' }}>
          <h2 className="ui-section-title">Supplier confirmation</h2>
          <p className="ui-muted">
            {po.status !== 'issued'
              ? 'Confirmation is available only after the buyer issues this PO.'
              : 'Your response is on record — no further action required here.'}
          </p>
        </section>
      )}

      <section className="ui-data-panel" style={{ marginTop: '1rem' }}>
        <h2 className="ui-section-title">Confirmation history</h2>
        {events.length === 0 ? (
          <p className="ui-muted">No confirmation events yet.</p>
        ) : (
          <ul className="approval-inbox__timeline">
            {events.map((ev) => (
              <li key={ev.id}>
                <strong>{ev.eventType.replaceAll('_', ' ')}</strong>
                {ev.proposedDeliveryDate ? (
                  <span> — proposed {ev.proposedDeliveryDate}</span>
                ) : null}
                {ev.message ? (
                  <p className="ui-muted">{ev.message}</p>
                ) : null}
                <time className="ui-muted">
                  {new Date(ev.createdAt).toLocaleString()}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="ui-data-panel" style={{ marginTop: '1rem' }}>
        <h2 className="ui-section-title">Line items</h2>
        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Line total</th>
              </tr>
            </thead>
            <tbody>
              {po.lines.map((line) => (
                <tr key={line.id}>
                  <td>{line.lineNumber}</td>
                  <td>{formatMoney(line.lineTotal, po.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}