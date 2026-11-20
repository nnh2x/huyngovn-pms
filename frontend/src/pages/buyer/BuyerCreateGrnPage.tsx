import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { listActiveDeliveryLocations } from '../../api/delivery-locations';
import {
  createPoGoodsReceipt,
  getPurchaseOrder,
  listPurchaseOrders,
} from '../../api/purchase-orders';
import { useAuth } from '../../context/AuthContext';
import { PageHeader } from '../../components/ui/PageHeader';
import type { PurchaseOrderListItem } from '../../types/purchase-order';
import '../../components/ui/ui.css';

export function BuyerCreateGrnPage() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [issuedPos, setIssuedPos] = useState<PurchaseOrderListItem[]>([]);
  const [poId, setPoId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [locations, setLocations] = useState<{ id: string; name: string }[]>(
    [],
  );
  const [previewLines, setPreviewLines] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    try {
      const [poRes, locs] = await Promise.all([
        listPurchaseOrders(session.token, { page: 1, limit: 100 }),
        listActiveDeliveryLocations(session.token),
      ]);
      const issued = poRes.data.filter((p) => p.status === 'issued');
      setIssuedPos(issued);
      if (issued[0]) setPoId(issued[0].id);
      setLocations(locs);
      if (locs[0]) setLocationId(locs[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load failed');
    } finally {
      setLoading(false);
    }
  }, [session?.token]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!session?.token || !poId) return;
    void (async () => {
      try {
        const po = await getPurchaseOrder(session.token, poId);
        setPreviewLines(po.lines.length);
      } catch {
        setPreviewLines(0);
      }
    })();
  }, [session?.token, poId]);

  async function onSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!session?.token || !poId || !locationId) return;
    setBusy(true);
    setError(null);
    try {
      const po = await getPurchaseOrder(session.token, poId);
      const created = await createPoGoodsReceipt(session.token, poId, {
        idempotencyKey: crypto.randomUUID(),
        deliveryLocationId: locationId,
        lines: po.lines.map((line) => ({
          purchaseOrderLineId: line.id,
          quantityAccepted: '1.0000',
          quantityRejected: '0.0000',
        })),
      });
      void navigate(`/buyer/goods-receipts/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create GRN failed');
      setBusy(false);
    }
  }

  if (loading) return <p className="ui-muted">Loading…</p>;

  return (
    <>
      <PageHeader
        kicker="Procurement / Fulfillment"
        title="Create goods receipt"
        description="Draft GRN against an issued purchase order"
        actions={
          <Link to="/buyer/goods-receipts" className="ui-btn ui-btn--ghost">
            All GRNs
          </Link>
        }
      />
      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}

      {issuedPos.length === 0 ? (
        <p className="ui-muted">
          No issued POs — issue a purchase order first, or open an existing PO
          detail to create a GRN there.
        </p>
      ) : (
        <form className="ui-data-panel" onSubmit={(ev) => void onSubmit(ev)}>
          <div className="ui-form-grid">
            <label>
              Purchase order
              <select value={poId} onChange={(e) => setPoId(e.target.value)}>
                {issuedPos.map((po) => (
                  <option key={po.id} value={po.id}>
                    {po.documentNumber} · {po.totalAmount} {po.currency}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Delivery location
              <select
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
          </div>
          <p className="ui-muted" style={{ marginTop: '0.75rem' }}>
            {previewLines} PO line{previewLines === 1 ? '' : 's'} will receive
            default accepted qty 1.0 — adjust on GRN detail before posting.
          </p>
          <div className="ui-form-actions" style={{ marginTop: '1rem' }}>
            <button
              type="submit"
              className="ui-btn ui-btn--primary"
              disabled={busy || !poId || !locationId}
            >
              {busy ? 'Creating…' : 'Create draft GRN'}
            </button>
          </div>
        </form>
      )}
    </>
  );
}