import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  getEvaluationResults,
  getQuotationComparison,
  getSourcingAward,
  getSourcingEvent,
} from '../../api/sourcing-events';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import { TabStrip } from '../../components/ui/TabStrip';
import type {
  QuotationComparison,
  SourcingAward,
  SourcingEvaluationResult,
  SourcingEventDetail,
} from '../../types/sourcing';
import '../../components/ui/ui.css';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'quotes', label: 'Quote comparison' },
  { id: 'evaluation', label: 'Evaluation' },
  { id: 'award', label: 'Award' },
] as const;

export function BuyerSourcingEventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab =
    (searchParams.get('tab') as (typeof TABS)[number]['id']) || 'overview';
  const { session } = useAuth();
  const [event, setEvent] = useState<SourcingEventDetail | null>(null);
  const [comparison, setComparison] = useState<QuotationComparison | null>(null);
  const [results, setResults] = useState<SourcingEvaluationResult[]>([]);
  const [award, setAward] = useState<SourcingAward | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!session?.token || !id) return;
    setLoading(true);
    setError(null);
    try {
      const ev = await getSourcingEvent(session.token, id);
      setEvent(ev);
      const [cmp, rank, aw] = await Promise.all([
        getQuotationComparison(session.token, id).catch(() => null),
        getEvaluationResults(session.token, id).catch(() => []),
        getSourcingAward(session.token, id),
      ]);
      setComparison(cmp);
      setResults(rank);
      setAward(aw);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load failed');
      setEvent(null);
    } finally {
      setLoading(false);
    }
  }, [session?.token, id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <p className="ui-muted">Loading…</p>;
  if (!event) {
    return (
      <>
        <p className="ui-alert ui-alert--danger">{error ?? 'Not found'}</p>
        <Link to="/buyer/sourcing">← Events</Link>
      </>
    );
  }

  return (
    <>
      <PageHeader
        kicker="Procurement / Sourcing"
        title={event.documentNumber}
        description={event.title}
        actions={
          <Link to="/buyer/sourcing" className="ui-btn ui-btn--ghost">
            All events
          </Link>
        }
      />
      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}
      <TabStrip
        tabs={TABS.map((t) => ({ id: t.id, label: t.label }))}
        activeId={tab}
        onChange={(next) => setSearchParams({ tab: next })}
      />
      {tab === 'overview' ? (
        <section className="ui-data-panel">
          <dl className="ui-dl">
            <div>
              <dt>Type</dt>
              <dd>{event.eventType.toUpperCase()}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>
                <Badge status={event.status} />
              </dd>
            </div>
            <div>
              <dt>Response deadline</dt>
              <dd>{new Date(event.responseDeadline).toLocaleString()}</dd>
            </div>
            <div>
              <dt>Total</dt>
              <dd>{event.totalAmount}</dd>
            </div>
          </dl>
          <div className="ui-table-wrap">
            <table className="ui-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Description</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {event.lines.map((line) => (
                  <tr key={line.id}>
                    <td>{line.lineNumber}</td>
                    <td>{line.description}</td>
                    <td>{line.amount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
      {tab === 'quotes' ? (
        <section className="ui-data-panel">
          {!comparison?.quotationsOpenedAt ? (
            <p className="ui-muted">
              Quotations not opened yet — comparison available after opening.
            </p>
          ) : (
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Quote</th>
                    <th>Total</th>
                    <th>Price rank</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.quotations.map((q) => (
                    <tr key={q.id}>
                      <td>{q.documentNumber}</td>
                      <td>{q.totalAmount}</td>
                      <td>{q.priceRank ?? '—'}</td>
                      <td>
                        <Badge status={q.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}
      {tab === 'evaluation' ? (
        <section className="ui-data-panel">
          {results.length === 0 ? (
            <p className="ui-muted">No scored quotations yet.</p>
          ) : (
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Quote</th>
                    <th>Weighted score</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r, i) => (
                    <tr key={r.quotationId}>
                      <td>{i + 1}</td>
                      <td>{r.documentNumber}</td>
                      <td>{r.weightedTotal}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}
      {tab === 'award' ? (
        <section className="ui-data-panel">
          {!award?.status ? (
            <p className="ui-muted">No award recorded for this event.</p>
          ) : (
            <>
              <p>
                <Badge status={award.status} />{' '}
                {award.totalAwardedAmount
                  ? `Total awarded: ${award.totalAwardedAmount}`
                  : null}
              </p>
              <div className="ui-table-wrap">
                <table className="ui-table">
                  <thead>
                    <tr>
                      <th>Event line</th>
                      <th>Quote</th>
                      <th>Awarded</th>
                    </tr>
                  </thead>
                  <tbody>
                    {award.allocations.map((row, i) => (
                      <tr key={`${row.sourcingEventLineId}-${i}`}>
                        <td>{row.sourcingEventLineId.slice(0, 8)}…</td>
                        <td>{row.supplierQuotationId.slice(0, 8)}…</td>
                        <td>{row.awardedAmount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      ) : null}
    </>
  );
}