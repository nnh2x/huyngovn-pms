import { Typography } from 'antd';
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
    valueColor?: string,
  ) => (
    <div
      style={{
        background: 'var(--color-bg-elevated, #fff)',
        border: '1px solid var(--color-border, #d9d9d9)',
        borderRadius: 8,
        padding: '10px 14px',
      }}
    >
      <Typography.Text
        type="secondary"
        style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.4 }}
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
    </div>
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
      )}
      {card(
        t('sourcingDetail.trend.kpiLowestShipping'),
        moneyOf(kpis.lowestShipping?.row, kpis.lowestShipping?.value ?? null),
        subOf(kpis.lowestShipping?.row),
      )}
      {card(
        t('sourcingDetail.trend.kpiLowestTotal'),
        moneyOf(kpis.lowestTotal?.row, kpis.lowestTotal?.value ?? null),
        kpis.lowestTotal?.row
          ? `${subOf(kpis.lowestTotal.row)} · Qty ${qty != null ? Math.trunc(qty) : '—'}`
          : null,
      )}
      {card(
        t('sourcingDetail.trend.kpiSaving'),
        moneyOf(kpis.bestSaving?.row, kpis.bestSaving?.value ?? null),
        kpis.bestSaving?.row
          ? `${subOf(kpis.bestSaving.row)} · ${itemLabel}${
              savingPctText ? ` · ${savingPctText}` : ''
            }`
          : null,
        kpis.bestSaving && kpis.bestSaving.value < 0 ? '#cf1322' : '#237804',
      )}
    </div>
  );
}
