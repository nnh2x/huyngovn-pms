import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Button, Card, DatePicker, Select, Typography } from "antd";
import type { TableColumnsType } from "antd";
import type { Dayjs } from "dayjs";
import {
  useBudgetReportsApi,
  type BudgetReportLedgerEntry,
  type BudgetReportRow,
} from "../../api/budget-reports";
import { useFiscalApi } from "../../api/fiscal";
import {
  CollapsibleSearchPanel,
  FilterField,
  SearchFilterForm,
} from "../../components/ui/CollapsibleSearchPanel";
import { TableToolbar } from "../../components/ui/TableToolbar";
import { EnterpriseTable } from "../../components/ui/EnterpriseTable";
import { ErrorState } from "../../components/ui/ErrorState";
import { PageHeader } from "../../components/ui/PageHeader";
import { TabStrip } from "../../components/ui/TabStrip";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n/LocaleProvider";
import { downloadTextFile, rowsToCsv } from "../../utils/csv";
import { formatDate, formatMoney } from "../../utils/format";
import { BudgetTab } from "../../types/enums";
import type { MessageKey } from "../../i18n/messages";

const TABS: { id: BudgetTab; labelKey: MessageKey }[] = [
  { id: BudgetTab.Summary, labelKey: "budget.tab.summary" },
  { id: BudgetTab.Ledger, labelKey: "budget.tab.ledger" },
];

export function BuyerBudgetPage() {
  const { getBudgetReportSummary, getBudgetReportLedger } =
    useBudgetReportsApi();
  const { listFiscalYears } = useFiscalApi();

  const { session } = useAuth();
  const { t, locale } = useI18n();
  const [tab, setTab] = useState<BudgetTab>(BudgetTab.Summary);
  const [periodId, setPeriodId] = useState("");
  const [periods, setPeriods] = useState<{ id: string; label: string }[]>([]);
  const [accountFilter, setAccountFilter] = useState("");
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");
  // Draft filter values — applied only via Tìm kiếm / Đặt lại.
  const [draftPeriodId, setDraftPeriodId] = useState("");
  const [draftAccountFilter, setDraftAccountFilter] = useState("");
  const [draftRange, setDraftRange] = useState<[Dayjs, Dayjs] | null>(null);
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
            label: `${y.code} · ${p.granularity === "quarter" ? `Q${p.periodIndex}` : `P${p.periodIndex}`} (${p.status})`,
          })),
        );
        setPeriods(opts);
        const open = opts.find((o) => o.label.includes("open"));
        if (open) {
          setPeriodId(open.id);
          setDraftPeriodId(open.id);
        } else if (opts[0]) {
          setPeriodId(opts[0].id);
          setDraftPeriodId(opts[0].id);
        }
      })
      .catch((e) => setError(String(e)));
  }, [session?.token, listFiscalYears]);

  const loadSummary = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      setSummary(
        await getBudgetReportSummary({
          fiscalPeriodId: periodId || undefined,
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Summary failed");
    } finally {
      setLoading(false);
    }
  }, [session?.token, periodId, getBudgetReportSummary]);

  const loadLedger = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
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
      setError(err instanceof Error ? err.message : "Ledger failed");
    } finally {
      setLoading(false);
    }
  }, [
    session?.token,
    periodId,
    accountFilter,
    createdFrom,
    createdTo,
    getBudgetReportLedger,
  ]);

  useEffect(() => {
    if (tab === BudgetTab.Summary) void loadSummary();
    else void loadLedger();
  }, [tab, loadSummary, loadLedger]);

  function applySearch() {
    setPeriodId(draftPeriodId);
    setAccountFilter(draftAccountFilter);
    setCreatedFrom(draftRange?.[0]?.format("YYYY-MM-DD") ?? "");
    setCreatedTo(draftRange?.[1]?.format("YYYY-MM-DD") ?? "");
  }

  function resetSearch() {
    setDraftPeriodId("");
    setPeriodId("");
    setDraftAccountFilter("");
    setAccountFilter("");
    setDraftRange(null);
    setCreatedFrom("");
    setCreatedTo("");
  }

  const summaryColumns: TableColumnsType<BudgetReportRow> = useMemo(
    () => [
      {
        title: "Account",
        key: "account",
        render: (_, row) => (
          <>
            <strong>{row.code}</strong> — {row.name}
          </>
        ),
      },
      {
        title: "Allocated",
        key: "allocated",
        align: "right",
        render: (_, row) =>
          formatMoney(row.availability.allocatedAmount, "VND", locale),
      },
      {
        title: "Reserved",
        key: "reserved",
        align: "right",
        render: (_, row) =>
          formatMoney(row.availability.reservedAmount, "VND", locale),
      },
      {
        title: "Committed",
        key: "committed",
        align: "right",
        render: (_, row) =>
          formatMoney(row.availability.committedAmount, "VND", locale),
      },
      {
        title: "Actual (consumed)",
        key: "actual",
        align: "right",
        render: (_, row) => formatMoney(row.actualAmount, "VND", locale),
      },
      {
        title: "Available",
        key: "available",
        align: "right",
        render: (_, row) =>
          formatMoney(row.availability.availableAmount, "VND", locale),
      },
    ],
    [locale],
  );

  const ledgerColumns: TableColumnsType<BudgetReportLedgerEntry> = useMemo(
    () => [
      {
        title: t("reports.audit.col.time"),
        dataIndex: "createdAt",
        key: "when",
        render: (iso: string) => formatDate(iso, locale, true),
      },
      { title: "Type", dataIndex: "eventType", key: "type" },
      {
        title: "Source",
        key: "source",
        render: (_, row) => {
          const href =
            row.sourceType === "purchase_requisition"
              ? `/buyer/purchase-requisitions/${row.sourceId}`
              : row.sourceType === "purchase_order"
                ? `/buyer/purchase-orders/${row.sourceId}`
                : null;
          const label =
            row.sourceType === "purchase_requisition"
              ? t("docType.purchase_requisition")
              : row.sourceType === "purchase_order"
                ? t("docType.purchase_order")
                : row.sourceType;
          return href ? (
            <Link to={href}>
              {label} · #{row.sourceId.slice(0, 8)}
            </Link>
          ) : (
            <Typography.Text copyable={{ text: row.sourceId }}>
              {label} · #{row.sourceId.slice(0, 8)}
            </Typography.Text>
          );
        },
      },
      {
        title: "Allocated Δ",
        dataIndex: "allocatedDelta",
        key: "allocated",
        align: "right",
        render: (v: string) => formatMoney(v, "VND", locale),
      },
      {
        title: "Consumed Δ",
        dataIndex: "consumedDelta",
        key: "consumed",
        align: "right",
        render: (v: string) => formatMoney(v, "VND", locale),
      },
    ],
    [locale, t],
  );

  function exportSummaryCsv(): void {
    const csv = rowsToCsv(
      [
        "code",
        "name",
        "allocated",
        "reserved",
        "committed",
        "actual",
        "available",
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
    downloadTextFile("budget-summary.csv", csv);
  }

  return (
    <div className="ws-list ws-list--fill">
      <PageHeader
        kicker={t("kicker.finance")}
        title={t("budget.title")}
        description={t("budget.desc")}
        actions={
          tab === BudgetTab.Summary ? (
            <Button onClick={() => exportSummaryCsv()}>
              {t("common.export")}
            </Button>
          ) : undefined
        }
      />
      <TabStrip
        tabs={TABS.map((item) => ({ id: item.id, label: t(item.labelKey) }))}
        activeId={tab}
        onChange={(id) => setTab(id as BudgetTab)}
      />

      <CollapsibleSearchPanel
        onSearch={applySearch}
        onReset={resetSearch}
        loading={loading}
      >
        <SearchFilterForm>
          <FilterField label={t("pr.field.fiscalPeriod")}>
            <Select
              value={draftPeriodId || undefined}
              placeholder={t("budget.allPeriods")}
              allowClear
              options={[
                { value: "", label: t("budget.allPeriods") },
                ...periods.map((p) => ({ value: p.id, label: p.label })),
              ]}
              onChange={(v) => setDraftPeriodId(v ?? "")}
              aria-label={t("pr.field.fiscalPeriod")}
            />
          </FilterField>
          {tab !== BudgetTab.Summary ? (
            <>
              <FilterField label={t("fiscal.accounts")}>
                <Select
                  value={draftAccountFilter || undefined}
                  placeholder={t("budget.allAccounts")}
                  allowClear
                  options={[
                    { value: "", label: t("budget.allAccounts") },
                    ...summary.map((r) => ({
                      value: r.budgetAccountId,
                      label: r.code,
                    })),
                  ]}
                  onChange={(v) => setDraftAccountFilter(v ?? "")}
                />
              </FilterField>
              <FilterField
                label={`${t("pr.filter.from")} – ${t("pr.filter.to")}`}
                wide
              >
                <DatePicker.RangePicker
                  value={draftRange}
                  onChange={(values) =>
                    setDraftRange(
                      values && values[0] && values[1]
                        ? [values[0], values[1]]
                        : null,
                    )
                  }
                  placeholder={[t("pr.filter.from"), t("pr.filter.to")]}
                />
              </FilterField>
            </>
          ) : null}
        </SearchFilterForm>
      </CollapsibleSearchPanel>

      {error ? (
        <ErrorState
          message={error}
          onRetry={() =>
            tab === BudgetTab.Summary ? void loadSummary() : void loadLedger()
          }
          style={{ marginBottom: 16 }}
        />
      ) : null}

      <Card
        variant="borderless"
        title={
          tab === BudgetTab.Summary
            ? t("budget.tab.summary")
            : t("budget.tab.ledger")
        }
      >
        <TableToolbar
          onRefresh={() =>
            void (tab === BudgetTab.Summary ? loadSummary() : loadLedger())
          }
          refreshLoading={loading}
        />
        {tab === BudgetTab.Summary ? (
          <EnterpriseTable<BudgetReportRow>
            rowKey="budgetAccountId"
            loading={loading}
            columns={summaryColumns}
            dataSource={summary}
            pagination={false}
          />
        ) : (
          <EnterpriseTable<BudgetReportLedgerEntry>
            rowKey="id"
            loading={loading}
            columns={ledgerColumns}
            dataSource={ledger}
            pagination={false}
          />
        )}
      </Card>
    </div>
  );
}
