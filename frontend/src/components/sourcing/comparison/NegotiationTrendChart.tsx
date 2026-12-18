import { lazy, Suspense, useMemo } from "react";
import type { EChartsOption } from "echarts";
import { useI18n } from "../../../i18n/LocaleProvider";
import type { PriceTrend, PriceTrendPoint } from "../../../types/sourcing";
import { formatMoney } from "../../../utils/format";

const ReactECharts = lazy(() => import("echarts-for-react"));
import {
  buildSupplierModels,
  pointMetricValue,
  supplierColor,
  unionRounds,
  type PriceMetric,
} from "../../../utils/negotiationTrend";

const BUYER_OFFER_COLOR = "#fa8c16";

type Props = {
  trend: PriceTrend | null;
  metric: PriceMetric;
  scale: "linear" | "log";
  supplierIds?: string[];
  height?: number | string;
  compact?: boolean;
  getSupplierLabel: (supplierTenantId?: string | null) => string;
  onSeriesClick?: (quotationId: string) => void;
};

type ChartPoint = {
  value: number | null;
  kind: PriceTrendPoint["kind"];
  round: number;
  at: string;
  note: string | null;
  unitPrice: string;
  shippingCost: string | null;
  totalCost: string | null;
  documentNumber: string;
  supplierLabel: string;
};

const esc = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

/**
 * Round-based price chart. The X axis is the backend-assigned
 * negotiation round (0 = initial quote, 1..n = rounds), shared by
 * every displayed supplier — never a global event index. Each
 * supplier keeps its own actual-price line per panel; the buyer's
 * offer is a separate dashed orange line. Missing rounds render as
 * gaps (connectNulls off) instead of connecting across suppliers.
 * Supplier identity is carried by tooltip/chips, not a long legend.
 */
export function NegotiationTrendChart({
  trend,
  metric,
  scale,
  supplierIds,
  height = 380,
  compact = false,
  getSupplierLabel,
  onSeriesClick,
}: Props) {
  const { t, locale } = useI18n();

  const models = useMemo(() => {
    const all = buildSupplierModels(trend?.series ?? []);
    return supplierIds?.length
      ? all.filter((m) => supplierIds.includes(m.quotationId))
      : all;
  }, [trend, supplierIds]);

  const rounds = useMemo(() => unionRounds(models), [models]);

  const seriesNameToQuotation = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of models) {
      const label = `${m.series.documentNumber} · ${getSupplierLabel(m.series.supplierTenantId)}`;
      map.set(label, m.quotationId);
      map.set(`${label} · ${t("sourcingDetail.trend.target")}`, m.quotationId);
    }
    return map;
  }, [models, getSupplierLabel, t]);

  const option = useMemo<EChartsOption>(() => {
    const qty = trend?.quantity != null ? Number(trend.quantity) : null;
    const currency = models[0]?.series.currency ?? "VND";
    const isSplit = metric === "split";
    const panelMetrics: PriceMetric[] = isSplit
      ? ["unit", "shipping"]
      : [metric];

    const kindLabel = (kind: PriceTrendPoint["kind"]) =>
      kind === "quoted"
        ? t("sourcingDetail.trend.quoted")
        : kind === "target"
          ? t("sourcingDetail.trend.target")
          : kind === "accepted"
            ? t("sourcingDetail.trend.accepted")
            : t("sourcingDetail.trend.counter");

    const roundLabel = (r: number) =>
      r === 0 ? t("sourcingDetail.trend.roundInitial") : String(r);

    const toChartPoint = (
      point: PriceTrendPoint,
      panelMetric: PriceMetric,
      documentNumber: string,
      supplierLabel: string,
    ): ChartPoint => ({
      value: pointMetricValue(point, qty, panelMetric),
      kind: point.kind,
      round: point.roundNumber ?? -1,
      at: point.at,
      note: point.note ?? null,
      unitPrice: point.unitPrice,
      shippingCost: point.shippingCost ?? null,
      totalCost: point.totalCost ?? null,
      documentNumber,
      supplierLabel,
    });

    const echartsSeries: EChartsOption["series"] = [];
    models.forEach((model, si) => {
      const color = supplierColor(si);
      const label = getSupplierLabel(model.series.supplierTenantId);
      const name = `${model.series.documentNumber} · ${label}`;
      panelMetrics.forEach((panelMetric, pi) => {
        const actualData: (ChartPoint | null)[] = rounds.map((r) => {
          const point = model.byRound.get(r)?.supplierPrice;
          return point
            ? toChartPoint(
                point,
                panelMetric,
                model.series.documentNumber,
                label,
              )
            : null;
        });
        const buyerData: (ChartPoint | null)[] = rounds.map((r) => {
          const point = model.byRound.get(r)?.buyerOffer;
          return point
            ? toChartPoint(
                point,
                panelMetric,
                model.series.documentNumber,
                label,
              )
            : null;
        });
        echartsSeries.push({
          name,
          type: "line",
          xAxisIndex: pi,
          yAxisIndex: pi,
          data: actualData,
          symbol: "circle",
          symbolSize: 9,
          showSymbol: true,
          connectNulls: false,
          lineStyle: { width: 2, color },
          itemStyle: { color },
          emphasis: { focus: "series" },
        });
        echartsSeries.push({
          name: `${name} · ${t("sourcingDetail.trend.target")}`,
          type: "line",
          xAxisIndex: pi,
          yAxisIndex: pi,
          data: buyerData,
          symbol: "circle",
          symbolSize: 8,
          showSymbol: true,
          connectNulls: false,
          lineStyle: { color: BUYER_OFFER_COLOR, type: "dashed", width: 1.5 },
          itemStyle: {
            color: "transparent",
            borderColor: BUYER_OFFER_COLOR,
            borderWidth: 2,
          },
          emphasis: { focus: "series" },
        });
      });
    });

    // Per-point markers so accepted vs counter vs quoted stay
    // distinguishable even within the same supplier-colored line.
    echartsSeries.forEach((s) => {
      const data = s.data as (ChartPoint | null)[];
      const isBuyer = String(s.name ?? "").includes(
        t("sourcingDetail.trend.target"),
      );
      if (isBuyer) return;
      s.data = data.map((d) => {
        if (!d || d.kind === "quoted") return d;
        return d.kind === "accepted"
          ? {
              ...d,
              symbol: "circle",
              symbolSize: 13,
              itemStyle: {
                color: (s as { itemStyle?: { color?: string } }).itemStyle
                  ?.color,
                borderColor: "#fff",
                borderWidth: 2.5,
              },
            }
          : {
              ...d,
              symbol: "diamond",
              symbolSize: 11,
            };
      });
    });

    const moneyFmt = new Intl.NumberFormat(
      locale === "vi" ? "vi-VN" : "en-US",
      {
        style: "currency",
        currency,
        notation: "compact",
        maximumFractionDigits: 1,
      },
    );

    return {
      animation: false,
      title: isSplit
        ? [
            {
              text: t("sourcingDetail.supplierQuotes.groupItemPrice"),
              left: 8,
              top: 2,
              textStyle: { fontSize: 12, fontWeight: 600 },
            },
            {
              text: t("sourcingDetail.supplierQuotes.groupShippingCost"),
              left: 8,
              top: "49%",
              textStyle: { fontSize: 12, fontWeight: 600 },
            },
          ]
        : undefined,
      grid: isSplit
        ? [
            {
              left: 8,
              right: 16,
              top: compact ? 26 : 32,
              height: "40%",
              containLabel: true,
            },
            {
              left: 8,
              right: 16,
              top: "54%",
              bottom: compact ? 8 : 44,
              containLabel: true,
            },
          ]
        : {
            left: 8,
            right: 16,
            top: compact ? 12 : 24,
            bottom: compact ? 8 : 36,
            containLabel: true,
          },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "line" },
        formatter: (params: unknown) => {
          const list = params as Array<{
            seriesName: string;
            color: string;
            axisValue?: string;
            data: ChartPoint | null;
          }>;
          const withData = list.filter((p) => p.data && p.data.value != null);
          const first = withData[0]?.data;
          if (!first) return "";
          const round = first.round;
          const header = `${t("sourcingDetail.trend.roundAxis")} ${
            round === 0 ? t("sourcingDetail.trend.roundInitial") : round
          }`;
          const money = (v: number | string | null | undefined) =>
            v == null ? "—" : formatMoney(v, currency, locale);
          const shown = withData.slice(0, 10);
          const rows = shown
            .map((p) => {
              const d = p.data as ChartPoint;
              return `<div style="margin:2px 0">
                <span style="color:${p.color}">●</span>
                <b>${esc(d.documentNumber)}</b> · ${esc(d.supplierLabel)} (${esc(kindLabel(d.kind))})<br/>
                ${esc(t("sourcingDetail.trend.modeUnit"))}: ${money(d.unitPrice)} ·
                ${esc(t("sourcingDetail.trend.modeTotal"))}: ${money(d.totalCost)} ·
                ${esc(t("sourcingDetail.supplierQuotes.deliveryFeePrice"))}: ${money(d.shippingCost)}
                ${d.note ? `<br/><i>${esc(d.note)}</i>` : ""}
              </div>`;
            })
            .join("");
          const more =
            withData.length > shown.length
              ? `<div>+${withData.length - shown.length}…</div>`
              : "";
          return `<div style="font-size:12px"><b>${esc(header)}</b>${rows}${more}</div>`;
        },
      },
      xAxis: [
        ...(isSplit
          ? [
              {
                type: "category" as const,
                gridIndex: 0,
                data: rounds.map(roundLabel),
                boundaryGap: false,
                axisTick: { show: false },
                axisLabel: { show: false },
              },
            ]
          : []),
        {
          type: "category" as const,
          gridIndex: isSplit ? 1 : 0,
          data: rounds.map(roundLabel),
          boundaryGap: false,
          name: t("sourcingDetail.trend.roundAxis"),
          nameLocation: "middle",
          nameGap: 26,
          axisTick: { show: false },
          axisLabel: { fontSize: 12 },
        },
      ],
      yAxis: (isSplit ? [0, 1] : [0]).map((gridIndex) => ({
        type: "value" as const,
        gridIndex,
        scale: scale === "log" ? ("log" as const) : ("linear" as const),
        axisLabel: {
          fontSize: 12,
          formatter: (v: number) => moneyFmt.format(v),
        },
        splitLine: { lineStyle: { type: "dashed", opacity: 0.5 } },
      })),
      dataZoom:
        compact || rounds.length <= 20
          ? undefined
          : [
              {
                type: "inside" as const,
                start: 0,
                end: 100,
                xAxisIndex: isSplit ? ([0, 1] as number[]) : 0,
              },
            ],
      series: echartsSeries,
    } as unknown as EChartsOption;
  }, [
    models,
    rounds,
    trend,
    metric,
    scale,
    compact,
    locale,
    t,
    getSupplierLabel,
  ]);

  if (!rounds.length) return null;

  return (
    <Suspense fallback={<div aria-hidden="true" style={{ height }} />}>
      <ReactECharts
        key={`${metric}-${scale}-${supplierIds?.join(",") ?? "all"}`}
        notMerge
        option={option}
        style={{ height, width: "100%" }}
        opts={{ renderer: "svg" }}
        onEvents={
          onSeriesClick
            ? {
                click: (params: { seriesName?: string }) => {
                  const qid = params.seriesName
                    ? seriesNameToQuotation.get(params.seriesName)
                    : undefined;
                  if (qid) onSeriesClick(qid);
                },
              }
            : undefined
        }
      />
    </Suspense>
  );
}
