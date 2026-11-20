import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listOrgUnits } from '../../api/organization';
import { listPurchaseRequisitions } from '../../api/purchase-requisitions';
import { useAuth } from '../../context/AuthContext';
import { downloadTextFile, rowsToCsv } from '../../utils/csv';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import { TabStrip } from '../../components/ui/TabStrip';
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

const PR_TABS = [
  { id: 'all', label: 'All requests' },
  { id: 'drafts', label: 'My drafts' },
  { id: 'approval', label: 'Awaiting approval' },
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
  const [activeTab, setActiveTab] =
    useState<(typeof PR_TABS)[number]['id']>('all');
  const [orgUnitId, setOrgUnitId] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [orgUnits, setOrgUnits] = useState<{ id: string; code: string; name: string }[]>([]);
  const [exporting, setExporting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session?.token) return;
    void listOrgUnits(session.token, { limit: 200 })
      .then((res) =>
        setOrgUnits(res.data.map((u) => ({ id: u.id, code: u.code, name: u.name }))),
      )
      .catch(() => undefined);
  }, [session?.token]);

  useEffect(() => {
    if (activeTab === 'drafts') setStatus('draft');
    else if (activeTab === 'approval') setStatus('pending_approval');
    else if (activeTab === 'all') setStatus('');
  }, [activeTab]);

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await listPurchaseRequisitions(session.token, {
        page,
        limit: 20,
        q: q.trim() || undefined,
        status: status || undefined,
        orgUnitId: orgUnitId || undefined,
        createdFrom: createdFrom || undefined,
        createdTo: createdTo || undefined,
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load PRs');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [session?.token, page, q, status, orgUnitId, createdFrom, createdTo]);

  async function exportCsv(): Promise<void> {
    if (!session?.token) return;
    setExporting(true);
    setError(null);
    try {
      const res = await listPurchaseRequisitions(session.token, {
        page: 1,
        limit: 500,
        q: q.trim() || undefined,
        status: status || undefined,
        orgUnitId: orgUnitId || undefined,
        createdFrom: createdFrom || undefined,
        createdTo: createdTo || undefined,
      });
      const csv = rowsToCsv(
        ['documentNumber', 'status', 'totalAmount', 'budgetStatus', 'createdAt', 'updatedAt'],
        res.data.map((r) => [
          r.documentNumber,
          r.status,
          r.totalAmount,
          r.budgetStatus,
          r.createdAt,
          r.updatedAt,
        ]),
      );
      downloadTextFile(`purchase-requisitions-${new Date().toISOString().slice(0, 10)}.csv`, csv);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  }

  useEffect(() => {
    void load();
  }, [load]);

  const summaryKpis = [
    {
      label: 'Drafts',
      value: String(rows.filter((r) => r.status === 'draft').length),
      hint: 'On this page',
    },
    {
      label: 'Awaiting approval',
      value: String(
        rows.filter((r) => r.status === 'pending_approval').length,
      ),
      hint: 'On this page',
    },
    {
      label: 'Approved',
      value: String(rows.filter((r) => r.status === 'approved').length),
      hint: 'On this page',
    },
    {
      label: 'In list',
      value: String(total),
      hint: 'Total matching filter',
    },
  ];

  return (
    <>
      <PageHeader
        kicker="Procurement / Buyer"
        title="Purchase requisitions"
        description="Create, track and amend requests with line-level budget allocation"
        actions={
          <Link
            to="/buyer/purchase-requisitions/new"
            className="ui-btn ui-btn--primary"
          >
            Create requisition
          </Link>
        }
      />

      <TabStrip
        tabs={[...PR_TABS]}
        activeId={activeTab}
        onChange={(id) => {
          setActiveTab(id as (typeof PR_TABS)[number]['id']);
          setPage(1);
        }}
      />

      <div className="ui-grid-4">
        {summaryKpis.map((k) => (
          <article key={k.label} className="ui-card ui-stat">
            <span className="ui-stat__label">{k.label}</span>
            <span className="ui-stat__value">{k.value}</span>
            <span className="ui-stat__hint">{k.hint}</span>
          </article>
        ))}
      </div>

      <section className="ui-data-panel" style={{ marginTop: '1rem' }}>
        <div className="ui-data-panel__controls">
          <label className="ui-search-surface">
            <span aria-hidden="true">⌕</span>
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search by document, owner or reference…"
              aria-label="Search purchase requisitions"
            />
          </label>
          <select
            className="ui-filter-select"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setActiveTab('all');
              setPage(1);
            }}
            aria-label="Status filter"
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s || 'all'} value={s}>
                {s ? `Status: ${s.replaceAll('_', ' ')}` : 'Status: All'}
              </option>
            ))}
          </select>
          <input
            type="date"
            className="ui-filter-select"
            value={createdFrom}
            onChange={(e) => {
              setCreatedFrom(e.target.value);
              setPage(1);
            }}
            aria-label="Created from"
          />
          <input
            type="date"
            className="ui-filter-select"
            value={createdTo}
            onChange={(e) => {
              setCreatedTo(e.target.value);
              setPage(1);
            }}
            aria-label="Created to"
          />
          <select
            className="ui-filter-select"
            value={orgUnitId}
            onChange={(e) => {
              setOrgUnitId(e.target.value);
              setPage(1);
            }}
            aria-label="Org unit"
          >
            <option value="">Org: All</option>
            {orgUnits.map((u) => (
              <option key={u.id} value={u.id}>
                {u.code} — {u.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="ui-chip ui-chip--neutral"
            disabled={exporting}
            onClick={() => void exportCsv()}
          >
            {exporting ? 'Exporting…' : 'Export CSV'}
          </button>
          <button
            type="button"
            className="ui-btn ui-btn--ghost"
            onClick={() => void load()}
          >
            Refresh
          </button>
        </div>

        {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}
        {loading ? <p className="ui-muted">Loading…</p> : null}
        {!loading && rows.length === 0 ? (
          <p className="ui-muted">No PRs match the current filters.</p>
        ) : null}

        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th>PR number</th>
                <th>Requester / department</th>
                <th>Need by</th>
                <th>Estimated total</th>
                <th>Budget</th>
                <th>Status</th>
                <th>Updated</th>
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
                  <td className="ui-muted">—</td>
                  <td className="ui-muted">—</td>
                  <td>{formatMoney(row.totalAmount)}</td>
                  <td>
                    <Badge status={row.budgetStatus} />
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

        {total > 20 ? (
          <div className="ui-pagination">
            <button
              type="button"
              className="ui-chip ui-chip--neutral"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              ‹ Previous
            </button>
            <span className="ui-muted">
              Page {page} · {total} records
            </span>
            <button
              type="button"
              className="ui-chip ui-chip--neutral"
              disabled={page * 20 >= total}
              onClick={() => setPage((p) => p + 1)}
            >
              Next ›
            </button>
          </div>
        ) : null}
      </section>
    </>
  );
}