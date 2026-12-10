import { useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import type { EChartsOption } from 'echarts';
import { useI18n } from '../../../i18n/LocaleProvider';
import type {
  PriceTrend,
  PriceTrendPoint,
  PriceTrendSeries,
} from '../../../types/sourcing';
import { formatDate, formatMoney } from '../../../utils/format';
import {
  annotateRounds,
  pointMetricValue,
  pointsInRound,
  type PriceMetric,
} from '../../../utils/negotiationTrend';

const SERIES_COLORS = ['#1677ff', '#52c41a', '#fa8c16', '#722ed1', '#eb2f96', '#13c2c2'];

type Props = {
  trend: PriceTrend | null;
  metric: PriceMetric;
  scale: 'linear' | 'log';
  supplierIds?: string[];
  round: number | 'all';
  height?: number | string;
  compact?: boolean;
  getSupplierLabel: (supplierTenantId?: string | null) => string;
  onSeriesClick?: (quotationId: string) => void;
};

export function NegotiationTrendChart({
  trend,
  metric,
  scale,
  supplierIds,
  round,
  height = 380,
  compact = false,
  getSupplierLabel,
  onSeriesClick,
}: Props) {
  const { t, locale } = useI18n();

  const option = useMemo<EChartsOption>(() => {
    const seriesList = (trend?.series ?? []).filter(
      (s) => !supplierIds?.length || supplierIds.includes(s.quotationId),
    );
    const qty = trend?.quantity != null ? Number(trend.quantity) : null;
    const currency = seriesList[0]?.currency ?? 'VND';

    const kindLabel = (kind: PriceTrendPoint['kind']) =>
      kind === 'quoted'
        ? t('sourcingDetail.trend.quoted')
        : kind === 'target'
          ? t('sourcingDetail.trend.target')
          : kind === 'accepted'
            ? t('sourcingDetail.trend.accepted')
            : t('sourcingDetail.trend.counter');

    const annotatedBySeries = seriesList.map((s) => ({
      series: s,
      points: pointsInRound(annotateRounds(s.points), round),
    }));
    const allAts = [
      ...new Set(annotatedBySeries.flatMap((x) => x.points.map((p) => p.at))),
    ].sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
    const categories = allAts.map((_, i) => String(i + 1));

    const dataFor = (series: PriceTrendSeries, actual: boolean, panelMetric: PriceMetric) => {
      const annotated = pointsInRound(annotateRounds(series.points), round);
      let prevMetric: number | null = null;
      let initialTotal: number | null = null;
      const firstQuoted = annotated.find((p) => p.kind === 'quoted');
      if (firstQuoted?.totalCost != null) {
        initialTotal = Number(firstQuoted.totalCost);
      }
      return allAts.map((at) => {
        const pt = annotated.find(
          (p) =>
            p.at === at && (actual ? p.kind !== 'target' : p.kind === 'target'),
        );
        if (!pt) return null;
        const value = pointMetricValue(pt, qty, panelMetric);
        const item = {
          value,
          symbol:
            pt.kind === 'counter'
              ? 'diamond'
              : pt.kind === 'accepted'
                ? 'pin'
                : 'circle',
          kind: pt.kind,
          at: pt.at,
          unitPrice: pt.unitPrice,
          totalCost: pt.totalCost ?? null,
          shippingCost: pt.shippingCost ?? null,
          itemAmount:
            pt.unitPrice != null && qty != null
              ? Number(pt.unitPrice) * qty
              : null,
          effectiveUnit:
            pt.totalCost != null && qty
              ? Number(pt.totalCost) / qty
              : null,
          prevValue: prevMetric,
          initialTotal,
          documentNumber: series.documentNumber,
          supplierLabel: getSupplierLabel(series.supplierTenantId),
        };
        if (actual) prevMetric = value;
        return item;
      });
    };

    const echartsSeries: EChartsOption['series'] = [];
    const legendNames: string[] = [];
    const isSplit = metric === 'split';
    const panelMetrics: PriceMetric[] = isSplit ? ['unit', 'shipping'] : [metric];
    annotatedBySeries.forEach(({ series }, si) => {
      const color = SERIES_COLORS[si % SERIES_COLORS.length];
      const name = `${series.documentNumber} · ${getSupplierLabel(series.supplierTenantId)}`;
      legendNames.push(name);
      panelMetrics.forEach((panelMetric, pi) => {
        echartsSeries.push({
          name,
          type: 'line',
          xAxisIndex: pi,
          yAxisIndex: pi,
          data: dataFor(series, true, panelMetric),
          symbol: 'circle',
          symbolSize: 9,
          showSymbol: true,
          connectNulls: true,
          lineStyle: { width: 2, color },
          itemStyle: { color },
          emphasis: { focus: 'series' },
        });
        echartsSeries.push({
          name: `${name} · ${t('sourcingDetail.trend.target')}`,
          type: 'line',
          xAxisIndex: pi,
          yAxisIndex: pi,
          data: dataFor(series, false, panelMetric),
          symbol: 'circle',
          symbolSize: 9,
          showSymbol: true,
          connectNulls: true,
          lineStyle: { color: '#fa8c16', type: 'dashed', width: 1.5 },
          itemStyle: {
            color: 'transparent',
            borderColor: '#fa8c16',
            borderWidth: 2,
          },
          emphasis: { focus: 'series' },
        });
      });
    });

    return {
      animation: false,
      title: isSplit
        ? [
            {
              text: t('sourcingDetail.supplierQuotes.groupItemPrice'),
              left: 110,
              top: 24,
              textStyle: { fontSize: 12, fontWeight: 600 },
            },
            {
              text: t('sourcingDetail.supplierQuotes.groupShippingCost'),
              left: 110,
              top: '49.5%',
              textStyle: { fontSize: 12, fontWeight: 600 },
            },
          ]
        : undefined,
      legend: compact
        ? undefined
        : {
            data: legendNames,
            top: 0,
            left: 0,
            textStyle: { fontSize: 12 },
          },
      grid: isSplit
        ? [
            {
              left: 8,
              right: 16,
              top: compact ? 36 : 64,
              height: '34%',
              containLabel: true,
            },
            {
              left: 8,
              right: 16,
              top: '54%',
              bottom: compact ? 8 : 64,
              containLabel: true,
            },
          ]
        : {
            left: 8,
            right: 16,
            top: compact ? 12 : 36,
            bottom: compact ? 8 : 52,
            containLabel: true,
          },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'line' },
        formatter: (params: unknown) => {
          const list = params as Array<{
            seriesName: string;
            color: string;
            data: {
              at?: string;
              kind?: string;
              unitPrice?: string;
              totalCost?: string | null;
              shippingCost?: string | null;
              itemAmount?: number | null;
              effectiveUnit?: number | null;
              prevValue?: number | null;
              initialTotal?: number | null;
              documentNumber?: string;
              supplierLabel?: string;
              value?: number | null;
            };
          }>;
          if (!list.length) return '';
          const at = list[0]?.data?.at ? formatDate(list[0].data.at, locale, true) : '';
          const rows = list
            .filter((p) => p.data && p.data.value != null)
            .map((p) => {
              const d = p.data;
              const money = (v: number | string | null | undefined) =>
                v == null ? '—' : formatMoney(v, currency, locale);
              const kindText = d.kind
                ? kindLabel(d.kind as PriceTrendPoint['kind'])
                : '';
              const diff =
                d.prevValue != null && d.value != null
                  ? d.value - d.prevValue
                  : null;
              const savingPct =
                d.initialTotal && d.totalCost != null
                  ? ((d.initialTotal - Number(d.totalCost)) /
                      d.initialTotal) *
                    100
                  : null;
              return `<div style="margin:2px 0">
                <span style="color:${p.color}">●</span>
                <b>${d.documentNumber ?? p.seriesName}</b> · ${d.supplierLabel ?? ''} (${kindText})<br/>
                ${t('sourcingDetail.trend.modeUnit')}: ${money(d.unitPrice)} ·
                ${t('sourcingDetail.trend.modeTotal')}: ${money(d.totalCost)} ·
                ${t('sourcingDetail.supplierQuotes.deliveryFeePrice')}: ${money(d.shippingCost)}
                ${
                  diff != null
                    ? `<br/>Δ ${diff > 0 ? '+' : ''}${money(diff)}${savingPct != null ? ` · ${t('sourcingDetail.negotiationCountered') === kindText ? '' : ''}${savingPct.toFixed(1)}%` : ''}`
                    : ''
                }
              </div>`;
            })
            .join('');
          return `<div style="font-size:12px"><b>${at}</b>${rows}</div>`;
        },
      },
      xAxis: isSplit
        ? [
            {
              type: 'category',
              gridIndex: 0,
              data: categories,
              boundaryGap: false,
              axisTick: { show: false },
              axisLabel: { show: false },
            },
            {
              type: 'category',
              gridIndex: 1,
              data: categories,
              boundaryGap: false,
              name: t('sourcingDetail.trend.roundAxis'),
              nameLocation: 'middle',
              nameGap: 28,
              axisTick: { show: false },
              axisLabel: { fontSize: 12 },
            },
          ]
        : {
            type: 'category',
            data: categories,
            boundaryGap: false,
            name: t('sourcingDetail.trend.roundAxis'),
            nameLocation: 'middle',
            nameGap: 28,
            axisTick: { show: false },
            axisLabel: { fontSize: 12 },
          },
      yAxis: isSplit
        ? [
            {
              type: 'value',
              gridIndex: 0,
              scale: scale === 'log' ? 'log' : 'linear',
              axisLabel: {
                fontSize: 12,
                formatter: (v: number) =>
                  new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
                    style: 'currency',
                    currency,
                    notation: 'compact',
                    maximumFractionDigits: 1,
                  }).format(v),
              },
              splitLine: { lineStyle: { type: 'dashed', opacity: 0.5 } },
            },
            {
              type: 'value',
              gridIndex: 1,
              scale: scale === 'log' ? 'log' : 'linear',
              axisLabel: {
                fontSize: 12,
                formatter: (v: number) =>
                  new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
                    style: 'currency',
                    currency,
                    notation: 'compact',
                    maximumFractionDigits: 1,
                  }).format(v),
              },
              splitLine: { lineStyle: { type: 'dashed', opacity: 0.5 } },
            },
          ]
        : {
        type: 'value',
        scale: scale === 'log' ? 'log' : 'linear',
        axisLabel: {
          fontSize: 12,
          formatter: (v: number) =>
            new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
              style: 'currency',
              currency,
              notation: 'compact',
              maximumFractionDigits: 1,
            }).format(v),
        },
        splitLine: { lineStyle: { type: 'dashed', opacity: 0.5 } },
      },
      dataZoom: compact
        ? undefined
        : [
            {
              type: 'inside',
              start: 0,
              end: 100,
              xAxisIndex: isSplit ? [0, 1] : 0,
            },
            {
              type: 'slider',
              start: 0,
              end: 100,
              height: 22,
              bottom: 4,
              xAxisIndex: isSplit ? [0, 1] : 0,
            },
          ],
      series: echartsSeries,
    } as unknown as EChartsOption;
  }, [trend, metric, scale, supplierIds, round, compact, getSupplierLabel, locale, t]);

  if (!trend?.series.length) return null;

  const nameByQuotation = new Map(
    trend.series.map((s) => [
      `${s.documentNumber} · ${getSupplierLabel(s.supplierTenantId)}`,
      s.quotationId,
    ]),
  );

  return (
    <ReactECharts
      key={`${metric}-${scale}-${round}-${supplierIds?.join(',') ?? 'all'}`}
      notMerge
      option={option}
      style={{ height, width: '100%' }}
      opts={{ renderer: 'svg' }}
      onEvents={
        onSeriesClick
          ? {
              click: (params: { seriesName?: string }) => {
                const qid = params.seriesName
                  ? nameByQuotation.get(params.seriesName)
                  : undefined;
                if (qid) onSeriesClick(qid);
              },
            }
          : undefined
      }
    />
  );
}
