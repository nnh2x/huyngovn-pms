import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getPurchaseOrder } from '../../api/purchase-orders';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import type { PurchaseOrderDetail } from '../../types/purchase-order';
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

export function SupplierPurchaseOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { session } = useAuth();
  const [po, setPo] = useState<PurchaseOrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!session?.token || !id) return;
    void (async () => {
      setLoading(true);
      try {
        setPo(await getPurchaseOrder(session.token, id));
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
        <Link to="/supplier/purchase-orders">← Back</Link>
      </>
    );
  }

  return (
    <>
      <PageHeader
        kicker="Supplier / Fulfillment"
        title={po.documentNumber}
        description="Review lines and confirmation status (ACK actions in a follow-up ticket)"
        actions={
          <Link to="/supplier/purchase-orders" className="ui-btn ui-btn--ghost">
            All POs
          </Link>
        }
      />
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