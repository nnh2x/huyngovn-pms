import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { listItems } from '../../api/items';
import {
  getPurchaseRequisition,
  submitPurchaseRequisition,
} from '../../api/purchase-requisitions';
import type { ItemMaster } from '../../types/item';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import type { PurchaseRequisitionDetail } from '../../types/purchase-requisition';
import '../shared/page-widgets.css';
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

export function BuyerPurchaseRequisitionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { session } = useAuth();
  const [pr, setPr] = useState<PurchaseRequisitionDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitBusy, setSubmitBusy] = useState(false);
  const [catalog, setCatalog] = useState<ItemMaster[]>([]);

  useEffect(() => {
    if (!session?.token) return;
    void listItems(session.token)
      .then(setCatalog)
      .catch(() => setCatalog([]));
  }, [session?.token]);

  useEffect(() => {
    if (!session?.token || !id) return;
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const row = await getPurchaseRequisition(session.token, id);
        setPr(row);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Load failed');
      } finally {
        setLoading(false);
      }
    })();
  }, [session?.token, id]);

  if (loading) {
    return <p className="ui-muted">Đang tải chi tiết…</p>;
  }

  if (error || !pr) {
    return (
      <>
        <p className="ui-alert ui-alert--danger">{error ?? 'Not found'}</p>
        <Link to="/buyer/purchase-requisitions">← Quay lại danh sách</Link>
      </>
    );
  }

  const lineTotal = pr.lines.reduce(
    (sum, line) => sum + Number(line.amount ?? 0),
    0,
  );

  async function submit(): Promise<void> {
    if (!session?.token || !id) return;
    setSubmitBusy(true);
    setError(null);
    try {
      const updated = await submitPurchaseRequisition(session.token, id);
      setPr(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submit failed');
    } finally {
      setSubmitBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        kicker="Procurement / Buyer"
        title={pr.documentNumber}
        description={
          pr.title ??
          'Purchase requisition detail — line-level budget allocation'
        }
        actions={
          <>
            {pr.status === 'draft' ? (
              <button
                type="button"
                className="ui-btn ui-btn--primary"
                disabled={submitBusy}
                onClick={() => void submit()}
              >
                {submitBusy ? 'Submitting…' : 'Submit for approval'}
              </button>
            ) : null}
            <Link
              to="/buyer/purchase-requisitions"
              className="ui-btn ui-btn--ghost"
            >
              All requests
            </Link>
          </>
        }
      />

      <div className="ui-grid-2">
        <section className="ui-data-panel">
          <h2 className="ui-section-title">Thông tin</h2>
          <dl className="ui-dl">
            <div>
              <dt>Trạng thái</dt>
              <dd>
                <Badge status={pr.status} />
              </dd>
            </div>
            <div>
              <dt>Phê duyệt</dt>
              <dd>
                <Badge status={pr.approvalStatus} />
              </dd>
            </div>
            <div>
              <dt>Phiên bản</dt>
              <dd>Rev {pr.revisionNumber}</dd>
            </div>
            <div>
              <dt>Cần hàng</dt>
              <dd>{pr.neededByDate ?? '—'}</dd>
            </div>
            <div>
              <dt>Ghi chú</dt>
              <dd>{pr.notes ?? '—'}</dd>
            </div>
          </dl>
        </section>
        <section className="ui-data-panel">
          <h2 className="ui-section-title">Tổng giá trị</h2>
          <p className="ui-stat__value" style={{ marginTop: '0.5rem' }}>
            {formatMoney(String(lineTotal))}
          </p>
          <p className="ui-muted">{pr.lines.length} dòng</p>
        </section>
      </div>

      <section className="ui-data-panel" style={{ marginTop: '1rem' }}>
        <h2 className="ui-section-title">Line items</h2>
        <div className="ui-table-wrap">
        <table className="ui-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Item</th>
              <th>Số lượng</th>
              <th>Đơn giá</th>
              <th>Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            {pr.lines.map((line) => {
              const item = catalog.find((i) => i.id === line.itemMasterId);
              return (
              <tr key={line.id}>
                <td>{line.lineNumber}</td>
                <td className="ui-muted">
                  {item
                    ? `${item.itemCode} — ${item.name}`
                    : line.itemMasterId
                      ? `${line.itemMasterId.slice(0, 8)}…`
                      : '—'}
                </td>
                <td>{line.quantity ?? '—'}</td>
                <td>{line.unitPrice ? formatMoney(line.unitPrice) : '—'}</td>
                <td>{formatMoney(line.amount)}</td>
              </tr>
            );
            })}
          </tbody>
        </table>
        </div>
      </section>
    </>
  );
}