import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listSourcingEvents } from '../../api/sourcing-events';
import { useAuth } from '../../context/AuthContext';
import { useMocks } from '../../config/features';
import { mockSourcingEvents } from '../../data/mock/procurement';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import { TabStrip } from '../../components/ui/TabStrip';
import type { SourcingEventListItem } from '../../types/sourcing';
import '../../components/ui/ui.css';

const TABS = [
  { id: 'all', label: 'All events' },
  { id: 'rfq', label: 'RFQ' },
  { id: 'rfp', label: 'RFP' },
] as const;

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' }).format(
      new Date(iso),
    );
  } catch {
    return iso;
  }
}

export function BuyerSourcingPage() {
  const { session } = useAuth();
  const [rows, setRows] = useState<SourcingEventListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] =
    useState<(typeof TABS)[number]['id']>('all');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      if (useMocks) {
        setRows(
          mockSourcingEvents.map((m) => ({
            id: m.id,
            documentNumber: m.code,
            eventType: m.type,
            title: m.title,
            status: m.status === 'open' ? 'draft' : m.status,
            responseDeadline: m.deadline,
            quotationsOpenedAt: m.status === 'open' ? new Date().toISOString() : null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          })),
        );
        setTotal(mockSourcingEvents.length);
      } else {
        const res = await listSourcingEvents(session.token, { page, limit: 20 });
        setRows(res.data);
        setTotal(res.meta.total);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [session?.token, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = rows.filter((row) => {
    if (activeTab !== 'all' && row.eventType !== activeTab) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      row.documentNumber.toLowerCase().includes(q) ||
      row.title.toLowerCase().includes(q)
    );
  });

  return (
    <>
      <PageHeader
        kicker="Procurement / Buyer"
        title="RFQ / RFP"
        description="Create and manage sourcing events from approved purchase requisitions"
        actions={
          <button type="button" className="ui-btn ui-btn--primary" disabled>
            Create event
          </button>
        }
      />
      <TabStrip
        tabs={[...TABS]}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as (typeof TABS)[number]['id'])}
      />

      <section className="ui-data-panel">
        <div className="ui-data-panel__controls">
          <label className="ui-search-surface">
            <span aria-hidden="true">⌕</span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by code or title…"
              aria-label="Search sourcing events"
            />
          </label>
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

        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Title</th>
                <th>Type</th>
                <th>Response deadline</th>
                <th>Quotations</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id}>
                  <td>
                    <Link to={`/buyer/sourcing/${row.id}`} className="ui-link">
                      <strong>{row.documentNumber}</strong>
                    </Link>
                  </td>
                  <td>{row.title}</td>
                  <td>{row.eventType.toUpperCase()}</td>
                  <td>{formatDate(row.responseDeadline)}</td>
                  <td>
                    {row.quotationsOpenedAt ? (
                      <Badge status="open" label="Open" />
                    ) : (
                      <span className="ui-muted">Not opened</span>
                    )}
                  </td>
                  <td>
                    <Badge status={row.status} />
                  </td>
                  <td>
                    <Link
                      to={`/buyer/sourcing/${row.id}`}
                      className="ui-btn ui-btn--ghost"
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!useMocks && total > 20 ? (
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
              Page {page} · {total} events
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