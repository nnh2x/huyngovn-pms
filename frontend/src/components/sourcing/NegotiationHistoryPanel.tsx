import {
  startTransition,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { markInteractionEnd, markInteractionStart } from "../../utils/perf";
import {
  Button,
  Card,
  Checkbox,
  Collapse,
  DatePicker,
  Descriptions,
  Drawer,
  Empty,
  Flex,
  Input,
  Pagination,
  Popover,
  Radio,
  Segmented,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  CheckCircleOutlined,
  DollarOutlined,
  DownloadOutlined,
  FallOutlined,
  MessageOutlined,
  OrderedListOutlined,
  ReloadOutlined,
  SettingOutlined,
  ShoppingOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import type { Dayjs } from "dayjs";
import { useI18n } from "../../i18n/LocaleProvider";
import type { MessageKey } from "../../i18n/messages";
import {
  CollapsibleSearchPanel,
  FilterField,
  SearchFilterForm,
} from "../ui/CollapsibleSearchPanel";
import { EnterpriseTable } from "../ui/EnterpriseTable";
import { StatusTag, TrendIndicator } from "../layout/StatusTag";
import type {
  QuotationNegotiationHistoryEntry,
  SupplierQuotationDetail,
} from "../../types/sourcing";
import { formatDate, formatMoney } from "../../utils/format";
import { downloadTextFile, rowsToCsv } from "../../utils/csv";

type ResponseStatus = "pending" | "accepted_target" | "counter" | "final";
type ViewMode = "round" | "item" | "supplier";

type HistRow = {
  key: string;
  quote: SupplierQuotationDetail;
  h: QuotationNegotiationHistoryEntry;
  round: number;
  status: ResponseStatus;
  before: number | null;
  target: number | null;
  responsePrice: number | null;
  qty: number | null;
  itemCode: string | null;
  itemName: string | null;
  original: number | null;
  currency: string;
  createdMs: number;
  responseMs: number | null;
};

type FilterState = {
  q: string;
  supplierId?: string;
  round?: number;
  status: ResponseStatus | "all";
  locationId?: string;
  range: [Dayjs, Dayjs] | null;
};

const EMPTY_FILTERS: FilterState = { q: "", status: "all", range: null };

type Props = {
  eventId: string;
  quotationsOpenedAt: string | null;
  quotations: SupplierQuotationDetail[];
  getSupplierLabel: (supplierTenantId?: string | null) => string;
  resolveUserLabel?: (userId: string) => string;
  onReload?: () => void;
};

function toNum(value: string | number | null | undefined): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * Enterprise negotiation-history workspace: summary KPIs derived
 * from the recorded rounds, collapsible filters, three
 * grouping modes over one shared row model, grouped price/response
 * columns with per-location delivery fees on expand, a read-only
 * detail drawer, and CSV export. All views derive from the same
 * already-loaded quotation data — switching modes never refetches.
 */
export function NegotiationHistoryPanel({
  eventId,
  quotationsOpenedAt,
  quotations,
  getSupplierLabel,
  resolveUserLabel,
  onReload,
}: Props) {
  const { t, locale } = useI18n();
  const [viewMode, setViewMode] = useState<ViewMode>("round");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [density, setDensity] = useState<"small" | "middle">("small");
  const [visibleCols, setVisibleCols] = useState({
    responseTime: false,
    cumulative: false,
    remark: false,
  });
  const [draft, setDraft] = useState<FilterState>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<FilterState>(EMPTY_FILTERS);
  const [selected, setSelected] = useState<HistRow | null>(null);
  const [activeSections, setActiveSections] = useState<string[]>([]);

  const allRows = useMemo<HistRow[]>(() => {
    const out: HistRow[] = [];
    for (const q of quotations) {
      const byLine = new Map<string, QuotationNegotiationHistoryEntry[]>();
      for (const h of q.negotiationHistory ?? []) {
        const list = byLine.get(h.sourcingEventLineId) ?? [];
        list.push(h);
        byLine.set(h.sourcingEventLineId, list);
      }
      for (const [lineId, list] of byLine) {
        const sorted = [...list].sort(
          (a, b) =>
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
        );
        const line = (q.lines ?? []).find(
          (l) => l.sourcingEventLineId === lineId,
        );
        const fallbackBefore = toNum(line?.unitPrice);
        const original = sorted.length
          ? (toNum(sorted[0].currentUnitPrice) ?? fallbackBefore)
          : null;
        sorted.forEach((h, idx) => {
          const before = toNum(h.currentUnitPrice) ?? fallbackBefore;
          const target = toNum(h.targetUnitPrice);
          const resp = h.supplierResponse;
          let status: ResponseStatus = !resp
            ? "pending"
            : resp.acceptedTarget
              ? "accepted_target"
              : "counter";
          if (
            idx === sorted.length - 1 &&
            q.buyerDecision === "accepted" &&
            status !== "pending"
          ) {
            status = "final";
          }
          const responsePrice = !resp
            ? null
            : resp.acceptedTarget
              ? target
              : (toNum(resp.counterUnitPrice) ?? before);
          out.push({
            key: h.id,
            quote: q,
            h,
            round: h.roundNumber ?? idx + 1,
            status,
            before,
            target,
            responsePrice,
            qty: toNum(line?.quantity),
            itemCode: line?.itemCode ?? null,
            itemName: line?.itemName ?? line?.description ?? null,
            original,
            currency: q.currency,
            createdMs: new Date(h.createdAt).getTime(),
            responseMs: resp ? new Date(resp.createdAt).getTime() : null,
          });
        });
      }
    }
    return out.sort((a, b) => a.createdMs - b.createdMs);
  }, [quotations]);

  const summary = useMemo(() => {
    const rounds = allRows.reduce((max, r) => Math.max(max, r.round), 0);
    const suppliers = new Set(allRows.map((r) => r.quote.supplierTenantId))
      .size;
    const items = new Set(allRows.map((r) => r.h.sourcingEventLineId)).size;
    const responses = allRows.filter((r) => r.h.supplierResponse).length;
    const rate = allRows.length ? (responses / allRows.length) * 100 : 0;
    const currency = allRows[0]?.currency ?? "VND";
    const inCurrency = (r: HistRow) => r.currency === currency;
    const latestByKey = new Map<string, HistRow>();
    const latestRespondedByKey = new Map<string, HistRow>();
    for (const r of allRows) {
      const k = `${r.quote.id}:${r.h.sourcingEventLineId}`;
      latestByKey.set(k, r);
      if (r.h.supplierResponse) latestRespondedByKey.set(k, r);
    }
    const targetSaving = [...latestByKey.values()]
      .filter(inCurrency)
      .reduce((acc, r) => {
        if (r.before == null || r.target == null) return acc;
        return acc + Math.max(0, r.before - r.target) * (r.qty ?? 1);
      }, 0);
    const responseSaving = [...latestRespondedByKey.values()]
      .filter(inCurrency)
      .reduce((acc, r) => {
        if (r.before == null || r.responsePrice == null) return acc;
        return acc + (r.before - r.responsePrice) * (r.qty ?? 1);
      }, 0);
    let finalSaving: number | null = null;
    for (const q of quotations) {
      if (q.buyerDecision !== "accepted") continue;
      for (const line of q.lines ?? []) {
        const lineRows = allRows.filter(
          (r) =>
            r.quote.id === q.id &&
            r.h.sourcingEventLineId === line.sourcingEventLineId,
        );
        const original = lineRows[0]?.original;
        const finalPrice = toNum(line.unitPrice);
        if (original == null || finalPrice == null) continue;
        finalSaving =
          (finalSaving ?? 0) +
          (original - finalPrice) * (toNum(line.quantity) ?? 1);
      }
    }
    return {
      rounds,
      suppliers,
      items,
      responses,
      rate,
      currency,
      targetSaving,
      responseSaving,
      finalSaving,
    };
  }, [allRows, quotations]);

  const supplierOptions = useMemo(() => {
    const ids = [...new Set(allRows.map((r) => r.quote.supplierTenantId))];
    return ids.map((id) => ({
      value: id,
      label: getSupplierLabel(id),
    }));
  }, [allRows, getSupplierLabel]);

  const roundOptions = useMemo(
    () =>
      [...new Set(allRows.map((r) => r.round))]
        .sort((a, b) => b - a)
        .map((r) => ({ value: r, label: `${t("negHistory.col.round")} ${r}` })),
    [allRows, t],
  );

  const locationOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of allRows) {
      for (const f of r.h.deliveryFeeTargets ?? []) {
        if (!map.has(f.deliveryLocationId)) {
          map.set(
            f.deliveryLocationId,
            f.code
              ? `${f.code} — ${f.name ?? ""}`
              : (f.name ?? f.deliveryLocationId),
          );
        }
      }
      for (const f of r.h.supplierResponse?.deliveryFeeTargets ?? []) {
        if (!map.has(f.deliveryLocationId)) {
          map.set(
            f.deliveryLocationId,
            f.code
              ? `${f.code} — ${f.name ?? ""}`
              : (f.name ?? f.deliveryLocationId),
          );
        }
      }
    }
    return [...map.entries()].map(([value, label]) => ({ value, label }));
  }, [allRows]);

  const filteredRows = useMemo(() => {
    const q = applied.q.trim().toLowerCase();
    return allRows.filter((r) => {
      if (applied.supplierId && r.quote.supplierTenantId !== applied.supplierId)
        return false;
      if (applied.round != null && r.round !== applied.round) return false;
      if (applied.status !== "all" && r.status !== applied.status) return false;
      if (applied.locationId) {
        const inFees =
          (r.h.deliveryFeeTargets ?? []).some(
            (f) => f.deliveryLocationId === applied.locationId,
          ) ||
          (r.h.supplierResponse?.deliveryFeeTargets ?? []).some(
            (f) => f.deliveryLocationId === applied.locationId,
          );
        if (!inFees) return false;
      }
      if (applied.range) {
        const [start, end] = applied.range;
        if (
          r.createdMs < start.valueOf() ||
          r.createdMs > end.endOf("day").valueOf()
        )
          return false;
      }
      if (q) {
        const haystack = [
          r.itemCode ?? "",
          r.itemName ?? "",
          r.quote.documentNumber,
          getSupplierLabel(r.quote.supplierTenantId),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [allRows, applied, getSupplierLabel]);

  const activeFilterCount =
    (applied.q.trim() ? 1 : 0) +
    (applied.supplierId ? 1 : 0) +
    (applied.round != null ? 1 : 0) +
    (applied.status !== "all" ? 1 : 0) +
    (applied.locationId ? 1 : 0) +
    (applied.range ? 1 : 0);

  // ---- formatting helpers -------------------------------------------------
  const money = (v: number | null, cur?: string) =>
    v == null ? "—" : formatMoney(v, cur ?? summary.currency, locale);
  const signedMoney = (v: number | null, cur?: string) => {
    if (v == null) return "—";
    const sign = v > 0 ? "+" : v < 0 ? "−" : "";
    return `${sign}${formatMoney(Math.abs(v), cur ?? summary.currency, locale)}`;
  };
  const pctText = (value: number) =>
    `${new Intl.NumberFormat(locale === "vi" ? "vi-VN" : "en-US", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(Math.abs(value))}%`;
  const changeCell = (from: number | null, to: number | null, cur?: string) => {
    if (from == null || to == null || from === 0) return "—";
    const pct = ((to - from) / from) * 100;
    return (
      <TrendIndicator
        direction={pct < 0 ? "decrease" : pct > 0 ? "increase" : "unchanged"}
        impact={pct < 0 ? "favorable" : pct > 0 ? "unfavorable" : "neutral"}
        secondary={signedMoney(to - from, cur)}
      >
        {pctText(pct)}
      </TrendIndicator>
    );
  };
  // ---- columns ------------------------------------------------------------
  const feeRowsOf = (row: HistRow) => {
    const byLocation = new Map<
      string,
      {
        key: string;
        location: string;
        qty: string | null;
        before: string | null;
        target: string | null;
        response: string | null;
      }
    >();
    for (const f of row.h.deliveryFeeTargets ?? []) {
      byLocation.set(f.deliveryLocationId, {
        key: f.deliveryLocationId,
        location: f.code
          ? `${f.code} — ${f.name ?? ""}`
          : (f.name ?? f.deliveryLocationId),
        qty: f.quantity,
        before: f.currentFeeAmount,
        target: f.targetFeeAmount,
        response: null,
      });
    }
    for (const f of row.h.supplierResponse?.deliveryFeeTargets ?? []) {
      const existing = byLocation.get(f.deliveryLocationId);
      const responseFee = row.h.supplierResponse?.acceptedTarget
        ? f.targetFeeAmount
        : f.counterFeeAmount;
      if (existing) {
        existing.response = responseFee;
      } else {
        byLocation.set(f.deliveryLocationId, {
          key: f.deliveryLocationId,
          location: f.code
            ? `${f.code} — ${f.name ?? ""}`
            : (f.name ?? f.deliveryLocationId),
          qty: f.quantity,
          before: null,
          target: f.targetFeeAmount,
          response: responseFee,
        });
      }
    }
    return [...byLocation.values()];
  };

  const expandedRender = (row: HistRow) => {
    const fees = feeRowsOf(row);
    return (
      <Space direction="vertical" size={10} style={{ width: "100%" }}>
        {fees.length > 0 ? (
          <div>
            <Typography.Text strong>
              {t("negHistory.deliveryFees")}
            </Typography.Text>
            <Table
              size="small"
              pagination={false}
              rowKey="key"
              dataSource={fees}
              columns={[
                {
                  title: t("negHistory.col.location"),
                  dataIndex: "location",
                  key: "location",
                },
                {
                  title: t("negHistory.col.qty"),
                  dataIndex: "qty",
                  key: "qty",
                  align: "right",
                },
                {
                  title: t("negHistory.col.feeBefore"),
                  key: "before",
                  align: "right",
                  render: (_, f) =>
                    f.before ? money(Number(f.before), row.currency) : "—",
                },
                {
                  title: t("negHistory.col.feeTarget"),
                  key: "target",
                  align: "right",
                  render: (_, f) =>
                    f.target ? money(Number(f.target), row.currency) : "—",
                },
                {
                  title: t("negHistory.col.feeResponse"),
                  key: "response",
                  align: "right",
                  render: (_, f) =>
                    f.response ? money(Number(f.response), row.currency) : "—",
                },
              ]}
            />
          </div>
        ) : null}
        {row.h.note ? (
          <div>
            <Typography.Text strong>
              {t("negHistory.buyerRemark")}:{" "}
            </Typography.Text>
            {row.h.note}
          </div>
        ) : null}
        {row.h.supplierResponse?.note ? (
          <div>
            <Typography.Text strong>
              {t("negHistory.supplierRemark")}:{" "}
            </Typography.Text>
            {row.h.supplierResponse.note}
          </div>
        ) : null}
      </Space>
    );
  };

  const hasExpandable = (row: HistRow) =>
    feeRowsOf(row).length > 0 ||
    Boolean(row.h.note || row.h.supplierResponse?.note);

  const buildColumns = (
    variant: "round" | "item" | "supplier",
  ): ColumnsType<HistRow> => {
    const indexCol: ColumnsType<HistRow>[number] = {
      title: t("negHistory.col.index"),
      key: "index",
      width: 36,
      align: "center",
      fixed: "left",
      render: (_v, _row, index) => index + 1,
    };
    const itemCodeCol: ColumnsType<HistRow>[number] = {
      title: t("negHistory.col.itemCode"),
      key: "itemCode",
      width: 110,
      fixed: "left",
      render: (_, row) => (
        <Typography.Text strong>{row.itemCode ?? "—"}</Typography.Text>
      ),
    };
    const itemNameCol: ColumnsType<HistRow>[number] = {
      title: t("negHistory.col.itemName"),
      key: "itemName",
      width: 140,
      fixed: "left",
      ellipsis: true,
      render: (_, row) => row.itemName ?? "—",
    };
    const roundCol: ColumnsType<HistRow>[number] = {
      title: t("negHistory.col.round"),
      key: "round",
      width: 64,
      align: "center",
      render: (_, row) => row.round,
    };
    const supplierCol: ColumnsType<HistRow>[number] = {
      title: t("negHistory.col.supplier"),
      key: "supplier",
      width: 150,
      ellipsis: true,
      render: (_, row) => getSupplierLabel(row.quote.supplierTenantId),
    };
    const generalChildren: ColumnsType<HistRow> = [
      indexCol,
      itemCodeCol,
      itemNameCol,
      ...(variant === "round" ? [supplierCol] : []),
      ...(variant === "item" ? [roundCol, supplierCol] : []),
      ...(variant === "supplier" ? [roundCol] : []),
    ];
    const cols: ColumnsType<HistRow> = [
      {
        title: t("negHistory.groupGeneral"),
        key: "general",
        children: generalChildren,
      },
      {
        title: t("negHistory.col.beforePrice"),
        key: "before",
        width: 110,
        align: "right",
        render: (_, row) => money(row.before, row.currency),
      },
      {
        title: t("negHistory.groupTarget"),
        key: "target",
        children: [
          {
            title: t("negHistory.col.targetPrice"),
            key: "targetPrice",
            width: 116,
            align: "right",
            render: (_, row) => money(row.target, row.currency),
          },
          {
            title: t("negHistory.col.targetChange"),
            key: "targetChange",
            width: 110,
            align: "right",
            render: (_, row) =>
              changeCell(row.before, row.target, row.currency),
          },
        ],
      },
      {
        title: t("negHistory.groupResponse"),
        key: "response",
        children: [
          {
            title: t("negHistory.col.responsePrice"),
            key: "responsePrice",
            width: 120,
            align: "right",
            render: (_, row) => money(row.responsePrice, row.currency),
          },
          {
            title: t("negHistory.col.responseStatus"),
            key: "responseStatus",
            width: 124,
            render: (_, row) => (
              <StatusTag
                domain="negotiation"
                status={row.status}
                size="compact"
              />
            ),
          },
          ...(visibleCols.responseTime
            ? [
                {
                  title: t("negHistory.col.responseTime"),
                  key: "responseTime",
                  width: 142,
                  render: (_v: unknown, row: HistRow) =>
                    row.h.supplierResponse
                      ? formatDate(
                          row.h.supplierResponse.createdAt,
                          locale,
                          true,
                        )
                      : "—",
                } satisfies ColumnsType<HistRow>[number],
              ]
            : []),
        ],
      },
      {
        title: t("negHistory.groupAnalysis"),
        key: "analysis",
        children: [
          {
            title: t("negHistory.col.gap"),
            key: "gap",
            width: 116,
            align: "right",
            render: (_, row) => {
              if (row.responsePrice == null || row.target == null) return "—";
              const gap = row.responsePrice - row.target;
              const pct = row.target !== 0 ? (gap / row.target) * 100 : null;
              return (
                <span>
                  {signedMoney(gap, row.currency)}
                  {pct != null ? (
                    <span style={{ display: "block" }}>
                      <Typography.Text type="secondary">
                        {`${gap > 0 ? "+" : gap < 0 ? "−" : ""}${pctText(pct)}`}
                      </Typography.Text>
                    </span>
                  ) : null}
                </span>
              );
            },
          },
          {
            title: t("negHistory.col.responseSaving"),
            key: "responseSaving",
            width: 120,
            align: "right",
            render: (_, row) => {
              if (row.before == null || row.responsePrice == null) return "—";
              const saving = (row.before - row.responsePrice) * (row.qty ?? 1);
              return (
                <Typography.Text
                  type={
                    saving > 0 ? "success" : saving < 0 ? "danger" : undefined
                  }
                >
                  {signedMoney(saving, row.currency)}
                </Typography.Text>
              );
            },
          },
          ...(visibleCols.cumulative
            ? [
                {
                  title: t("negHistory.col.cumulativeSaving"),
                  key: "cumulativeSaving",
                  width: 124,
                  align: "right",
                  render: (_v: unknown, row: HistRow) => {
                    if (row.original == null || row.responsePrice == null)
                      return "—";
                    const saving =
                      (row.original - row.responsePrice) * (row.qty ?? 1);
                    return (
                      <Typography.Text
                        type={
                          saving > 0
                            ? "success"
                            : saving < 0
                              ? "danger"
                              : undefined
                        }
                      >
                        {signedMoney(saving, row.currency)}
                      </Typography.Text>
                    );
                  },
                } satisfies ColumnsType<HistRow>[number],
              ]
            : []),
        ],
      },
      ...(visibleCols.remark
        ? [
            {
              title: t("negHistory.col.remark"),
              key: "remark",
              width: 190,
              render: (_v: unknown, row: HistRow) => (
                <span>
                  {row.h.note ? (
                    <span style={{ display: "block" }}>{row.h.note}</span>
                  ) : null}
                  {row.h.supplierResponse?.note ? (
                    <span style={{ display: "block" }}>
                      <Typography.Text type="secondary">
                        {row.h.supplierResponse.note}
                      </Typography.Text>
                    </span>
                  ) : null}
                  {!row.h.note && !row.h.supplierResponse?.note ? "—" : null}
                </span>
              ),
            } satisfies ColumnsType<HistRow>[number],
          ]
        : []),
    ];
    return cols;
  };

  const renderTable = (rows: HistRow[], variant: ViewMode) => (
    <EnterpriseTable<HistRow>
      className="neg-history-table"
      rowKey="key"
      size={density}
      pagination={false}
      columns={buildColumns(variant)}
      dataSource={rows}
      tableLayout="fixed"
      scroll={{ x: "100%" }}
      expandable={{
        expandedRowRender: (row) => expandedRender(row),
        rowExpandable: (row) => hasExpandable(row),
      }}
      onRow={(row) => ({
        onClick: () => {
          markInteractionStart("negotiation-drawer-open");
          setSelected(row);
        },
        style: { cursor: "pointer" },
      })}
    />
  );

  // ---- sections -----------------------------------------------------------
  type Section = { key: string; title: ReactNode; body: ReactNode };
  const buildSections = (): Section[] => {
    if (viewMode === "round") {
      const byRound = new Map<number, HistRow[]>();
      for (const r of filteredRows) {
        const list = byRound.get(r.round) ?? [];
        list.push(r);
        byRound.set(r.round, list);
      }
      return [...byRound.entries()]
        .sort((a, b) => b[0] - a[0])
        .map(([round, rows]) => {
          const latestMs = Math.max(...rows.map((r) => r.createdMs));
          const itemCount = new Set(rows.map((r) => r.h.sourcingEventLineId))
            .size;
          const responseCount = rows.filter((r) => r.h.supplierResponse).length;
          const hasCounter = rows.some((r) => r.status === "counter");
          return {
            key: `round-${round}`,
            title: (
              <Space size={12} wrap>
                <Typography.Text strong>
                  {t("negHistory.col.round")} {round}
                </Typography.Text>
                <Typography.Text type="secondary">
                  {formatDate(new Date(latestMs).toISOString(), locale, true)}
                </Typography.Text>
                <Typography.Text type="secondary">
                  {`${itemCount} ${t("negHistory.itemsWord")}`}
                </Typography.Text>
                <Typography.Text type="secondary">
                  {`${responseCount} ${t("negHistory.responsesWord")}`}
                </Typography.Text>
                {hasCounter ? (
                  <Tag color="warning">{t("negHistory.hasCounter")}</Tag>
                ) : null}
              </Space>
            ),
            body: renderTable(
              [...rows].sort(
                (a, b) =>
                  getSupplierLabel(a.quote.supplierTenantId).localeCompare(
                    getSupplierLabel(b.quote.supplierTenantId),
                  ) ||
                  (a.itemCode ?? "").localeCompare(b.itemCode ?? "") ||
                  a.createdMs - b.createdMs,
              ),
              "round",
            ),
          };
        });
    }
    if (viewMode === "item") {
      const byItem = new Map<string, HistRow[]>();
      for (const r of filteredRows) {
        const list = byItem.get(r.h.sourcingEventLineId) ?? [];
        list.push(r);
        byItem.set(r.h.sourcingEventLineId, list);
      }
      return [...byItem.entries()]
        .sort(([a], [b]) => {
          const ra = byItem.get(a)?.[0];
          const rb = byItem.get(b)?.[0];
          return (ra?.itemCode ?? "").localeCompare(rb?.itemCode ?? "");
        })
        .map(([lineId, rows]) => {
          const first = rows[0];
          return {
            key: `item-${lineId}`,
            title: (
              <Space size={10} wrap>
                <Typography.Text strong>
                  {first.itemCode ?? "—"}
                </Typography.Text>
                <Typography.Text>{first.itemName ?? "—"}</Typography.Text>
                <Typography.Text type="secondary">
                  {`${rows.length} ${t("negHistory.responsesWord")}`}
                </Typography.Text>
              </Space>
            ),
            body: renderTable(
              [...rows].sort(
                (a, b) =>
                  b.round - a.round ||
                  (b.responseMs ?? 0) - (a.responseMs ?? 0),
              ),
              "item",
            ),
          };
        });
    }
    const bySupplier = new Map<string, HistRow[]>();
    for (const r of filteredRows) {
      const list = bySupplier.get(r.quote.id) ?? [];
      list.push(r);
      bySupplier.set(r.quote.id, list);
    }
    return [...bySupplier.values()]
      .sort((a, b) =>
        getSupplierLabel(a[0].quote.supplierTenantId).localeCompare(
          getSupplierLabel(b[0].quote.supplierTenantId),
        ),
      )
      .map((rows) => {
        const q = rows[0].quote;
        return {
          key: `supplier-${q.id}`,
          title: (
            <Space size={10} wrap>
              <TeamOutlined />
              <Typography.Text strong>
                {getSupplierLabel(q.supplierTenantId)}
              </Typography.Text>
              <Typography.Text type="secondary">
                {q.documentNumber}
              </Typography.Text>
              <Typography.Text type="secondary">
                {`${rows.length} ${t("negHistory.responsesWord")}`}
              </Typography.Text>
            </Space>
          ),
          body: renderTable(
            [...rows].sort(
              (a, b) => b.round - a.round || b.createdMs - a.createdMs,
            ),
            "supplier",
          ),
        };
      });
  };

  const sections = useMemo(
    () => buildSections(),
    // buildSections closes over render helpers defined in the body;
    // the deps below cover everything it actually reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      filteredRows,
      viewMode,
      density,
      visibleCols,
      t,
      locale,
      getSupplierLabel,
      summary.currency,
    ],
  );
  const pageCount = Math.max(1, Math.ceil(sections.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pagedSections = sections.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  useEffect(() => {
    setPage(1);
  }, [viewMode, applied]);

  useEffect(() => {
    if (pagedSections[0]) {
      setActiveSections([pagedSections[0].key]);
    }
    // Only re-open the first section when the page/mode changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, safePage]);

  // ---- export -------------------------------------------------------------
  const handleExport = () => {
    const headers = [
      t("negHistory.col.round"),
      t("negHistory.col.time"),
      t("negHistory.col.supplier"),
      t("negHistory.col.quote"),
      t("negHistory.col.itemCode"),
      t("negHistory.col.itemName"),
      t("negHistory.col.beforePrice"),
      t("negHistory.col.targetPrice"),
      t("negHistory.col.responsePrice"),
      t("negHistory.col.responseStatus"),
      t("negHistory.col.responseTime"),
      t("negHistory.col.gap"),
      t("negHistory.col.responseSaving"),
      t("negHistory.col.cumulativeSaving"),
    ];
    const rows = filteredRows.map((r) => [
      String(r.round),
      r.h.createdAt,
      getSupplierLabel(r.quote.supplierTenantId),
      r.quote.documentNumber,
      r.itemCode ?? "",
      r.itemName ?? "",
      r.before != null ? String(r.before) : "",
      r.target != null ? String(r.target) : "",
      r.responsePrice != null ? String(r.responsePrice) : "",
      String(r.status),
      r.h.supplierResponse?.createdAt ?? "",
      r.responsePrice != null && r.target != null
        ? String(r.responsePrice - r.target)
        : "",
      r.before != null && r.responsePrice != null
        ? String((r.before - r.responsePrice) * (r.qty ?? 1))
        : "",
      r.original != null && r.responsePrice != null
        ? String((r.original - r.responsePrice) * (r.qty ?? 1))
        : "",
    ]);
    downloadTextFile(
      `negotiation-history-${eventId.slice(0, 8)}.csv`,
      rowsToCsv(headers, rows),
    );
  };

  const applyFilters = () => {
    setApplied({ ...draft });
  };
  const resetFilters = () => {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
  };

  useEffect(() => {
    if (!selected) return;
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        markInteractionEnd("negotiation-drawer-open"),
      ),
    );
  }, [selected]);

  if (!quotationsOpenedAt) {
    return (
      <Card variant="borderless">
        <Typography.Text type="secondary">
          {t("sourcingDetail.quotesNotOpened")}
        </Typography.Text>
      </Card>
    );
  }

  const summaryCards = [
    {
      icon: <OrderedListOutlined />,
      label: t("negHistory.summaryRounds"),
      value: String(summary.rounds),
    },
    {
      icon: <TeamOutlined />,
      label: t("negHistory.summarySuppliers"),
      value: String(summary.suppliers),
    },
    {
      icon: <ShoppingOutlined />,
      label: t("negHistory.summaryItems"),
      value: String(summary.items),
    },
    {
      icon: <MessageOutlined />,
      label: t("negHistory.summaryResponses"),
      value: `${summary.responses} (${summary.rate.toFixed(0)}%)`,
    },
    {
      icon: <FallOutlined />,
      label: t("negHistory.summaryTargetSaving"),
      value: money(summary.targetSaving),
    },
    {
      icon: <DollarOutlined />,
      label: t("negHistory.summaryResponseSaving"),
      value: money(summary.responseSaving),
    },
    {
      icon: <CheckCircleOutlined />,
      label: t("negHistory.summaryFinalSaving"),
      value: summary.finalSaving == null ? "—" : money(summary.finalSaving),
    },
  ];

  const relatedRows = selected
    ? allRows
        .filter(
          (r) =>
            r.quote.id === selected.quote.id &&
            r.h.sourcingEventLineId === selected.h.sourcingEventLineId,
        )
        .sort((a, b) => a.round - b.round)
    : [];

  return (
    <Space direction="vertical" size={12} style={{ width: "100%" }}>
      <Flex justify="space-between" align="flex-start" gap={12} wrap>
        <div>
          <Typography.Title level={4} style={{ margin: 0 }}>
            {t("sourcingDetail.negotiationHistory")}
          </Typography.Title>
          <Typography.Text type="secondary">
            {t("negHistory.subtitle")}
          </Typography.Text>
        </div>
        <Button
          icon={<DownloadOutlined />}
          onClick={handleExport}
          disabled={filteredRows.length === 0}
        >
          {t("negHistory.export")}
        </Button>
      </Flex>

      <Flex gap={12} wrap>
        {summaryCards.map((card) => (
          <Card
            key={card.label}
            size="small"
            variant="borderless"
            style={{ flex: "1 1 150px", minWidth: 150 }}
          >
            <Flex align="center" gap={10}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  background: "var(--ant-color-primary-bg, #e6f4ff)",
                  color: "var(--ant-color-primary, #1677ff)",
                  fontSize: 18,
                }}
              >
                {card.icon}
              </span>
              <div>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {card.label}
                </Typography.Text>
                <div>
                  <Typography.Text strong style={{ fontSize: 18 }}>
                    {card.value}
                  </Typography.Text>
                </div>
              </div>
            </Flex>
          </Card>
        ))}
      </Flex>

      <CollapsibleSearchPanel
        onSearch={applyFilters}
        onReset={resetFilters}
        defaultOpen
      >
        <SearchFilterForm>
          <FilterField label={t("common.search")}>
            <Input
              allowClear
              prefix={<span aria-hidden="true">⌕</span>}
              placeholder={t("negHistory.searchPlaceholder")}
              value={draft.q}
              onChange={(e) => setDraft({ ...draft, q: e.target.value })}
            />
          </FilterField>
          <FilterField label={t("negHistory.filterSupplier")}>
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder={t("negHistory.filterSupplier")}
              options={supplierOptions}
              value={draft.supplierId}
              onChange={(v) => setDraft({ ...draft, supplierId: v })}
            />
          </FilterField>
          <FilterField label={t("negHistory.filterRound")}>
            <Select
              allowClear
              placeholder={t("negHistory.filterRound")}
              options={roundOptions}
              value={draft.round}
              onChange={(v) => setDraft({ ...draft, round: v })}
            />
          </FilterField>
          <FilterField label={t("negHistory.filterStatus")}>
            <Select
              placeholder={t("negHistory.filterStatus")}
              value={draft.status}
              onChange={(v) => setDraft({ ...draft, status: v })}
              options={[
                { value: "all", label: t("common.all") },
                {
                  value: "pending",
                  label: t("negHistory.status.pending"),
                },
                {
                  value: "accepted_target",
                  label: t("negHistory.status.acceptedTarget"),
                },
                { value: "counter", label: t("negHistory.status.counter") },
                { value: "final", label: t("negHistory.status.final") },
              ]}
            />
          </FilterField>
          <FilterField label={t("negHistory.filterLocation")}>
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder={t("negHistory.filterLocation")}
              options={locationOptions}
              value={draft.locationId}
              onChange={(v) => setDraft({ ...draft, locationId: v })}
            />
          </FilterField>
          <FilterField label={t("negHistory.col.time")}>
            <DatePicker.RangePicker
              value={draft.range}
              onChange={(v) =>
                setDraft({
                  ...draft,
                  range: v && v[0] && v[1] ? [v[0], v[1]] : null,
                })
              }
              style={{ width: "100%" }}
            />
          </FilterField>
        </SearchFilterForm>
      </CollapsibleSearchPanel>

      <Flex justify="space-between" align="center" gap={12} wrap>
        <Segmented
          value={viewMode}
          onChange={(v) => startTransition(() => setViewMode(v as ViewMode))}
          options={[
            { value: "round", label: t("negHistory.viewRound") },
            { value: "item", label: t("negHistory.viewItem") },
            { value: "supplier", label: t("negHistory.viewSupplier") },
          ]}
        />
        <Space wrap>
          {activeFilterCount > 0 ? (
            <Space size={4}>
              <Tag color="processing">
                {activeFilterCount} {t("negHistory.activeFilters")}
              </Tag>
              <Button type="link" size="small" onClick={resetFilters}>
                {t("negHistory.clearFilters")}
              </Button>
            </Space>
          ) : null}
          <Popover
            trigger="click"
            title={t("negHistory.density")}
            content={
              <Radio.Group
                value={density}
                onChange={(e) => setDensity(e.target.value)}
              >
                <Space direction="vertical">
                  <Radio value="small">{t("negHistory.compact")}</Radio>
                  <Radio value="middle">{t("negHistory.defaultDensity")}</Radio>
                </Space>
              </Radio.Group>
            }
          >
            <Button size="small">{t("negHistory.density")}</Button>
          </Popover>
          <Popover
            trigger="click"
            title={t("negHistory.columns")}
            content={
              <Space direction="vertical">
                {(
                  [
                    ["responseTime", t("negHistory.col.responseTime")],
                    ["cumulative", t("negHistory.col.cumulativeSaving")],
                    ["remark", t("negHistory.col.remark")],
                  ] as const
                ).map(([key, label]) => (
                  <Checkbox
                    key={key}
                    checked={visibleCols[key]}
                    onChange={(e) =>
                      setVisibleCols({
                        ...visibleCols,
                        [key]: e.target.checked,
                      })
                    }
                  >
                    {label}
                  </Checkbox>
                ))}
              </Space>
            }
          >
            <Button size="small" icon={<SettingOutlined />}>
              {t("negHistory.columns")}
            </Button>
          </Popover>
          {onReload ? (
            <Button size="small" icon={<ReloadOutlined />} onClick={onReload}>
              {t("negHistory.reload")}
            </Button>
          ) : null}
        </Space>
      </Flex>

      {allRows.length === 0 ? (
        <Empty
          description={t("sourcingDetail.negotiationHistoryEmpty")}
          image={Empty.PRESENTED_IMAGE_SIMPLE}
        />
      ) : filteredRows.length === 0 ? (
        <Empty
          description={t("negHistory.emptyFiltered")}
          image={Empty.PRESENTED_IMAGE_SIMPLE}
        >
          <Button onClick={resetFilters}>{t("negHistory.resetFilters")}</Button>
        </Empty>
      ) : (
        <>
          <Collapse
            bordered
            activeKey={activeSections}
            onChange={(keys) =>
              setActiveSections(
                Array.isArray(keys) ? keys.map(String) : [String(keys)],
              )
            }
            items={pagedSections.map((section) => ({
              key: section.key,
              label: section.title,
              children: section.body,
            }))}
          />
          <Flex justify="space-between" align="center" wrap gap={10}>
            <Typography.Text type="secondary">
              {sections.length === 0
                ? `0 / 0 ${t("negHistory.groupsWord")}`
                : `${(safePage - 1) * pageSize + 1} – ${Math.min(
                    safePage * pageSize,
                    sections.length,
                  )} / ${sections.length} ${t("negHistory.groupsWord")}`}
            </Typography.Text>
            <Space>
              <Pagination
                current={safePage}
                pageSize={pageSize}
                total={sections.length}
                showSizeChanger={false}
                onChange={(p) => setPage(p)}
                size="small"
              />
              <Select
                size="small"
                value={pageSize}
                onChange={(v) => {
                  setPageSize(v);
                  setPage(1);
                }}
                options={[5, 10, 20].map((v) => ({
                  value: v,
                  label: `${v} ${t("negHistory.perPage")}`,
                }))}
                style={{ width: 110 }}
              />
            </Space>
          </Flex>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {t("negHistory.clickHint")}
          </Typography.Text>
        </>
      )}

      <Drawer
        open={selected != null}
        onClose={() => setSelected(null)}
        width={560}
        title={t("negHistory.drawerTitle")}
        destroyOnHidden
      >
        {selected ? (
          <Space direction="vertical" size={16} style={{ width: "100%" }}>
            <div>
              <Typography.Title level={5} style={{ margin: 0 }}>
                {selected.itemName ?? "—"}
              </Typography.Title>
              <Typography.Text type="secondary">
                {selected.itemCode ?? ""} · #{selected.round}{" "}
                {t("negHistory.col.round")} ·{" "}
                {getSupplierLabel(selected.quote.supplierTenantId)} ·{" "}
                {selected.quote.documentNumber}
              </Typography.Text>
            </div>
            <Descriptions bordered size="small" column={1}>
              <Descriptions.Item label={t("negHistory.originalPrice")}>
                {money(selected.original, selected.currency)}
              </Descriptions.Item>
              <Descriptions.Item label={t("negHistory.priceBeforeRound")}>
                {money(selected.before, selected.currency)}
              </Descriptions.Item>
              <Descriptions.Item label={t("negHistory.groupTarget")}>
                {money(selected.target, selected.currency)}{" "}
                {selected.before != null && selected.target != null ? (
                  <Typography.Text type="secondary">
                    (
                    {changeCell(
                      selected.before,
                      selected.target,
                      selected.currency,
                    )}
                    )
                  </Typography.Text>
                ) : null}
              </Descriptions.Item>
              <Descriptions.Item label={t("negHistory.groupResponse")}>
                {money(selected.responsePrice, selected.currency)}{" "}
                <StatusTag
                  domain="negotiation"
                  status={selected.status}
                  size="compact"
                />
              </Descriptions.Item>
              <Descriptions.Item label={t("negHistory.finalPrice")}>
                {selected.status === "final"
                  ? money(selected.responsePrice, selected.currency)
                  : "—"}
              </Descriptions.Item>
              <Descriptions.Item label={t("negHistory.savingThisRound")}>
                {selected.before != null && selected.responsePrice != null
                  ? signedMoney(
                      (selected.before - selected.responsePrice) *
                        (selected.qty ?? 1),
                      selected.currency,
                    )
                  : "—"}
              </Descriptions.Item>
              <Descriptions.Item label={t("negHistory.col.cumulativeSaving")}>
                {selected.original != null && selected.responsePrice != null
                  ? signedMoney(
                      (selected.original - selected.responsePrice) *
                        (selected.qty ?? 1),
                      selected.currency,
                    )
                  : "—"}
              </Descriptions.Item>
              <Descriptions.Item label={t("negHistory.buyerRemark")}>
                {selected.h.note ?? "—"}
              </Descriptions.Item>
              <Descriptions.Item label={t("negHistory.supplierRemark")}>
                {selected.h.supplierResponse?.note ?? "—"}
              </Descriptions.Item>
              <Descriptions.Item label={t("negHistory.createdBy")}>
                {resolveUserLabel
                  ? resolveUserLabel(selected.h.createdByUserId)
                  : `${selected.h.createdByUserId.slice(0, 8)}…`}
              </Descriptions.Item>
              <Descriptions.Item label={t("negHistory.createdAt")}>
                {formatDate(selected.h.createdAt, locale, true)}
              </Descriptions.Item>
              <Descriptions.Item label={t("negHistory.respondedAt")}>
                {selected.h.supplierResponse
                  ? formatDate(
                      selected.h.supplierResponse.createdAt,
                      locale,
                      true,
                    )
                  : "—"}
              </Descriptions.Item>
            </Descriptions>

            {feeRowsOf(selected).length > 0 ? (
              <div>
                <Typography.Text strong>
                  {t("negHistory.deliveryFees")}
                </Typography.Text>
                <Table
                  size="small"
                  pagination={false}
                  rowKey="key"
                  dataSource={feeRowsOf(selected)}
                  columns={[
                    {
                      title: t("negHistory.col.location"),
                      dataIndex: "location",
                      key: "location",
                    },
                    {
                      title: t("negHistory.col.qty"),
                      dataIndex: "qty",
                      key: "qty",
                      align: "right",
                    },
                    {
                      title: t("negHistory.col.feeBefore"),
                      key: "before",
                      align: "right",
                      render: (_, f) =>
                        f.before
                          ? money(Number(f.before), selected.currency)
                          : "—",
                    },
                    {
                      title: t("negHistory.col.feeTarget"),
                      key: "target",
                      align: "right",
                      render: (_, f) =>
                        f.target
                          ? money(Number(f.target), selected.currency)
                          : "—",
                    },
                    {
                      title: t("negHistory.col.feeResponse"),
                      key: "response",
                      align: "right",
                      render: (_, f) =>
                        f.response
                          ? money(Number(f.response), selected.currency)
                          : "—",
                    },
                  ]}
                />
              </div>
            ) : null}

            <div>
              <Typography.Text strong>
                {t("negHistory.relatedRounds")}
              </Typography.Text>
              <Space wrap style={{ marginTop: 8 }}>
                {relatedRows.map((r) => (
                  <Button
                    key={r.key}
                    size="small"
                    type={r.key === selected.key ? "primary" : "default"}
                    onClick={() => setSelected(r)}
                  >
                    {t("negHistory.col.round")} {r.round} ·{" "}
                    {String(statusTagPlain(r.status, t))}
                  </Button>
                ))}
              </Space>
            </div>
          </Space>
        ) : null}
      </Drawer>
    </Space>
  );
}

function statusTagPlain(
  status: ResponseStatus,
  t: (key: MessageKey) => string,
): string {
  const map: Record<ResponseStatus, string> = {
    pending: t("negHistory.status.pending"),
    accepted_target: t("negHistory.status.acceptedTarget"),
    counter: t("negHistory.status.counter"),
    final: t("negHistory.status.final"),
  };
  return map[status];
}
