import type {
  PriceTrend,
  PriceTrendPoint,
  PriceTrendSeries,
} from '../types/sourcing';

export type PriceMetric =
  | 'unit'
  | 'amount'
  | 'shipping'
  | 'total'
  | 'effective'
  | 'split';

export type AnnotatedPoint = PriceTrendPoint & { round: number };

export function annotateRounds(points: PriceTrendPoint[]): AnnotatedPoint[] {
  const sorted = [...points].sort(
    (a, b) => new Date(a.at).getTime() - new Date(b.at).getTime(),
  );
  let round = 0;
  return sorted.map((p) => {
    if (p.kind === 'target') round += 1;
    return { ...p, round };
  });
}

export function pointMetricValue(
  p: PriceTrendPoint,
  qty: number | null,
  metric: PriceMetric,
): number | null {
  const unit = Number(p.unitPrice);
  if (!Number.isFinite(unit)) return null;
  const q = qty != null && Number(qty) > 0 ? Number(qty) : 1;
  const shipping = p.shippingCost != null ? Number(p.shippingCost) : null;
  switch (metric) {
    case 'unit':
      return unit;
    case 'amount':
      return unit * q;
    case 'shipping':
      return shipping;
    case 'total': {
      if (p.totalCost != null) return Number(p.totalCost);
      return unit * q + (shipping ?? 0);
    }
    case 'split':
      return unit;
    case 'effective': {
      const total =
        p.totalCost != null ? Number(p.totalCost) : unit * q + (shipping ?? 0);
      return total / q;
    }
  }
}

export function pointsInRound(
  annotated: AnnotatedPoint[],
  round: number | 'all',
): AnnotatedPoint[] {
  if (round === 'all') return annotated;
  return annotated.filter((p) => p.round === 0 || p.round === round);
}

export function latestActualPoint(
  series: PriceTrendSeries,
  round: number | 'all',
): AnnotatedPoint | null {
  const annotated = pointsInRound(annotateRounds(series.points), round);
  const actual = annotated.filter((p) => p.kind !== 'target');
  return actual[actual.length - 1] ?? null;
}

export function firstQuotedPoint(
  series: PriceTrendSeries,
): AnnotatedPoint | null {
  const annotated = annotateRounds(series.points);
  return annotated.find((p) => p.kind === 'quoted') ?? null;
}

export function agreedPoint(
  series: PriceTrendSeries,
): AnnotatedPoint | null {
  const annotated = annotateRounds(series.points);
  // Buyer accepted the quotation: the agreed price is the accepted
  // quotation's own latest price — not any earlier counter-offer.
  if (series.buyerDecision === 'accepted') {
    const actual = annotated.filter((p) => p.kind !== 'target');
    return actual[actual.length - 1] ?? null;
  }
  // Not yet accepted: only a supplier accepting the buyer target
  // counts as agreed; a counter-offer alone is not an agreement.
  const accepted = annotated.filter((p) => p.kind === 'accepted');
  return accepted[accepted.length - 1] ?? null;
}

export function maxRound(seriesList: PriceTrendSeries[]): number {
  let max = 0;
  for (const s of seriesList) {
    for (const p of annotateRounds(s.points)) {
      if (p.round > max) max = p.round;
    }
  }
  return max;
}

export type CompareRow = {
  series: PriceTrendSeries;
  qty: number | null;
  initialUnit: number | null;
  latestUnit: number | null;
  agreedUnit: number | null;
  itemAmount: number | null;
  shippingCost: number | null;
  effectiveUnit: number | null;
  totalCost: number | null;
  initialTotal: number | null;
  savingAmount: number | null;
  savingPct: number | null;
};

export function buildCompareRows(
  trend: PriceTrend | null,
  supplierIds: string[] | undefined,
  round: number | 'all',
): CompareRow[] {
  if (!trend) return [];
  const qty = trend.quantity != null ? Number(trend.quantity) : null;
  const q = qty != null && qty > 0 ? qty : 1;
  return trend.series
    .filter((s) => !supplierIds?.length || supplierIds.includes(s.quotationId))
    .map((series) => {
      const first = firstQuotedPoint(series);
      const latest = latestActualPoint(series, round);
      const agreed = agreedPoint(series);
      const initialUnit = first ? Number(first.unitPrice) : null;
      const latestUnit = latest ? Number(latest.unitPrice) : null;
      const agreedUnit = agreed ? Number(agreed.unitPrice) : null;
      const itemAmount = latestUnit != null ? latestUnit * q : null;
      const shippingCost = latest?.shippingCost != null ? Number(latest.shippingCost) : null;
      const totalCost =
        latest?.totalCost != null ? Number(latest.totalCost) : itemAmount;
      const initialTotal =
        first?.totalCost != null ? Number(first.totalCost) : null;
      const savingAmount =
        initialTotal != null && totalCost != null
          ? initialTotal - totalCost
          : null;
      return {
        series,
        qty,
        initialUnit,
        latestUnit,
        agreedUnit,
        itemAmount,
        shippingCost,
        effectiveUnit: totalCost != null ? totalCost / q : null,
        totalCost,
        initialTotal,
        savingAmount,
        savingPct:
          savingAmount != null && initialTotal
            ? (savingAmount / initialTotal) * 100
            : null,
      };
    })
    .filter((r) => r.latestUnit != null);
}

export type KpiBest = { row: CompareRow; value: number } | null;

export function computeKpis(rows: CompareRow[]): {
  lowestUnit: KpiBest;
  lowestShipping: KpiBest;
  lowestTotal: KpiBest;
  bestSaving: (KpiBest & { pct: number | null }) | null;
} {
  const pick = (
    get: (r: CompareRow) => number | null,
  ): KpiBest => {
    let best: KpiBest = null;
    for (const row of rows) {
      const v = get(row);
      if (v == null) continue;
      if (!best || v < best.value) best = { row, value: v };
    }
    return best;
  };
  let bestSaving: (KpiBest & { pct: number | null }) | null = null;
  for (const row of rows) {
    if (row.savingAmount == null) continue;
    if (!bestSaving || row.savingAmount > bestSaving.value) {
      bestSaving = { row, value: row.savingAmount, pct: row.savingPct };
    }
  }
  return {
    lowestUnit: pick((r) => r.latestUnit),
    lowestShipping: pick((r) => r.shippingCost),
    lowestTotal: pick((r) => r.totalCost),
    bestSaving,
  };
}

export function formatCompactMoney(
  value: number,
  currency: string,
  locale: 'vi' | 'en',
): string {
  return new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
    style: 'currency',
    currency: currency || 'VND',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}
