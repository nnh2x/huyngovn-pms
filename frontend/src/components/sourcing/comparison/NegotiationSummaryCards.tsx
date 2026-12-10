import { Card, Typography } from 'antd';
import { useI18n } from '../../../i18n/LocaleProvider';
import { formatMoney } from '../../../utils/format';
import {
  computeKpis,
  type CompareRow,
} from '../../../utils/negotiationTrend';

type Props = {
  rows: CompareRow[];
  qty: number | null;
  itemLabel: string;
  getSupplierLabel: (supplierTenantId?: string | null) => string;
};

export function NegotiationSummaryCards({
  rows,
  qty,
  itemLabel,
  getSupplierLabel,
}: Props) {
  const { t, locale } = useI18n();
  const kpis = computeKpis(rows);

  const card = (
    label: string,
    value: string | null,
    sub: string | null,
    accent: string,
    valueColor?: string,
  ) => (
    <Card
      size="small"
      variant="borderless"
      style={{
        borderLeft: `3px solid ${accent}`,
        background: 'var(--color-bg-elevated, #fff)',
      }}
    >
      <Typography.Text
        type="secondary"
        style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: 0.4 }}
      >
        {label}
      </Typography.Text>
      <div>
        <Typography.Text
          strong
          style={{ fontSize: 18, color: valueColor }}
        >
          {value ?? '—'}
        </Typography.Text>
      </div>
      {sub ? (
        <div>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {sub}
          </Typography.Text>
        </div>
      ) : null}
    </Card>
  );

  const moneyOf = (row: CompareRow | null | undefined, v: number | null) =>
    row && v != null ? formatMoney(v, row.series.currency, locale) : null;
  const subOf = (row: CompareRow | null | undefined) =>
    row
      ? `${getSupplierLabel(row.series.supplierTenantId)} · ${row.series.documentNumber}`
      : null;

  const savingPctText =
    kpis.bestSaving?.pct != null
      ? `${kpis.bestSaving.pct >= 0 ? '↓' : '↑'} ${Math.abs(kpis.bestSaving.pct).toFixed(1)}%`
      : null;

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: 12,
      }}
    >
      {card(
        t('sourcingDetail.trend.kpiLowestUnit'),
        moneyOf(kpis.lowestUnit?.row, kpis.lowestUnit?.value ?? null),
        subOf(kpis.lowestUnit?.row),
        '#1677ff',
      )}
      {card(
        t('sourcingDetail.trend.kpiLowestShipping'),
        moneyOf(kpis.lowestShipping?.row, kpis.lowestShipping?.value ?? null),
        subOf(kpis.lowestShipping?.row),
        '#fa8c16',
      )}
      {card(
        t('sourcingDetail.trend.kpiLowestTotal'),
        moneyOf(kpis.lowestTotal?.row, kpis.lowestTotal?.value ?? null),
        kpis.lowestTotal?.row
          ? `${subOf(kpis.lowestTotal.row)} · Qty ${qty != null ? Math.trunc(qty) : '—'}`
          : null,
        '#52c41a',
      )}
      {card(
        t('sourcingDetail.trend.kpiSaving'),
        moneyOf(kpis.bestSaving?.row, kpis.bestSaving?.value ?? null),
        kpis.bestSaving?.row
          ? `${subOf(kpis.bestSaving.row)} · ${itemLabel}${
              savingPctText ? ` · ${savingPctText}` : ''
            }`
          : null,
        '#722ed1',
        kpis.bestSaving && kpis.bestSaving.value < 0 ? '#cf1322' : '#389e0d',
      )}
    </div>
  );
}
