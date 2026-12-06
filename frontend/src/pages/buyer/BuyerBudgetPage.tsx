import {
  useFiscalApi,
} from '../../api/fiscal';
import {
  useBudgetReportsApi,
  type BudgetReportLedgerEntry,
  type BudgetReportRow,
} from '../../api/budget-reports';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Card, DatePicker, Select, Table } from 'antd';
import type { TableColumnsType } from 'antd';
import dayjs from 'dayjs';


import { useAuth } from '../../context/AuthContext';
import { FilterBar } from '../../components/layout/FilterBar';
import { TabStrip } from '../../components/ui/TabStrip';
import { PageHeader } from '../../components/ui/PageHeader';
import { downloadTextFile, rowsToCsv } from '../../utils/csv';
import { useI18n } from '../../i18n/LocaleProvider';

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
  const { getBudgetReportSummary, getBudgetReportLedger } = useBudgetReportsApi();
  const { listFiscalYears } = useFiscalApi();

  const { session } = useAuth();
  const { t } = useI18n();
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
    void listFiscalYears()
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
    void getBudgetReportSummary({
      fiscalPeriodId: periodId || undefined,
    })
      .then(setSummary)
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Summary failed'),
      );
  }, [session?.token, periodId]);

  const loadSummary = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    try {
      setSummary(
        await getBudgetReportSummary({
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
        await getBudgetReportLedger({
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

  const summaryColumns: TableColumnsType<BudgetReportRow> = useMemo(
    () => [
      {
        title: 'Account',
        key: 'account',
        render: (_, row) => (
          <>
            <strong>{row.code}</strong> — {row.name}
          </>
        ),
      },
      {
        title: 'Allocated',
        key: 'allocated',
        align: 'right',
        render: (_, row) => formatMoney(row.availability.allocatedAmount),
      },
      {
        title: 'Reserved',
        key: 'reserved',
        align: 'right',
        render: (_, row) => formatMoney(row.availability.reservedAmount),
      },
      {
        title: 'Committed',
        key: 'committed',
        align: 'right',
        render: (_, row) => formatMoney(row.availability.committedAmount),
      },
      {
        title: 'Actual (consumed)',
        key: 'actual',
        align: 'right',
        render: (_, row) => formatMoney(row.actualAmount),
      },
      {
        title: 'Available',
        key: 'available',
        align: 'right',
        render: (_, row) => formatMoney(row.availability.availableAmount),
      },
    ],
    [],
  );

  const ledgerColumns: TableColumnsType<BudgetReportLedgerEntry> = useMemo(
    () => [
      {
        title: 'When',
        dataIndex: 'createdAt',
        key: 'when',
        render: (iso: string) => new Date(iso).toLocaleString(),
      },
      { title: 'Type', dataIndex: 'eventType', key: 'type' },
      {
        title: 'Source',
        key: 'source',
        render: (_, row) => (
          <>
            {row.sourceType} / {row.sourceId.slice(0, 8)}…
          </>
        ),
      },
      { title: 'Allocated Δ', dataIndex: 'allocatedDelta', key: 'allocated' },
      { title: 'Consumed Δ', dataIndex: 'consumedDelta', key: 'consumed' },
    ],
    [],
  );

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
    <div className="ws-list">
      <PageHeader
        kicker={t('kicker.finance')}
        title={t('budget.title')}
        description={t('budget.desc')}
      />
      <TabStrip
        tabs={[...TABS]}
        activeId={tab}
        onChange={(id) => setTab(id as (typeof TABS)[number]['id'])}
      />

      <FilterBar>
        <Select
          value={periodId || undefined}
          placeholder="All periods"
          allowClear
          options={[
            { value: '', label: 'All periods' },
            ...periods.map((p) => ({ value: p.id, label: p.label })),
          ]}
          onChange={(v) => setPeriodId(v ?? '')}
          style={{ minWidth: 220 }}
          aria-label="Fiscal period"
        />
        {tab === 'summary' ? (
          <Button onClick={() => exportSummaryCsv()}>Export CSV</Button>
        ) : (
          <>
            <Select
              value={accountFilter || undefined}
              placeholder="All accounts"
              allowClear
              options={[
                { value: '', label: 'All accounts' },
                ...summary.map((r) => ({
                  value: r.budgetAccountId,
                  label: r.code,
                })),
              ]}
              onChange={(v) => setAccountFilter(v ?? '')}
              style={{ minWidth: 160 }}
            />
            <DatePicker
              placeholder="Created from"
              value={createdFrom ? dayjs(createdFrom) : null}
              onChange={(d) =>
                setCreatedFrom(d ? d.format('YYYY-MM-DD') : '')
              }
            />
            <DatePicker
              placeholder="Created to"
              value={createdTo ? dayjs(createdTo) : null}
              onChange={(d) => setCreatedTo(d ? d.format('YYYY-MM-DD') : '')}
            />
          </>
        )}
      </FilterBar>

      {error ? (
        <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
      ) : null}

      <Card
        variant="borderless"
        title={tab === 'summary' ? 'Budget accounts' : 'Ledger'}
      >
        {tab === 'summary' ? (
          <Table
            rowKey="budgetAccountId"
            size="middle"
            loading={loading}
            columns={summaryColumns}
            dataSource={summary}
            pagination={false}
            scroll={{ x: 'max-content' }}
          />
        ) : (
          <Table
            rowKey="id"
            size="middle"
            loading={loading}
            columns={ledgerColumns}
            dataSource={ledger}
            pagination={false}
            scroll={{ x: 'max-content' }}
          />
        )}
      </Card>
    </div>
  );
}