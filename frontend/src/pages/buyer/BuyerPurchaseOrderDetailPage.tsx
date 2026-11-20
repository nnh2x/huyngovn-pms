import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  getPoChangeHistory,
  getPurchaseOrder,
  listPoDeliveryShipments,
  listPoGoodsReceipts,
} from '../../api/purchase-orders';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import type {
  DeliveryShipment,
  GoodsReceipt,
  PoChangeHistory,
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
  const { session } = useAuth();
  const [po, setPo] = useState<PurchaseOrderDetail | null>(null);
  const [history, setHistory] = useState<PoChangeHistory | null>(null);
  const [shipments, setShipments] = useState<DeliveryShipment[]>([]);
  const [receipts, setReceipts] = useState<GoodsReceipt[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!session?.token || !id) return;
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const [order, ch, ship, grn] = await Promise.all([
          getPurchaseOrder(session.token, id),
          getPoChangeHistory(session.token, id).catch(() => null),
          listPoDeliveryShipments(session.token, id).catch(() => []),
          listPoGoodsReceipts(session.token, id).catch(() => []),
        ]);
        setPo(order);
        setHistory(ch);
        setShipments(ship);
        setReceipts(grn);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Load failed');
      } finally {
        setLoading(false);
      }
    })();
  }, [session?.token, id]);

  if (loading) return <p className="ui-muted">Loading…</p>;
  if (error || !po) {
    return (
      <>
        <p className="ui-alert ui-alert--danger">{error ?? 'Not found'}</p>
        <Link to="/buyer/purchase-orders">← Back to list</Link>
      </>
    );
  }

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
                    {g.receivedAt
                      ? new Date(g.receivedAt).toLocaleString()
                      : '—'}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}