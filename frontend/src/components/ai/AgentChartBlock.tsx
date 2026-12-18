import { lazy, Suspense, useMemo } from "react";
import { Alert, Table, Typography } from "antd";
import type { EChartsOption } from "echarts";
import { useI18n } from "../../i18n/LocaleProvider";
import type { AgentBlock, AgentDataset } from "../../types/ai-agent";
import type { PriceTrend, PriceTrendSeries } from "../../types/sourcing";
import { formatMoney } from "../../utils/format";
import {
  buildSupplierModels,
  formatCompactMoney,
  pointMetricValue,
  supplierColor,
  unionRounds,
  type PriceMetric,
} from "../../utils/negotiationTrend";
import { NegotiationTrendChart } from "../sourcing/comparison/NegotiationTrendChart";
import { SupplierHeatmap } from "../sourcing/comparison/SupplierHeatmap";
import { SupplierSparkline } from "../sourcing/comparison/SupplierSparkline";

const ReactECharts = lazy(() => import("echarts-for-react"));

function LazyChart({
  option,
  height,
}: {
  option: EChartsOption;
  height: number;
}) {
  return (
    <Suspense fallback={<div aria-hidden="true" style={{ height }} />}>
      <ReactECharts
        option={option}
        style={{ height, width: "100%" }}
        opts={{ renderer: "svg" }}
        notMerge
      />
    </Suspense>
  );
}

type Props = {
  block: Extract<AgentBlock, { type: "chart" }>;
  datasets: Record<string, AgentDataset>;
  height?: number;
};

const normalizeMetric = (m?: string): Exclude<PriceMetric, "split"> =>
  m === "shipping" || m === "shippingCost"
    ? "shipping"
    : m === "total" || m === "totalCost"
      ? "total"
      : m === "amount"
        ? "amount"
        : m === "effective"
          ? "effective"
          : "unit";

function compactFmt(currency: string, locale: "vi" | "en") {
  return (v: number) => formatCompactMoney(v, currency, locale);
}

function barOption(
  categories: string[],
  series: Array<{ name: string; color: string; data: Array<number | null> }>,
  currency: string,
  locale: "vi" | "en",
): EChartsOption {
  const fmt = compactFmt(currency, locale);
  return {
    animation: false,
    legend:
      series.length > 1
        ? { top: 0, left: 0, textStyle: { fontSize: 12 } }
        : undefined,
    grid: {
      left: 8,
      right: 70,
      top: series.length > 1 ? 30 : 12,
      bottom: 8,
      containLabel: true,
    },
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "shadow" },
      formatter: (params: unknown) => {
        const list = params as Array<{
          seriesName: string;
          name: string;
          value: number | null;
        }>;
        const rows = list
          .map(
            (p) =>
              `${p.seriesName}: ${p.value == null ? "—" : formatMoney(p.value, currency, locale)}`,
          )
          .join("<br/>");
        return `<b>${list[0]?.name ?? ""}</b><br/>${rows}`;
      },
    },
    xAxis: {
      type: "value",
      axisLabel: { fontSize: 12, formatter: (v: number) => fmt(v) },
      splitLine: { lineStyle: { type: "dashed", opacity: 0.5 } },
    },
    yAxis: {
      type: "category",
      data: categories,
      inverse: true,
      axisLabel: { fontSize: 12 },
      axisTick: { show: false },
    },
    series: series.map((s) => ({
      name: s.name,
      type: "bar",
      data: s.data,
      itemStyle: { color: s.color },
      barWidth: series.length > 1 ? 10 : 18,
      label:
        series.length === 1
          ? {
              show: true,
              position: "right" as const,
              fontSize: 12,
              formatter: (p: { value?: number | null }) =>
                p.value == null ? "" : formatMoney(p.value, currency, locale),
            }
          : undefined,
    })),
  } as EChartsOption;
}

const num = (v: unknown): number | null => {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/**
 * Renders a validated chart block from a backend-produced dataset.
 * Financial values always come from the dataset payload (tool
 * results computed by business services), never from the model.
 */
export function AgentChartBlock({ block, datasets, height = 300 }: Props) {
  const { t, locale } = useI18n();
  const dataset = block.dataset ?? datasets[block.datasetRef];

  const trend = useMemo<PriceTrend | null>(() => {
    if (!dataset || dataset.kind !== "price_trend" || !dataset.series)
      return null;
    return {
      sourcingEventId: "",
      sourcingEventLineId: null,
      quantity: (dataset.quantity as string | null) ?? null,
      totalIncludesShipping: dataset.totalIncludesShipping,
      quotationsOpenedAt: "x",
      series: dataset.series as unknown as PriceTrendSeries[],
    };
  }, [dataset]);

  const labelByTenant = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of dataset?.series ?? []) {
      const row = s as Record<string, unknown>;
      if (
        typeof row.supplierTenantId === "string" &&
        typeof row.supplierLabel === "string"
      ) {
        map.set(row.supplierTenantId, row.supplierLabel);
      }
    }
    return map;
  }, [dataset]);

  const getSupplierLabel = (tenantId?: string | null) =>
    (tenantId && labelByTenant.get(tenantId)) ||
    (tenantId ? tenantId.slice(0, 8) : "—");

  if (!dataset) {
    return (
      <Alert
        type="warning"
        showIcon
        message={t("ai.chartDatasetMissing")}
        description={block.datasetRef}
      />
    );
  }

  const currency = block.currency ?? dataset.currency ?? "VND";
  const metric = normalizeMetric(block.metric ?? dataset.metric);
  const rows = (dataset.rows ?? []) as Array<Record<string, unknown>>;

  // --- trend-backed charts (line / heatmap / small multiples) ---
  if (trend && dataset.kind === "price_trend") {
    if (block.chartType === "heatmap") {
      return (
        <SupplierHeatmap
          trend={trend}
          qty={trend.quantity != null ? Number(trend.quantity) : null}
          metric={metric}
          getSupplierLabel={getSupplierLabel}
          onOpen={() => undefined}
        />
      );
    }
    if (block.chartType === "small_multiples") {
      return (
        <SmallMultiples
          dataset={dataset}
          trend={trend}
          metric={metric}
          locale={locale}
        />
      );
    }
    return (
      <NegotiationTrendChart
        trend={trend}
        metric={block.metric === "split" ? "split" : metric}
        scale="linear"
        height={height}
        compact
        getSupplierLabel={getSupplierLabel}
      />
    );
  }

  // --- award simulation -> table ---
  if (dataset.kind === "award_simulation" && dataset.simulation) {
    const sim = dataset.simulation as Record<string, unknown>;
    const tableRows: Array<Record<string, string | number | null>> = [];
    for (const o of (sim.singleSupplierOptions as Array<
      Record<string, unknown>
    >) ?? []) {
      tableRows.push({
        scenario: t("ai.awardSingle"),
        supplier: `${o.documentNumber ?? ""} ${String(o.supplierLabel ?? "")}`,
        total: o.total ? `${o.total} ${String(o.currency ?? "")}` : null,
      });
    }
    for (const l of (sim.cheapestPerLine as Array<Record<string, unknown>>) ??
      []) {
      const c = l.cheapest as Record<string, unknown> | null;
      tableRows.push({
        scenario: t("ai.awardSplit"),
        supplier: `${String(l.label ?? "")} -> ${String(c?.documentNumber ?? "—")}`,
        total: c?.cost ? `${c.cost} ${String(c.currency ?? "")}` : null,
      });
    }
    return (
      <Table
        size="small"
        pagination={false}
        rowKey={(_, i) => String(i)}
        columns={[
          { title: t("ai.awardScenario"), dataIndex: "scenario" },
          { title: t("sourcingDetail.col.supplier"), dataIndex: "supplier" },
          {
            title: t("sourcingDetail.trend.modeTotal"),
            dataIndex: "total",
            align: "right",
          },
        ]}
        dataSource={tableRows}
        scroll={{ x: "max-content" }}
      />
    );
  }

  if (!rows.length) {
    return <Typography.Text type="secondary">—</Typography.Text>;
  }

  const docOf = (r: Record<string, unknown>) =>
    `${String(r.documentNumber ?? "")} ${String(r.supplierLabel ?? "")}`.trim();
  const fieldOf = (r: Record<string, unknown>, key: string) => num(r[key]);

  // --- stacked breakdown ---
  if (block.chartType === "stacked_bar" || dataset.kind === "cost_breakdown") {
    const sorted = [...rows].sort(
      (a, b) =>
        (fieldOf(a, "totalCost") ?? Infinity) -
        (fieldOf(b, "totalCost") ?? Infinity),
    );
    const option = barOption(
      sorted.map(docOf),
      [
        {
          name: t("sourcingDetail.trend.metricAmount"),
          color: "#0072B2",
          data: sorted.map((r) => fieldOf(r, "itemAmount")),
        },
        {
          name: t("sourcingDetail.supplierQuotes.deliveryFeePrice"),
          color: "#E69F00",
          data: sorted.map((r) => fieldOf(r, "shippingCost")),
        },
      ],
      currency,
      locale,
    );
    return <LazyChart option={option} height={height} />;
  }

  // --- savings waterfall-style grouped bars ---
  if (block.chartType === "waterfall" || dataset.kind === "savings") {
    const option = barOption(
      rows.map(docOf),
      [
        {
          name: t("sourcingDetail.trend.roundInitial"),
          color: "#999999",
          data: rows.map((r) => fieldOf(r, "initialTotal")),
        },
        {
          name: t("sourcingDetail.trend.modeTotal"),
          color: "#009E73",
          data: rows.map((r) => fieldOf(r, "latestTotal")),
        },
      ],
      currency,
      locale,
    );
    return <LazyChart option={option} height={height} />;
  }

  // --- ranking / evaluation horizontal bars ---
  const valueKey =
    block.metric === "estimatedFloorUnit" || block.metric === "floor"
      ? "estimatedFloorUnit"
      : block.metric === "totalScore"
        ? "totalScore"
        : block.metric === "shipping" || block.metric === "shippingCost"
          ? "shippingCost"
          : block.metric === "weightedTotal"
            ? "weightedTotal"
            : block.metric === "unit" || block.metric === "unitPrice"
              ? "unitPrice"
              : block.metric === "savingAmount"
                ? "savingAmount"
                : "totalCost";
  const sortedAsc = [...rows]
    .filter((r) => fieldOf(r, valueKey) != null)
    .sort((a, b) => (fieldOf(a, valueKey) ?? 0) - (fieldOf(b, valueKey) ?? 0));
  const option = barOption(
    sortedAsc.map(docOf),
    [
      {
        name: valueKey,
        color: "#0072B2",
        data: sortedAsc.map((r) => fieldOf(r, valueKey)),
      },
    ],
    currency,
    locale,
  );
  return <LazyChart option={option} height={height} />;
}

function SmallMultiples({
  trend,
  metric,
  locale,
}: {
  dataset: AgentDataset;
  trend: PriceTrend;
  metric: Exclude<PriceMetric, "split">;
  locale: "vi" | "en";
}) {
  const models = useMemo(() => buildSupplierModels(trend.series), [trend]);
  const rounds = useMemo(() => unionRounds(models), [models]);
  const qty = trend.quantity != null ? Number(trend.quantity) : null;
  const domain = useMemo<[number, number] | null>(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const m of models) {
      for (const r of m.roundsPresent) {
        const bucket = m.byRound.get(r);
        for (const p of [bucket?.supplierPrice, bucket?.buyerOffer]) {
          const v = p ? pointMetricValue(p, qty, metric) : null;
          if (v != null) {
            min = Math.min(min, v);
            max = Math.max(max, v);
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

  const currency = models[0]?.series.currency ?? "VND";
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
        gap: 10,
      }}
    >
      {models.slice(0, 6).map((model, i) => (
        <div
          key={model.quotationId}
          style={{
            border: "1px solid var(--color-border, #d9d9d9)",
            borderRadius: 8,
            padding: "8px 10px",
            minWidth: 0,
          }}
        >
          <Typography.Text
            strong
            ellipsis
            style={{ fontSize: 12, display: "block" }}
          >
            {model.series.documentNumber}
          </Typography.Text>
          <SupplierSparkline
            model={model}
            metric={metric}
            qty={qty}
            color={supplierColor(i)}
            rounds={rounds}
            domain={domain}
            formatValue={(v) => formatMoney(v, currency, locale)}
          />
        </div>
      ))}
    </div>
  );
}
