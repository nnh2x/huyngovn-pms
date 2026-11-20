import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listPurchaseRequisitions } from '../../api/purchase-requisitions';
import { useAuth } from '../../context/AuthContext';
import { useMocks } from '../../config/features';
import { mockPurchaseRequisitions } from '../../data/mock/procurement';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import { MockBanner } from '../shared/MockBanner';
import type { PurchaseRequisitionListItem } from '../../types/purchase-requisition';
import '../shared/page-widgets.css';
import '../../components/ui/ui.css';

const STATUS_OPTIONS = [
  '',
  'draft',
  'pending_approval',
  'approved',
  'closed',
  'cancelled',
] as const;

function formatMoney(v: string): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return v;
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(n);
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function BuyerPurchaseRequisitionsPage() {
  const { session } = useAuth();
  const [rows, setRows] = useState<PurchaseRequisitionListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      if (useMocks) {
        setRows(
          mockPurchaseRequisitions.map((m) => ({
            id: m.id,
            documentNumber: m.number,
            status: m.status,
            fiscalPeriodId: '',
            createdByUserId: '',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            totalAmount: m.amount.replace(/\D/g, '') + '.00',
            budgetStatus: 'none',
          })),
        );
        setTotal(mockPurchaseRequisitions.length);
      } else {
        const res = await listPurchaseRequisitions(session.token, {
          page,
          limit: 20,
          q: q.trim() || undefined,
          status: status || undefined,
        });
        setRows(res.data);
        setTotal(res.meta.total);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load PRs');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [session?.token, page, q, status]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <MockBanner />
      <PageHeader
        title="Purchase requisitions"
        description="FE-04 — danh sách PR theo Figma buyer portal; nguồn API hoặc mock."
        actions={
          <button type="button" className="ui-btn ui-btn--primary" disabled>
            Tạo PR (sắp có)
          </button>
        }
      />

      <div className="ui-toolbar ui-card">
        <label className="ui-field ui-field--inline">
          <span>Tìm số chứng từ</span>
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="PR-000123"
          />
        </label>
        <label className="ui-field ui-field--inline">
          <span>Trạng thái</span>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s || 'all'} value={s}>
                {s ? s.replaceAll('_', ' ') : 'Tất cả'}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="ui-btn ui-btn--ghost"
          onClick={() => void load()}
        >
          Làm mới
        </button>
      </div>

      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}
      {loading ? <p className="ui-muted">Đang tải…</p> : null}
      {!loading && rows.length === 0 ? (
        <p className="ui-muted">Chưa có PR nào phù hợp bộ lọc.</p>
      ) : null}

      <div className="ui-table-wrap">
        <table className="ui-table">
          <thead>
            <tr>
              <th>Số chứng từ</th>
              <th>Giá trị</th>
              <th>Budget</th>
              <th>Trạng thái</th>
              <th>Cập nhật</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>
                  <Link to={`/buyer/purchase-requisitions/${row.id}`}>
                    <strong>{row.documentNumber}</strong>
                  </Link>
                </td>
                <td>{formatMoney(row.totalAmount)}</td>
                <td>
                  <Badge status={row.budgetStatus} label={row.budgetStatus} />
                </td>
                <td>
                  <Badge status={row.status} />
                </td>
                <td>{formatDate(row.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!useMocks && total > 20 ? (
        <div className="ui-pagination">
          <button
            type="button"
            className="ui-btn ui-btn--ghost"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Trước
          </button>
          <span className="ui-muted">
            Trang {page} · {total} bản ghi
          </span>
          <button
            type="button"
            className="ui-btn ui-btn--ghost"
            disabled={page * 20 >= total}
            onClick={() => setPage((p) => p + 1)}
          >
            Sau
          </button>
        </div>
      ) : null}
    </>
  );
}