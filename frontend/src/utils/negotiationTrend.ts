import type {
  PriceTrend,
  PriceTrendPoint,
  PriceTrendSeries,
} from '../types/sourcing';

/**
 * Canonical price-trend model for the quotation comparison tab.
 *
 * Data is normalized per Supplier (quotation) x Event Line, then per
 * backend-assigned negotiation round, then per event type:
 * - round 0: initial quoted price
 * - round r >= 1: `buyerOffer` (kind 'target'), the supplier response
 *   (`accepted` target or `counter` offer) and the revised quoted
 *   resubmission that followed the response.
 *
 * Rounds come ONLY from `PriceTrendPoint.roundNumber` provided by the
 * backend. Points without a backend round are never assigned one
 * here; they are excluded from the round axis (but still count as
 * chronological facts for initial/latest price lookups). Missing
 * rounds stay missing — values are never carried forward or filled.
 */

export type PriceMetric =
  | 'unit'
  | 'amount'
  | 'shipping'
  | 'total'
  | 'effective'
  | 'split';

/** Colorblind-friendly categorical palette (Okabe-Ito extended).
 * Comparison views show at most 10 suppliers at once by default, so
 * colors stay distinct instead of cycling through near-duplicates. */
export const SUPPLIER_COLORS = [
  '#0072B2',
  '#E69F00',
  '#009E73',
  '#CC79A7',
  '#56B4E9',
  '#D55E00',
  '#000000',
  '#F0E442',
  '#999999',
  '#332288',
] as const;

export function supplierColor(index: number): string {
  const colors = SUPPLIER_COLORS;
  return colors[((index % colors.length) + colors.length) % colors.length];
}

const byTime = (a: PriceTrendPoint, b: PriceTrendPoint) =>
  new Date(a.at).getTime() - new Date(b.at).getTime();

export function firstQuotedPoint(
  series: PriceTrendSeries,
): PriceTrendPoint | null {
  const quoted = series.points
    .filter((p) => p.kind === 'quoted')
    .sort(byTime);
  return quoted[0] ?? null;
}

export function latestActualPoint(
  series: PriceTrendSeries,
  round: number | 'all' = 'all',
): PriceTrendPoint | null {
  const actual = series.points
    .filter(
      (p) =>
        p.kind !== 'target' &&
        (round === 'all' || p.roundNumber === round),
    )
    .sort(byTime);
  return actual[actual.length - 1] ?? null;
}

export function agreedPoint(
  series: PriceTrendSeries,
): PriceTrendPoint | null {
  const annotated = [...series.points].sort(byTime);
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

/** Highest backend-assigned round across the given series (0 if none). */
export function maxRound(seriesList: PriceTrendSeries[]): number {
  let max = 0;
  for (const s of seriesList) {
    for (const p of s.points) {
      if (p.roundNumber != null && p.roundNumber > max) max = p.roundNumber;
    }
  }
  return max;
}

export type RoundEvents = {
  round: number;
  /** All backend points of this round, chronological. */
  events: PriceTrendPoint[];
  /** Buyer's negotiation offer (kind 'target'), when present. */
  buyerOffer?: PriceTrendPoint;
  /** Supplier response kind 'accepted' (accepted the buyer target). */
  accepted?: PriceTrendPoint;
  /** Supplier response kind 'counter' (counter-offer). */
  counter?: PriceTrendPoint;
  /** Supplier's revised quoted resubmission within this round. */
  resubmittedQuote?: PriceTrendPoint;
  /** Latest supplier-owned price event in this round (any of
   * quoted/accepted/counter), i.e. the supplier's price position
   * after this round. Undefined when the supplier has not moved. */
  supplierPrice?: PriceTrendPoint;
};

export type SupplierTrendModel = {
  series: PriceTrendSeries;
  quotationId: string;
  /** Rounds (backend-assigned) this supplier actually has events in. */
  roundsPresent: number[];
  byRound: Map<number, RoundEvents>;
  initial?: PriceTrendPoint;
  latest?: PriceTrendPoint;
  agreed?: PriceTrendPoint;
};

export function buildSupplierModel(
  series: PriceTrendSeries,
): SupplierTrendModel {
  const byRound = new Map<number, RoundEvents>();
  const sorted = [...series.points].sort(byTime);
  for (const p of sorted) {
    if (p.roundNumber == null || !Number.isInteger(p.roundNumber)) continue;
    const bucket = byRound.get(p.roundNumber) ?? {
      round: p.roundNumber,
      events: [] as PriceTrendPoint[],
    };
    bucket.events.push(p);
    if (p.kind === 'target') bucket.buyerOffer = p;
    else if (p.kind === 'accepted') bucket.accepted = p;
    else if (p.kind === 'counter') bucket.counter = p;
    else if (p.kind === 'quoted' && p.roundNumber > 0) {
      bucket.resubmittedQuote = p;
    }
    byRound.set(p.roundNumber, bucket);
  }
  for (const bucket of byRound.values()) {
    const actual = bucket.events.filter((p) => p.kind !== 'target');
    bucket.supplierPrice = actual[actual.length - 1];
  }
  return {
    series,
    quotationId: series.quotationId,
    roundsPresent: [...byRound.keys()].sort((a, b) => a - b),
    byRound,
    initial: firstQuotedPoint(series) ?? undefined,
    latest: latestActualPoint(series, 'all') ?? undefined,
    agreed: agreedPoint(series) ?? undefined,
  };
}

export function buildSupplierModels(
  seriesList: PriceTrendSeries[],
): SupplierTrendModel[] {
  return seriesList.map(buildSupplierModel);
}

/** Union of backend-assigned rounds across models, ascending.
 * Gaps (rounds no supplier has) simply do not appear. */
export function unionRounds(models: SupplierTrendModel[]): number[] {
  const set = new Set<number>();
  for (const m of models) for (const r of m.roundsPresent) set.add(r);
  return [...set].sort((a, b) => a - b);
}

/**
 * Metric value of one point. Shipping cost is this event line's
 * delivery-fee total for the point (backend scope: all delivery
 * points of the line, counted once); Total Cost is provided by the
 * backend as unit x demanded quantity + that shipping — when the
 * backend total is absent and shipping is unknown, the total is
 * unknown too (never silently assumed shipping = 0).
 */
export function pointMetricValue(
  p: PriceTrendPoint | undefined,
  qty: number | null,
  metric: PriceMetric,
): number | null {
  if (!p) return null;
  const hasUnit = p.unitPrice != null && p.unitPrice !== '';
  const unit = hasUnit ? Number(p.unitPrice) : null;
  const q = qty != null && Number(qty) > 0 ? Number(qty) : null;
  const shipping =
    p.shippingCost != null && p.shippingCost !== ''
      ? Number(p.shippingCost)
      : null;
  switch (metric) {
    case 'unit':
    case 'split':
      return unit != null && Number.isFinite(unit) ? unit : null;
    case 'amount':
      return unit != null && q != null ? unit * q : null;
    case 'shipping':
      return shipping != null && Number.isFinite(shipping) ? shipping : null;
    case 'total': {
      if (p.totalCost != null && p.totalCost !== '') {
        const t = Number(p.totalCost);
        return Number.isFinite(t) ? t : null;
      }
      return unit != null && q != null && shipping != null
        ? unit * q + shipping
        : null;
    }
    case 'effective': {
      const total = pointMetricValue(p, qty, 'total');
      return total != null && q != null ? total / q : null;
    }
  }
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

export function compareRowFromModel(
  model: SupplierTrendModel,
  qty: number | null,
  round: number | 'all' = 'all',
): CompareRow {
  const first = model.initial;
  const latest =
    round === 'all'
      ? model.latest
      : model.byRound.get(round)?.supplierPrice;
  const agreed = model.agreed;
  const num = (v: string | undefined | null) =>
    v == null || v === '' ? null : Number(v);
  const initialUnit = num(first?.unitPrice);
  const latestUnit = num(latest?.unitPrice);
  const itemAmount =
    latestUnit != null && qty != null && qty > 0 ? latestUnit * qty : null;
  const shippingCost = num(latest?.shippingCost);
  const totalCost = latest ? pointMetricValue(latest, qty, 'total') : null;
  const initialTotal = first
    ? pointMetricValue(first, qty, 'total')
    : null;
  const savingAmount =
    initialTotal != null && totalCost != null
      ? initialTotal - totalCost
      : null;
  return {
    series: model.series,
    qty,
    initialUnit,
    latestUnit,
    agreedUnit: num(agreed?.unitPrice),
    itemAmount,
    shippingCost: shippingCost != null && Number.isFinite(shippingCost) ? shippingCost : null,
    effectiveUnit:
      totalCost != null && qty != null && qty > 0 ? totalCost / qty : null,
    totalCost,
    initialTotal,
    savingAmount,
    savingPct:
      savingAmount != null && initialTotal
        ? (savingAmount / initialTotal) * 100
        : null,
  };
}

export function buildCompareRows(
  trend: PriceTrend | null,
  supplierIds: string[] | undefined,
  round: number | 'all',
): CompareRow[] {
  if (!trend) return [];
  const qty = trend.quantity != null ? Number(trend.quantity) : null;
  return trend.series
    .filter((s) => !supplierIds?.length || supplierIds.includes(s.quotationId))
    .map((series) => compareRowFromModel(buildSupplierModel(series), qty, round))
    .filter((r) => r.latestUnit != null);
}

/** Quotation ids of the `n` suppliers with the lowest valid total
 * cost (latest actual, this event line). Suppliers without a valid
 * total are ranked last and only included when fewer than `n` valid
 * totals exist. */
export function topQuotationIdsByTotal(
  rows: CompareRow[],
  n: number,
): string[] {
  const sorted = [...rows].sort((a, b) => {
    const av = a.totalCost;
    const bv = b.totalCost;
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    return av - bv;
  });
  return sorted.slice(0, Math.max(0, n)).map((r) => r.series.quotationId);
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
