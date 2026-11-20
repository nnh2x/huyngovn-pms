import { useCallback, useEffect, useState } from 'react';
import { listFiscalYears } from '../../api/fiscal';
import {
  getBudgetReportLedger,
  getBudgetReportSummary,
  type BudgetReportLedgerEntry,
  type BudgetReportRow,
} from '../../api/budget-reports';
import { useAuth } from '../../context/AuthContext';
import { TabStrip } from '../../components/ui/TabStrip';
import { PageHeader } from '../../components/ui/PageHeader';
import { downloadTextFile, rowsToCsv } from '../../utils/csv';
import '../../components/ui/ui.css';

const TABS = [
  { id: 'summary', label: 'Summary' },
  { id: 'ledger', label: 'Ledger drilldown' },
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

export function BuyerBudgetPage() {
  const { session } = useAuth();
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('summary');
  const [periodId, setPeriodId] = useState('');
  const [periods, setPeriods] = useState<{ id: string; label: string }[]>([]);
  const [accountFilter, setAccountFilter] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [summary, setSummary] = useState<BudgetReportRow[]>([]);
  const [ledger, setLedger] = useState<BudgetReportLedgerEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!session?.token) return;
    void listFiscalYears(session.token)
      .then((years) => {
        const opts = years.flatMap((y) =>
          y.periods.map((p) => ({
            id: p.id,
            label: `${y.code} · P${p.periodNumber} (${p.status})`,
          })),
        );
        setPeriods(opts);
        const open = opts.find((o) => o.label.includes('open'));
        if (open) setPeriodId(open.id);
        else if (opts[0]) setPeriodId(opts[0].id);
      })
      .catch((e) => setError(String(e)));
  }, [session?.token]);

  useEffect(() => {
    if (!session?.token) return;
    void getBudgetReportSummary(session.token, {
      fiscalPeriodId: periodId || undefined,
    })
      .then(setSummary)
      .catch((err) => setError(err instanceof Error ? err.message : 'Summary failed'));
  }, [session?.token, periodId]);

  const loadSummary = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    try {
      setSummary(
        await getBudgetReportSummary(session.token, {
          fiscalPeriodId: periodId || undefined,
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Summary failed');
    } finally {
      setLoading(false);
    }
  }, [session?.token, periodId]);

  const loadLedger = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    try {
      setLedger(
        await getBudgetReportLedger(session.token, {
          budgetAccountId: accountFilter || undefined,
          fiscalPeriodId: periodId || undefined,
          createdFrom: createdFrom || undefined,
          createdTo: createdTo || undefined,
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ledger failed');
    } finally {
      setLoading(false);
    }
  }, [session?.token, periodId, accountFilter, createdFrom, createdTo]);

  useEffect(() => {
    if (tab === 'summary') void loadSummary();
    else void loadLedger();
  }, [tab, loadSummary, loadLedger]);

  function exportSummaryCsv(): void {
    const csv = rowsToCsv(
      [
        'code',
        'name',
        'allocated',
        'reserved',
        'committed',
        'actual',
        'available',
      ],
      summary.map((r) => [
        r.code,
        r.name,
        r.availability.allocatedAmount,
        r.availability.reservedAmount,
        r.availability.committedAmount,
        r.actualAmount,
        r.availability.availableAmount,
      ]),
    );
    downloadTextFile('budget-summary.csv', csv);
  }

  return (
    <>
      <PageHeader
        kicker="Procurement / Finance"
        title="Budget reports"
        description="Budget vs actual, availability, and immutable ledger drilldown"
      />
      <TabStrip
        tabs={[...TABS]}
        activeId={tab}
        onChange={(id) => setTab(id as (typeof TABS)[number]['id'])}
      />
      <div className="ui-data-panel__controls" style={{ marginBottom: '1rem', flexWrap: 'wrap' }}>
        <select
          className="ui-filter-select"
          value={periodId}
          onChange={(e) => setPeriodId(e.target.value)}
          aria-label="Fiscal period"
        >
          <option value="">All periods</option>
          {periods.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
        {tab === 'summary' ? (
          <button type="button" className="ui-btn ui-btn--ghost" onClick={() => exportSummaryCsv()}>
            Export CSV
          </button>
        ) : (
          <>
            <select
              className="ui-filter-select"
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
            >
              <option value="">All accounts</option>
              {summary.map((r) => (
                <option key={r.budgetAccountId} value={r.budgetAccountId}>
                  {r.code}
                </option>
              ))}
            </select>
            <input type="date" value={createdFrom} onChange={(e) => setCreatedFrom(e.target.value)} />
            <input type="date" value={createdTo} onChange={(e) => setCreatedTo(e.target.value)} />
          </>
        )}
      </div>
      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}
      {loading ? <p className="ui-muted">Loading…</p> : null}
      {tab === 'summary' ? (
        <section className="ui-data-panel">
          <div className="ui-table-wrap">
            <table className="ui-table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Allocated</th>
                  <th>Reserved</th>
                  <th>Committed</th>
                  <th>Actual (consumed)</th>
                  <th>Available</th>
                </tr>
              </thead>
              <tbody>
                {summary.map((row) => (
                  <tr key={row.budgetAccountId}>
                    <td>
                      <strong>{row.code}</strong> — {row.name}
                    </td>
                    <td>{formatMoney(row.availability.allocatedAmount)}</td>
                    <td>{formatMoney(row.availability.reservedAmount)}</td>
                    <td>{formatMoney(row.availability.committedAmount)}</td>
                    <td>{formatMoney(row.actualAmount)}</td>
                    <td>{formatMoney(row.availability.availableAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="ui-data-panel">
          <div className="ui-table-wrap">
            <table className="ui-table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Type</th>
                  <th>Source</th>
                  <th>Allocated Δ</th>
                  <th>Consumed Δ</th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((row) => (
                  <tr key={row.id}>
                    <td>{new Date(row.createdAt).toLocaleString()}</td>
                    <td>{row.eventType}</td>
                    <td>
                      {row.sourceType} / {row.sourceId.slice(0, 8)}…
                    </td>
                    <td>{row.allocatedDelta}</td>
                    <td>{row.consumedDelta}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}