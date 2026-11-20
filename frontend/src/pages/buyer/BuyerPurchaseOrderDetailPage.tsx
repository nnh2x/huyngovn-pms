import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { listActiveDeliveryLocations } from '../../api/delivery-locations';
import {
  cancelPurchaseOrder,
  createPoGoodsReceipt,
  getPoChangeHistory,
  getPurchaseOrder,
  listPoConfirmationEvents,
  listPoDeliveryShipments,
  listPoGoodsReceipts,
  submitBuyerPoConfirmationRespond,
} from '../../api/purchase-orders';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import type {
  DeliveryShipment,
  GoodsReceipt,
  PoChangeHistory,
  PoConfirmationEvent,
  PurchaseOrderDetail,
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

export function BuyerPurchaseOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { session } = useAuth();
  const [po, setPo] = useState<PurchaseOrderDetail | null>(null);
  const [history, setHistory] = useState<PoChangeHistory | null>(null);
  const [confirmEvents, setConfirmEvents] = useState<PoConfirmationEvent[]>([]);
  const [shipments, setShipments] = useState<DeliveryShipment[]>([]);
  const [receipts, setReceipts] = useState<GoodsReceipt[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [respondMessage, setRespondMessage] = useState('');
  const [respondBusy, setRespondBusy] = useState(false);
  const [locationId, setLocationId] = useState('');
  const [locations, setLocations] = useState<{ id: string; name: string }[]>(
    [],
  );
  const [grnBusy, setGrnBusy] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelBusy, setCancelBusy] = useState(false);

  const load = useCallback(async () => {
    if (!session?.token || !id) return;
    setLoading(true);
    setError(null);
    try {
      const [order, ch, events, ship, grn] = await Promise.all([
        getPurchaseOrder(session.token, id),
        getPoChangeHistory(session.token, id).catch(() => null),
        listPoConfirmationEvents(session.token, id).catch(() => []),
        listPoDeliveryShipments(session.token, id).catch(() => []),
        listPoGoodsReceipts(session.token, id).catch(() => []),
      ]);
      setPo(order);
      setHistory(ch);
      setConfirmEvents(events);
      setShipments(ship);
      setReceipts(grn);
      const locs = await listActiveDeliveryLocations(session.token).catch(
        () => [],
      );
      setLocations(locs);
      if (locs[0]) setLocationId((prev) => prev || locs[0]!.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load failed');
      setPo(null);
    } finally {
      setLoading(false);
    }
  }, [session?.token, id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function createDraftGrn(): Promise<void> {
    if (!session?.token || !id || !po || !locationId) return;
    setGrnBusy(true);
    setError(null);
    try {
      const created = await createPoGoodsReceipt(session.token, id, {
        idempotencyKey: crypto.randomUUID(),
        deliveryLocationId: locationId,
        lines: po.lines.map((line) => ({
          purchaseOrderLineId: line.id,
          quantityAccepted: '1.0000',
          quantityRejected: '0.0000',
        })),
      });
      navigate(`/buyer/goods-receipts/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'GRN create failed');
      setGrnBusy(false);
    }
  }

  const needsBuyerResponse = po?.supplierConfirmationStatus === 'change_requested';

  const canCancelWholePo =
    po &&
    po.status !== 'cancelled' &&
    (po.status === 'issued' || po.status === 'approved');

  async function submitCancel(): Promise<void> {
    if (!session?.token || !id || !canCancelWholePo) return;
    const reason = cancelReason.trim();
    if (!reason) {
      setError('Cancellation reason is required.');
      return;
    }
    if (!window.confirm('Cancel this purchase order? This releases open budget commitment.')) {
      return;
    }
    setCancelBusy(true);
    setError(null);
    try {
      await cancelPurchaseOrder(session.token, id, {
        idempotencyKey: crypto.randomUUID(),
        reason,
      });
      setCancelReason('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cancel failed');
    } finally {
      setCancelBusy(false);
    }
  }

  async function submitBuyerResponse(): Promise<void> {
    if (!session?.token || !id || !needsBuyerResponse) return;
    const msg = respondMessage.trim();
    if (!msg) {
      setError('A message is required when responding to a date change request.');
      return;
    }
    setRespondBusy(true);
    setError(null);
    try {
      await submitBuyerPoConfirmationRespond(session.token, id, {
        idempotencyKey: crypto.randomUUID(),
        message: msg,
      });
      setRespondMessage('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Response failed');
    } finally {
      setRespondBusy(false);
    }
  }

  if (loading) return <p className="ui-muted">Loading…</p>;
  if (error && !po) {
    return (
      <>
        <p className="ui-alert ui-alert--danger">{error}</p>
        <Link to="/buyer/purchase-orders">← Back to list</Link>
      </>
    );
  }
  if (!po) {
    return (
      <>
        <p className="ui-alert ui-alert--danger">Not found</p>
        <Link to="/buyer/purchase-orders">← Back to list</Link>
      </>
    );
  }

  const lastDateChange = [...confirmEvents]
    .reverse()
    .find((e) => e.eventType === 'request_date_change');

  return (
    <>
      <PageHeader
        kicker="Procurement / Buyer"
        title={po.documentNumber}
        description="Purchase order detail, fulfillment timeline, and revisions"
        actions={
          <Link to="/buyer/purchase-orders" className="ui-btn ui-btn--ghost">
            All orders
          </Link>
        }
      />

      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}

      <div className="ui-grid-2">
        <section className="ui-data-panel">
          <h2 className="ui-section-title">Order header</h2>
          <dl className="ui-dl">
            <div>
              <dt>Status</dt>
              <dd>
                <Badge status={po.status} />
              </dd>
            </div>
            <div>
              <dt>Approval</dt>
              <dd>
                <Badge status={po.approvalStatus} />
              </dd>
            </div>
            <div>
              <dt>Supplier ACK</dt>
              <dd>
                <Badge status={po.supplierConfirmationStatus} />
              </dd>
            </div>
            <div>
              <dt>Total</dt>
              <dd>{formatMoney(po.totalAmount, po.currency)}</dd>
            </div>
            <div>
              <dt>Payment terms</dt>
              <dd>{po.paymentTerms ?? '—'}</dd>
            </div>
          </dl>
        </section>
        <section className="ui-data-panel">
          <h2 className="ui-section-title">Change history</h2>
          {history && history.timeline.length > 0 ? (
            <ul className="approval-inbox__timeline">
              {history.timeline.map((ev, i) => (
                <li key={`${ev.kind}-${i}`}>
                  <strong>{ev.kind}</strong> — {ev.summary}
                  <time className="ui-muted">
                    {new Date(ev.occurredAt).toLocaleString()}
                  </time>
                </li>
              ))}
            </ul>
          ) : (
            <p className="ui-muted">No timeline events yet.</p>
          )}
        </section>
      </div>

      {needsBuyerResponse ? (
        <section className="ui-data-panel" style={{ marginTop: '1rem' }}>
          <h2 className="ui-section-title">Supplier date change request</h2>
          {lastDateChange ? (
            <p className="ui-muted">
              Supplier proposed delivery{' '}
              <strong>{lastDateChange.proposedDeliveryDate ?? '—'}</strong>
              {lastDateChange.message ? ` — “${lastDateChange.message}”` : null}
            </p>
          ) : (
            <p className="ui-muted">
              Supplier requested a delivery date change. Record your decision or
              counter-offer below (resets confirmation to pending).
            </p>
          )}
          <label className="ui-field" style={{ display: 'block' }}>
            <span>Buyer response</span>
            <textarea
              className="ui-input"
              rows={3}
              value={respondMessage}
              onChange={(e) => setRespondMessage(e.target.value)}
              disabled={respondBusy}
              placeholder="Accept counter-date, reject, or ask supplier to re-ack…"
            />
          </label>
          <button
            type="button"
            className="ui-btn ui-btn--primary"
            disabled={respondBusy}
            onClick={() => void submitBuyerResponse()}
          >
            {respondBusy ? 'Sending…' : 'Send response'}
          </button>
        </section>
      ) : null}

      <section className="ui-data-panel" style={{ marginTop: '1rem' }}>
        <h2 className="ui-section-title">Supplier confirmation</h2>
        {confirmEvents.length === 0 ? (
          <p className="ui-muted">No confirmation events yet.</p>
        ) : (
          <ul className="approval-inbox__timeline">
            {confirmEvents.map((ev) => (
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
                <th>Unit price</th>
                <th>Tax</th>
                <th>Line total</th>
              </tr>
            </thead>
            <tbody>
              {po.lines.map((line) => (
                <tr key={line.id}>
                  <td>{line.lineNumber}</td>
                  <td>{formatMoney(line.unitPrice, po.currency)}</td>
                  <td>{formatMoney(line.taxAmount, po.currency)}</td>
                  <td>{formatMoney(line.lineTotal, po.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="ui-grid-2" style={{ marginTop: '1rem' }}>
        <section className="ui-data-panel">
          <h2 className="ui-section-title">Delivery shipments</h2>
          {shipments.length === 0 ? (
            <p className="ui-muted">No shipments recorded.</p>
          ) : (
            <ul className="approval-inbox__timeline">
              {shipments.map((s) => (
                <li key={s.id}>
                  <Badge status={s.status} />
                  <span>{s.carrierName ?? 'Carrier TBD'}</span>
                  <time className="ui-muted">
                    {s.plannedShipDate
                      ? new Date(s.plannedShipDate).toLocaleDateString()
                      : '—'}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="ui-data-panel">
          <h2 className="ui-section-title">Goods receipts</h2>
          {receipts.length === 0 ? (
            <p className="ui-muted">No GRNs posted.</p>
          ) : (
            <ul className="approval-inbox__timeline">
              {receipts.map((g) => (
                <li key={g.id}>
                  <strong>{g.documentNumber}</strong>
                  <Badge status={g.status} />
                  <time className="ui-muted">
                    {g.postedAt
                      ? new Date(g.postedAt).toLocaleString()
                      : '—'}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {canCancelWholePo ? (
        <section className="ui-data-panel" style={{ marginTop: '1rem' }}>
          <h2 className="ui-section-title">Cancel purchase order</h2>
          <p className="ui-muted">
            Whole-PO cancel is blocked when GRN is posted, invoices submitted, or payments posted.
          </p>
          <label className="ui-field" style={{ display: 'block' }}>
            <span>Reason</span>
            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={3}
              required
            />
          </label>
          <button
            type="button"
            className="ui-btn ui-btn--danger"
            disabled={cancelBusy}
            onClick={() => void submitCancel()}
          >
            {cancelBusy ? 'Cancelling…' : 'Cancel PO'}
          </button>
        </section>
      ) : null}

      {po.status === 'issued' ? (
        <section className="ui-data-panel" style={{ marginTop: '1rem' }}>
          <h2 className="ui-section-title">Create draft GRN</h2>
          <p className="ui-muted">
            One accepted qty per PO line — adjust on GRN detail before posting.
          </p>
          <label className="ui-field" style={{ display: 'block' }}>
            <span>Delivery location</span>
            <select
              className="ui-input"
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
            >
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="ui-btn ui-btn--primary"
            disabled={grnBusy || !locationId || po.lines.length === 0}
            onClick={() => void createDraftGrn()}
          >
            {grnBusy ? 'Creating…' : 'Create draft GRN'}
          </button>
        </section>
      ) : null}
    </>
  );
}