import { useMemo, useState } from "react";
import { Button, Typography } from "antd";
import { useI18n } from "../../../i18n/LocaleProvider";
import type { PriceTrend } from "../../../types/sourcing";
import { formatMoney } from "../../../utils/format";
import {
  buildSupplierModels,
  formatCompactMoney,
  pointMetricValue,
  unionRounds,
  type PriceMetric,
} from "../../../utils/negotiationTrend";

type Metric = Exclude<PriceMetric, "split">;

type Props = {
  trend: PriceTrend | null;
  qty: number | null;
  metric: Metric;
  getSupplierLabel: (supplierTenantId?: string | null) => string;
  onOpen: (quotationId: string, round: number) => void;
};

const INITIAL_ROW_LIMIT = 30;

/**
 * Supplier x negotiation-round heatmap. Rows are suppliers ordered
 * by latest total cost; columns are backend-assigned rounds (0 =
 * initial). A cell shows the supplier's own price position after
 * that round — rounds where the supplier has no price event render
 * N/A and are never filled with 0 or a carried-forward value.
 * Only the first 30 rows render until expanded (100+ suppliers).
 */
export function SupplierHeatmap({
  trend,
  qty,
  metric,
  getSupplierLabel,
  onOpen,
}: Props) {
  const { t, locale } = useI18n();
  const [expanded, setExpanded] = useState(false);

  const models = useMemo(
    () => buildSupplierModels(trend?.series ?? []),
    [trend],
  );
  const rounds = useMemo(() => unionRounds(models), [models]);

  const rows = useMemo(() => {
    const withTotal = models.map((model) => {
      const latestTotal = model.latest
        ? pointMetricValue(model.latest, qty, "total")
        : null;
      return { model, latestTotal };
    });
    return withTotal.sort((a, b) => {
      if (a.latestTotal == null && b.latestTotal == null) return 0;
      if (a.latestTotal == null) return 1;
      if (b.latestTotal == null) return -1;
      return a.latestTotal - b.latestTotal;
    });
  }, [models, qty]);

  const { min, max, cheapestByRound } = useMemo(() => {
    let lo = Infinity;
    let hi = -Infinity;
    const cheapest = new Map<number, string>();
    for (const round of rounds) {
      let best: { id: string; v: number } | null = null;
      for (const { model } of rows) {
        const point = model.byRound.get(round)?.supplierPrice;
        const v = point ? pointMetricValue(point, qty, metric) : null;
        if (v == null) continue;
        if (v < lo) lo = v;
        if (v > hi) hi = v;
        if (!best || v < best.v) best = { id: model.quotationId, v };
      }
      if (best) cheapest.set(round, best.id);
    }
    return {
      min: Number.isFinite(lo) ? lo : 0,
      max: Number.isFinite(hi) ? hi : 1,
      cheapestByRound: cheapest,
    };
  }, [rows, rounds, qty, metric]);

  if (!rounds.length) return null;

  const visibleRows = expanded ? rows : rows.slice(0, INITIAL_ROW_LIMIT);
  const roundLabel = (r: number) =>
    r === 0 ? t("sourcingDetail.trend.roundInitial") : `R${r}`;

  return (
    <div>
      <div
        style={{ display: "flex", justifyContent: "flex-end", marginBottom: 6 }}
      >
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {t("sourcingDetail.trend.heatmapHint")}
        </Typography.Text>
      </div>
      <div
        style={{
          overflow: "auto",
          maxHeight: 480,
          border: "1px solid var(--color-border, #d9d9d9)",
          borderRadius: 8,
          background: "var(--color-bg-elevated, #fff)",
        }}
      >
        <table
          style={{
            borderCollapse: "separate",
            borderSpacing: 0,
            width: "max-content",
            minWidth: "100%",
            fontSize: 12,
          }}
        >
          <thead>
            <tr>
              <th
                style={{
                  position: "sticky",
                  left: 0,
                  top: 0,
                  zIndex: 3,
                  textAlign: "left",
                  padding: "8px 10px",
                  background: "var(--color-bg-elevated, #fff)",
                  borderBottom: "1px solid var(--color-border, #d9d9d9)",
                  minWidth: 210,
                }}
              >
                {t("sourcingDetail.col.supplier")}
              </th>
              {rounds.map((r) => (
                <th
                  key={r}
                  style={{
                    position: "sticky",
                    top: 0,
                    zIndex: 2,
                    padding: "8px 6px",
                    textAlign: "center",
                    background: "var(--color-bg-elevated, #fff)",
                    borderBottom: "1px solid var(--color-border, #d9d9d9)",
                    borderLeft: "1px solid var(--color-border, #f0f0f0)",
                    minWidth: 92,
                    fontWeight: 600,
                  }}
                >
                  {roundLabel(r)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map(({ model }) => (
              <tr key={model.quotationId}>
                <td
                  onClick={() => onOpen(model.quotationId, rounds[0])}
                  style={{
                    position: "sticky",
                    left: 0,
                    zIndex: 1,
                    padding: "6px 10px",
                    background: "var(--color-bg-elevated, #fff)",
                    borderBottom: "1px solid var(--color-border, #f0f0f0)",
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                  title={getSupplierLabel(model.series.supplierTenantId)}
                >
                  <Typography.Text strong style={{ fontSize: 12 }}>
                    {model.series.documentNumber}
                  </Typography.Text>{" "}
                  <span
                    style={{ color: "var(--color-text-secondary, #595959)" }}
                  >
                    {getSupplierLabel(model.series.supplierTenantId)}
                  </span>
                </td>
                {rounds.map((r) => {
                  const point = model.byRound.get(r)?.supplierPrice;
                  const v = point ? pointMetricValue(point, qty, metric) : null;
                  if (v == null || !point) {
                    return (
                      <td
                        key={r}
                        style={{
                          padding: "6px",
                          textAlign: "center",
                          borderBottom:
                            "1px solid var(--color-border, #f0f0f0)",
                          borderLeft: "1px solid var(--color-border, #f0f0f0)",
                          color: "var(--color-text-tertiary, #bfbfbf)",
                        }}
                      >
                        N/A
                      </td>
                    );
                  }
                  const norm = max === min ? 0.5 : (v - min) / (max - min);
                  const alpha = 0.04 + 0.26 * (1 - norm);
                  const isCheapest =
                    cheapestByRound.get(r) === model.quotationId;
                  return (
                    <td
                      key={r}
                      onClick={() => onOpen(model.quotationId, r)}
                      title={`${getSupplierLabel(model.series.supplierTenantId)} · ${roundLabel(r)} · ${formatMoney(v, model.series.currency, locale)} (${point.kind})`}
                      style={{
                        padding: "6px",
                        textAlign: "right",
                        fontWeight: isCheapest ? 700 : 400,
                        cursor: "pointer",
                        background: `rgba(0, 114, 178, ${alpha.toFixed(3)})`,
                        borderBottom: "1px solid var(--color-border, #f0f0f0)",
                        borderLeft: "1px solid var(--color-border, #f0f0f0)",
                        boxShadow: isCheapest
                          ? "inset 0 0 0 2px rgba(0, 114, 178, 0.55)"
                          : undefined,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {formatCompactMoney(v, model.series.currency, locale)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > INITIAL_ROW_LIMIT ? (
        <div style={{ marginTop: 8, textAlign: "center" }}>
          <Button size="small" onClick={() => setExpanded((v) => !v)}>
            {expanded
              ? t("sourcingDetail.trend.showLessSuppliers")
              : `${t("sourcingDetail.trend.showAllSuppliers")} (${rows.length})`}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
