import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getGoodsReceipt, postGoodsReceipt } from '../../api/goods-receipts';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import type { GoodsReceiptDetail } from '../../types/goods-receipt';
import '../../components/ui/ui.css';

export function BuyerGoodsReceiptDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { session } = useAuth();
  const [grn, setGrn] = useState<GoodsReceiptDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [postBusy, setPostBusy] = useState(false);

  async function load(): Promise<void> {
    if (!session?.token || !id) return;
    setLoading(true);
    setError(null);
    try {
      setGrn(await getGoodsReceipt(session.token, id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load failed');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [session?.token, id]);

  async function handlePost(): Promise<void> {
    if (!session?.token || !id) return;
    setPostBusy(true);
    setError(null);
    try {
      await postGoodsReceipt(session.token, id, crypto.randomUUID());
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Post failed');
    } finally {
      setPostBusy(false);
    }
  }

  if (loading) return <p className="ui-muted">Loading…</p>;
  if (error || !grn) {
    return (
      <>
        <p className="ui-alert ui-alert--danger">{error ?? 'Not found'}</p>
        <Link to="/buyer/goods-receipts">← All GRNs</Link>
      </>
    );
  }

  return (
    <>
      <PageHeader
        kicker="Procurement / Fulfillment"
        title={grn.documentNumber}
        description="Goods receipt lines and posting status"
        actions={
          <>
            <Link to="/buyer/goods-receipts" className="ui-btn ui-btn--ghost">
              All GRNs
            </Link>
            {grn.status === 'draft' ? (
              <button
                type="button"
                className="ui-btn ui-btn--primary"
                disabled={postBusy}
                onClick={() => void handlePost()}
              >
                {postBusy ? 'Posting…' : 'Post GRN'}
              </button>
            ) : null}
          </>
        }
      />
      <section className="ui-data-panel">
        <dl className="ui-dl">
          <div>
            <dt>Status</dt>
            <dd>
              <Badge status={grn.status} />
            </dd>
          </div>
          <div>
            <dt>Purchase order</dt>
            <dd>
              <Link
                to={`/buyer/purchase-orders/${grn.purchaseOrderId}`}
                className="ui-link"
              >
                Open PO
              </Link>
            </dd>
          </div>
          <div>
            <dt>Posted</dt>
            <dd>
              {grn.postedAt
                ? new Date(grn.postedAt).toLocaleString()
                : 'Not posted'}
            </dd>
          </div>
        </dl>
        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th>PO line</th>
                <th>Accepted</th>
                <th>Rejected</th>
              </tr>
            </thead>
            <tbody>
              {grn.lines.map((line) => (
                <tr key={line.id}>
                  <td>{line.purchaseOrderLineId.slice(0, 8)}…</td>
                  <td>{line.quantityAccepted}</td>
                  <td>{line.quantityRejected}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}