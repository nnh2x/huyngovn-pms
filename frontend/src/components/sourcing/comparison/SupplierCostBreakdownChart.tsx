import { useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import type { EChartsOption } from 'echarts';
import { useI18n } from '../../../i18n/LocaleProvider';
import type { PriceTrend } from '../../../types/sourcing';
import { formatMoney } from '../../../utils/format';
import {
  buildCompareRows,
  formatCompactMoney,
} from '../../../utils/negotiationTrend';

type Props = {
  trend: PriceTrend | null;
  supplierIds?: string[];
  round: number | 'all';
  getSupplierLabel: (supplierTenantId?: string | null) => string;
};

export function SupplierCostBreakdownChart({
  trend,
  supplierIds,
  round,
  getSupplierLabel,
}: Props) {
  const { t, locale } = useI18n();

  const option = useMemo<EChartsOption>(() => {
    const rows = buildCompareRows(trend, supplierIds, round)
      .filter((r) => r.totalCost != null)
      .sort((a, b) => (a.totalCost ?? 0) - (b.totalCost ?? 0));
    const currency = rows[0]?.series.currency ?? 'VND';
    const categories = rows.map((r) => r.series.documentNumber);
    const toData = (get: (r: (typeof rows)[number]) => number | null) =>
      rows.map((r) => ({
        value: get(r) ?? 0,
        total: r.totalCost,
        itemAmount: r.itemAmount,
        shippingCost: r.shippingCost,
        name: `${r.series.documentNumber} · ${getSupplierLabel(r.series.supplierTenantId)}`,
      }));
    return {
      animation: false,
      legend: {
        top: 0,
        left: 0,
        textStyle: { fontSize: 11 },
        data: [
          t('sourcingDetail.trend.metricAmount'),
          t('sourcingDetail.supplierQuotes.deliveryFeePrice'),
        ],
      },
      grid: { left: 8, right: 120, top: 36, bottom: 8, containLabel: true },
      tooltip: {
        trigger: 'item',
        formatter: (params: unknown) => {
          const p = params as {
            name: string;
            data: {
              total?: number | null;
              itemAmount?: number | null;
              shippingCost?: number | null;
            };
          };
          const d = p.data;
          return `<b>${p.name}</b><br/>
            ${t('sourcingDetail.trend.metricAmount')}: ${d.itemAmount != null ? formatMoney(d.itemAmount, currency, locale) : '—'}<br/>
            ${t('sourcingDetail.supplierQuotes.deliveryFeePrice')}: ${d.shippingCost != null ? formatMoney(d.shippingCost, currency, locale) : '—'}<br/>
            <b>${t('sourcingDetail.trend.modeTotal')}: ${d.total != null ? formatMoney(d.total, currency, locale) : '—'}</b>`;
        },
      },
      xAxis: {
        type: 'value',
        axisLabel: {
          fontSize: 11,
          formatter: (v: number) => formatCompactMoney(v, currency, locale),
        },
        splitLine: { lineStyle: { type: 'dashed', opacity: 0.5 } },
      },
      yAxis: {
        type: 'category',
        data: categories,
        inverse: true,
        axisLabel: { fontSize: 11 },
        axisTick: { show: false },
      },
      series: [
        {
          name: t('sourcingDetail.trend.metricAmount'),
          type: 'bar',
          stack: 'total',
          data: toData((r) => r.itemAmount),
          itemStyle: { color: '#1677ff' },
          barWidth: 18,
        },
        {
          name: t('sourcingDetail.supplierQuotes.deliveryFeePrice'),
          type: 'bar',
          stack: 'total',
          data: toData((r) => r.shippingCost),
          itemStyle: { color: '#fa8c16' },
          barWidth: 18,
          label: {
            show: true,
            position: 'right',
            fontSize: 11,
            formatter: (params: { data?: { total?: number | null } }) =>
              params.data?.total != null
                ? formatMoney(params.data.total, currency, locale)
                : '',
          },
        },
      ],
    } as EChartsOption;
  }, [trend, supplierIds, round, getSupplierLabel, locale, t]);

  const rows = buildCompareRows(trend, supplierIds, round).filter(
    (r) => r.totalCost != null,
  );
  if (!rows.length) return null;

  return (
    <ReactECharts
      option={option}
      style={{ height: Math.max(240, rows.length * 46 + 70), width: '100%' }}
      opts={{ renderer: 'svg' }}
    />
  );
}
