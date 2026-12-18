import { useMemo, useState } from "react";
import { Button, Empty, Input, Pagination, Select, Typography } from "antd";
import { useI18n } from "../../../i18n/LocaleProvider";
import type { PriceTrend } from "../../../types/sourcing";
import { formatMoney } from "../../../utils/format";
import {
  buildCompareRows,
  buildSupplierModels,
  compareRowFromModel,
  pointMetricValue,
  supplierColor,
  unionRounds,
  type PriceMetric,
} from "../../../utils/negotiationTrend";
import { SupplierSparkline } from "./SupplierSparkline";

type SortKey =
  "totalAsc" | "unitAsc" | "shippingAsc" | "savingDesc" | "nameAsc";
type Metric = Exclude<PriceMetric, "split">;

type Props = {
  trend: PriceTrend | null;
  qty: number | null;
  metric: Metric;
  getSupplierLabel: (supplierTenantId?: string | null) => string;
  onOpen: (quotationId: string) => void;
};

const PAGE_SIZE = 12;

/**
 * Small-multiples: one mini chart per supplier on shared round and
 * value axes, paginated (12/page) so 100+ suppliers never mount
 * hundreds of charts at once. Search + sorting keep it navigable.
 */
export function SupplierMultiplesGrid({
  trend,
  qty,
  metric,
  getSupplierLabel,
  onOpen,
}: Props) {
  const { t, locale } = useI18n();
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("totalAsc");
  const [page, setPage] = useState(0);

  const models = useMemo(
    () => buildSupplierModels(trend?.series ?? []),
    [trend],
  );
  const rows = useMemo(
    () => buildCompareRows(trend, undefined, "all"),
    [trend],
  );
  const rounds = useMemo(() => unionRounds(models), [models]);

  const domain = useMemo<[number, number] | null>(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const m of models) {
      for (const r of m.roundsPresent) {
        const bucket = m.byRound.get(r);
        for (const p of [bucket?.supplierPrice, bucket?.buyerOffer]) {
          const v = p ? pointMetricValue(p, qty, metric) : null;
          if (v != null) {
            if (v < min) min = v;
            if (v > max) max = v;
          }
        }
      }
    }
    if (!Number.isFinite(min)) return null;
    if (min === max) {
      min -= Math.abs(min) * 0.05 || 1;
      max += Math.abs(max) * 0.05 || 1;
    }
    const pad = (max - min) * 0.06;
    return [min - pad, max + pad];
  }, [models, qty, metric]);

  const totalRank = useMemo(() => {
    const map = new Map<string, number>();
    [...rows]
      .sort((a, b) => (a.totalCost ?? Infinity) - (b.totalCost ?? Infinity))
      .forEach((r, i) => map.set(r.series.quotationId, i + 1));
    return map;
  }, [rows]);

  const rowByQuote = useMemo(
    () => new Map(rows.map((r) => [r.series.quotationId, r])),
    [rows],
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = models.filter((m) => {
      if (!q) return true;
      const hay =
        `${m.series.documentNumber} ${getSupplierLabel(m.series.supplierTenantId)}`.toLowerCase();
      return hay.includes(q);
    });
    const val = (m: (typeof filtered)[number]) => {
      const row = rowByQuote.get(m.quotationId);
      if (!row) return null;
      switch (sortKey) {
        case "unitAsc":
          return row.latestUnit;
        case "shippingAsc":
          return row.shippingCost;
        case "savingDesc":
          return row.savingAmount;
        default:
          return row.totalCost;
      }
    };
    return [...filtered].sort((a, b) => {
      if (sortKey === "nameAsc") {
        return getSupplierLabel(a.series.supplierTenantId).localeCompare(
          getSupplierLabel(b.series.supplierTenantId),
        );
      }
      const av = val(a);
      const bv = val(b);
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      return sortKey === "savingDesc" ? bv - av : av - bv;
    });
  }, [models, search, sortKey, rowByQuote, getSupplierLabel]);

  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageModels = visible.slice(
    safePage * PAGE_SIZE,
    (safePage + 1) * PAGE_SIZE,
  );

  const money = (currency: string, v: number | null) =>
    v == null ? "—" : formatMoney(v, currency, locale);

  if (!models.length) return null;

  return (
    <div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          alignItems: "center",
          marginBottom: 12,
        }}
      >
        <Input.Search
          allowClear
          placeholder={t("sourcingDetail.trend.multiplesSearch")}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
          style={{ width: 260 }}
        />
        <Select<SortKey>
          value={sortKey}
          onChange={(v) => {
            setSortKey(v);
            setPage(0);
          }}
          style={{ width: 190 }}
          options={[
            { value: "totalAsc", label: t("sourcingDetail.trend.sortTotal") },
            { value: "unitAsc", label: t("sourcingDetail.trend.sortUnit") },
            {
              value: "shippingAsc",
              label: t("sourcingDetail.trend.sortShipping"),
            },
            {
              value: "savingDesc",
              label: t("sourcingDetail.trend.sortSaving"),
            },
            { value: "nameAsc", label: t("sourcingDetail.trend.sortName") },
          ]}
        />
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {visible.length}
        </Typography.Text>
      </div>

      {!visible.length ? (
        <Empty description={t("sourcingDetail.trend.multiplesEmpty")} />
      ) : (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
              gap: 12,
            }}
          >
            {pageModels.map((model) => {
              const row =
                rowByQuote.get(model.quotationId) ??
                compareRowFromModel(model, qty, "all");
              const colorIdx = indexOfModel(models, model.quotationId);
              const savingPct = row.savingPct;
              return (
                <div
                  key={model.quotationId}
                  onClick={() => onOpen(model.quotationId)}
                  style={{
                    background: "var(--color-bg-elevated, #fff)",
                    border: "1px solid var(--color-border, #d9d9d9)",
                    borderRadius: 8,
                    padding: "10px 12px",
                    cursor: "pointer",
                    minWidth: 0,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 8,
                      alignItems: "flex-start",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <Typography.Text
                        strong
                        ellipsis={{
                          tooltip: getSupplierLabel(
                            model.series.supplierTenantId,
                          ),
                        }}
                        style={{ display: "block", fontSize: 13 }}
                      >
                        {getSupplierLabel(model.series.supplierTenantId)}
                      </Typography.Text>
                      <Typography.Text
                        type="secondary"
                        style={{ fontSize: 12 }}
                      >
                        {model.series.documentNumber}
                        {totalRank.get(model.quotationId)
                          ? ` · #${totalRank.get(model.quotationId)}`
                          : ""}
                      </Typography.Text>
                    </div>
                    <span
                      aria-hidden
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: "50%",
                        background: supplierColor(colorIdx),
                        flex: "0 0 auto",
                        marginTop: 4,
                      }}
                    />
                  </div>
                  <SupplierSparkline
                    model={model}
                    metric={metric}
                    qty={qty}
                    color={supplierColor(colorIdx)}
                    rounds={rounds}
                    domain={domain}
                    formatValue={(v) => money(model.series.currency, v)}
                  />
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr auto",
                      columnGap: 12,
                      rowGap: 2,
                      fontSize: 12,
                    }}
                  >
                    <Typography.Text type="secondary">
                      {t("sourcingDetail.trend.roundInitial")} (
                      {t("sourcingDetail.trend.modeUnit")})
                    </Typography.Text>
                    <span style={{ textAlign: "right" }}>
                      {money(model.series.currency, row.initialUnit)}
                    </span>
                    <Typography.Text type="secondary">
                      {t("sourcingDetail.trend.modeTotal")}
                    </Typography.Text>
                    <span style={{ textAlign: "right", fontWeight: 600 }}>
                      {money(model.series.currency, row.totalCost)}
                    </span>
                    <Typography.Text type="secondary">
                      {t("sourcingDetail.trend.agreedUnit")}
                    </Typography.Text>
                    <span style={{ textAlign: "right" }}>
                      {money(model.series.currency, row.agreedUnit)}
                    </span>
                    <Typography.Text type="secondary">
                      {t("sourcingDetail.supplierQuotes.deliveryFeePrice")}
                    </Typography.Text>
                    <span style={{ textAlign: "right" }}>
                      {money(model.series.currency, row.shippingCost)}
                    </span>
                    <Typography.Text type="secondary">
                      {t("sourcingDetail.trend.savingPct")}
                    </Typography.Text>
                    <span
                      style={{
                        textAlign: "right",
                        fontWeight: 600,
                        color:
                          savingPct == null
                            ? undefined
                            : savingPct >= 0
                              ? "#237804"
                              : "#cf1322",
                      }}
                    >
                      {savingPct == null
                        ? "—"
                        : `${savingPct >= 0 ? "↓" : "↑"} ${Math.abs(savingPct).toFixed(1)}%`}
                    </span>
                  </div>
                  <div style={{ marginTop: 8, textAlign: "right" }}>
                    <Button
                      size="small"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpen(model.quotationId);
                      }}
                    >
                      {t("sourcingDetail.trend.viewDetail")}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
          {pageCount > 1 ? (
            <div
              style={{
                marginTop: 12,
                display: "flex",
                justifyContent: "flex-end",
              }}
            >
              <Pagination
                size="small"
                current={safePage + 1}
                total={visible.length}
                pageSize={PAGE_SIZE}
                showSizeChanger={false}
                onChange={(p) => setPage(p - 1)}
              />
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

function indexOfModel(
  models: { quotationId: string }[],
  quotationId: string,
): number {
  const i = models.findIndex((m) => m.quotationId === quotationId);
  return i < 0 ? 0 : i;
}
