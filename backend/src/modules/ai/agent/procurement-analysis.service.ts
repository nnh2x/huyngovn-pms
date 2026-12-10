import { Injectable } from '@nestjs/common';
import {
  addMoney,
  asMoney,
  compareMoney,
  subMoney,
} from '../../../common/money';
import type { AgentDataset } from './agent.types';

/**
 * Deterministic procurement calculations for the AI agent.
 * All money math goes through the backend money helpers
 * (decimal strings, BigInt cents) — the LLM never computes
 * financial figures. Semantics mirror the price-trend API:
 * - per-point shippingCost = this event line's delivery fees
 *   across all its delivery points, counted once;
 * - totalCost = unitPrice x demanded quantity + shippingCost
 *   (provided by the backend trend service, tax excluded);
 * - agreed price = latest actual when the buyer accepted the
 *   quotation, otherwise the latest supplier "accepted target"
 *   event — a counter-offer alone is never an agreed price.
 */

export type TrendPointLike = {
  at: string | Date;
  kind: 'quoted' | 'target' | 'accepted' | 'counter';
  roundNumber?: number | null;
  negotiationId?: string | null;
  responseId?: string | null;
  note?: string | null;
  unitPrice: string;
  shippingCost?: string;
  totalCost?: string;
  versionNumber?: number;
};

export type TrendSeriesLike = {
  quotationId: string;
  documentNumber: string;
  supplierTenantId: string;
  currency: string;
  buyerDecision?: string | null;
  status?: string;
  points: TrendPointLike[];
};

export type SupplierPriceRow = {
  quotationId: string;
  documentNumber: string;
  supplierTenantId: string;
  supplierLabel: string;
  currency: string;
  buyerDecision: string | null;
  initialUnit: string | null;
  latestUnit: string | null;
  agreedUnit: string | null;
  itemAmount: string | null;
  shippingCost: string | null;
  totalCost: string | null;
  initialTotal: string | null;
  agreedTotal: string | null;
  effectiveUnit: string | null;
  savingAmount: string | null;
  savingPct: number | null;
  roundsPresent: number[];
  missingRounds: number[];
};

export type SupplierBehaviorRow = {
  quotationId: string;
  documentNumber: string;
  supplierLabel: string;
  currency: string;
  roundsAnalyzed: number;
  responses: number;
  acceptedCount: number;
  counterCount: number;
  acceptanceRate: number | null;
  avgCounterPremiumPct: number | null;
  avgConcessionPct: number | null;
  lastConcession: string | null;
  estimatedFloorUnit: string | null;
  estimatedFloorTotal: string | null;
  floorConfidence: 'low' | 'medium' | 'high';
  headroomPct: number | null;
  lastResponseKind: 'accepted' | 'counter' | null;
  pendingResponse: boolean;
  suggestedNextOffer: string | null;
  /** Deterministic strategy verdict derived from headroom,
   * acceptance pattern and pending state. */
  strategy:
    | 'wait_for_response'
    | 'lock_terms_stop_pushing'
    | 'direct_target_offer'
    | 'counter_the_premium'
    | 'keep_pushing_gradually'
    | 'no_data';
};

export type LeverageInfo = {
  currency: string | null;
  cheapest: SupplierPriceRow | null;
  secondCheapest: SupplierPriceRow | null;
  competitiveWithin5Pct: number;
  spreadPct: number | null;
};

export type ScoredCandidate = SupplierPriceRow & {
  costScore: number;
  evaluationScore: number | null;
  savingScore: number | null;
  leadTimeScore: number | null;
  totalScore: number;
  weightedTotal: string | null;
  leadTimeDays: number | null;
};

export type PriceAnomaly = {
  quotationId: string;
  documentNumber: string;
  kind:
    | 'price_increase'
    | 'shipping_spike'
    | 'no_saving'
    | 'zero_price'
    | 'missing_rounds'
    | 'wide_gap_to_target';
  round?: number;
  detail: string;
};

const num = (v: string | undefined | null): number | null => {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const byTime = (a: TrendPointLike, b: TrendPointLike) =>
  new Date(a.at).getTime() - new Date(b.at).getTime();

export function latestActual(series: TrendSeriesLike): TrendPointLike | null {
  const actual = [...series.points]
    .filter((p) => p.kind !== 'target')
    .sort(byTime);
  return actual[actual.length - 1] ?? null;
}

export function agreedPointOf(series: TrendSeriesLike): TrendPointLike | null {
  const sorted = [...series.points].sort(byTime);
  if (series.buyerDecision === 'accepted') {
    const actual = sorted.filter((p) => p.kind !== 'target');
    return actual[actual.length - 1] ?? null;
  }
  const accepted = sorted.filter((p) => p.kind === 'accepted');
  return accepted[accepted.length - 1] ?? null;
}

@Injectable()
export class ProcurementAnalysisService {
  buildRows(
    seriesList: TrendSeriesLike[],
    quantity: string | null,
    labelOf: (tenantId: string) => string,
  ): SupplierPriceRow[] {
    return seriesList.map((series) => {
      const sorted = [...series.points].sort(byTime);
      const initial =
        sorted.find((p) => p.kind === 'quoted') ??
        sorted.find((p) => p.kind !== 'target') ??
        null;
      const latest = latestActual(series);
      const agreed = agreedPointOf(series);
      const qty = quantity != null ? num(quantity) : null;

      const itemAmount =
        latest && qty != null && latest.unitPrice
          ? asMoney(num(latest.unitPrice)! * qty)
          : null;
      const totalCost = latest?.totalCost ?? null;
      const initialTotal = initial?.totalCost ?? null;
      const savingAmount =
        initialTotal != null && totalCost != null
          ? subMoney(initialTotal, totalCost)
          : null;
      const savingPct =
        savingAmount != null && initialTotal && num(initialTotal)
          ? (num(savingAmount)! / num(initialTotal)!) * 100
          : null;

      const roundsPresent = [
        ...new Set(
          sorted
            .map((p) => p.roundNumber)
            .filter((r): r is number => r != null),
        ),
      ].sort((a, b) => a - b);
      const maxRound = roundsPresent.length
        ? roundsPresent[roundsPresent.length - 1]
        : 0;
      const missingRounds: number[] = [];
      for (let r = 0; r <= maxRound; r += 1) {
        if (!roundsPresent.includes(r)) missingRounds.push(r);
      }

      return {
        quotationId: series.quotationId,
        documentNumber: series.documentNumber,
        supplierTenantId: series.supplierTenantId,
        supplierLabel: labelOf(series.supplierTenantId),
        currency: series.currency,
        buyerDecision: series.buyerDecision ?? null,
        initialUnit: initial?.unitPrice ?? null,
        latestUnit: latest?.unitPrice ?? null,
        agreedUnit: agreed?.unitPrice ?? null,
        itemAmount,
        shippingCost: latest?.shippingCost ?? null,
        totalCost,
        initialTotal,
        agreedTotal: agreed?.totalCost ?? null,
        effectiveUnit:
          totalCost != null && qty ? asMoney(num(totalCost)! / qty) : null,
        savingAmount,
        savingPct,
        roundsPresent,
        missingRounds,
      };
    });
  }

  /** Rankings within the dominant currency (the currency of the
   * cheapest valid total); other currencies only rank among
   * themselves — totals are never compared across currencies. */
  rankRows(rows: SupplierPriceRow[], metric: 'unit' | 'shipping' | 'total') {
    const key =
      metric === 'unit'
        ? 'latestUnit'
        : metric === 'shipping'
          ? 'shippingCost'
          : 'totalCost';
    const valid = rows.filter((r) => r[key as keyof SupplierPriceRow] != null);
    // Dominant currency = the most frequent one among valid rows
    // (ties keep the first-seen currency). Cross-currency totals
    // are never compared numerically.
    const counts = new Map<string, number>();
    for (const r of valid)
      counts.set(r.currency, (counts.get(r.currency) ?? 0) + 1);
    let currency: string | undefined;
    let bestCount = -1;
    for (const r of valid) {
      const c = counts.get(r.currency) ?? 0;
      if (c > bestCount) {
        bestCount = c;
        currency = r.currency;
      }
    }
    const inCurrency = currency
      ? valid.filter((r) => r.currency === currency)
      : valid;
    return inCurrency.sort((a, b) =>
      compareMoney(
        String(a[key as keyof SupplierPriceRow]),
        String(b[key as keyof SupplierPriceRow]),
      ),
    );
  }

  detectAnomalies(
    seriesList: TrendSeriesLike[],
    rows: SupplierPriceRow[],
  ): PriceAnomaly[] {
    const anomalies: PriceAnomaly[] = [];
    const rowById = new Map(rows.map((r) => [r.quotationId, r]));
    for (const series of seriesList) {
      const row = rowById.get(series.quotationId);
      const doc = series.documentNumber;
      const sorted = [...series.points].sort(byTime);

      const byRound = new Map<number, TrendPointLike>();
      for (const p of sorted) {
        if (p.kind !== 'target' && p.roundNumber != null) {
          byRound.set(p.roundNumber, p);
        }
      }
      const rounds = [...byRound.keys()].sort((a, b) => a - b);
      for (let i = 1; i < rounds.length; i += 1) {
        const prev = byRound.get(rounds[i - 1])!;
        const cur = byRound.get(rounds[i])!;
        const pu = num(prev.unitPrice);
        const cu = num(cur.unitPrice);
        if (pu != null && cu != null && pu > 0 && cu > pu) {
          anomalies.push({
            quotationId: series.quotationId,
            documentNumber: doc,
            kind: 'price_increase',
            round: rounds[i],
            detail: `Unit price increased at round ${rounds[i]}: ${prev.unitPrice} -> ${cur.unitPrice}`,
          });
        }
        const ps = num(prev.shippingCost);
        const cs = num(cur.shippingCost);
        if (ps != null && cs != null && ps > 0 && cs > ps * 1.2) {
          anomalies.push({
            quotationId: series.quotationId,
            documentNumber: doc,
            kind: 'shipping_spike',
            round: rounds[i],
            detail: `Shipping cost rose >20% at round ${rounds[i]}: ${prev.shippingCost} -> ${cur.shippingCost}`,
          });
        }
      }

      if (row) {
        if (row.savingAmount != null && num(row.savingAmount)! < 0) {
          anomalies.push({
            quotationId: series.quotationId,
            documentNumber: doc,
            kind: 'no_saving',
            detail: `Latest total cost is higher than the initial quote (saving ${row.savingAmount})`,
          });
        }
        if (row.missingRounds.length > 0) {
          anomalies.push({
            quotationId: series.quotationId,
            documentNumber: doc,
            kind: 'missing_rounds',
            detail: `No backend round data for rounds: ${row.missingRounds.join(', ')}`,
          });
        }
        if (row.latestUnit === '0.00' || row.latestUnit === '0') {
          anomalies.push({
            quotationId: series.quotationId,
            documentNumber: doc,
            kind: 'zero_price',
            detail:
              'Latest unit price is zero — verify data quality before comparing',
          });
        }
        const latestTarget = [...sorted]
          .filter((p) => p.kind === 'target')
          .sort(byTime)
          .at(-1);
        const latestUnit = num(row.latestUnit);
        const targetUnit = num(latestTarget?.unitPrice);
        if (
          latestTarget &&
          latestUnit != null &&
          targetUnit != null &&
          latestUnit > 0 &&
          targetUnit < latestUnit * 0.7
        ) {
          anomalies.push({
            quotationId: series.quotationId,
            documentNumber: doc,
            kind: 'wide_gap_to_target',
            round: latestTarget.roundNumber ?? undefined,
            detail: `Latest buyer offer (${latestTarget.unitPrice}) is >30% below the supplier's latest price (${row.latestUnit})`,
          });
        }
      }
    }
    return anomalies;
  }

  /**
   * Per-supplier negotiation behavior: acceptance rate, typical
   * counter premium over the buyer offer, concession sizes per
   * round, and a geometric-decay estimate of the supplier's price
   * floor. This is what turns a ranking into a negotiation
   * strategy: suppliers who always counter at target x 1.02 should
   * be offered desired/1.02; suppliers near their floor should
   * not be pushed further.
   */
  buildBehavior(
    seriesList: TrendSeriesLike[],
    quantity: string | null,
    labelOf: (tenantId: string) => string,
  ): SupplierBehaviorRow[] {
    const qty = quantity != null ? num(quantity) : null;
    return seriesList.map((series) => {
      const sorted = [...series.points].sort(byTime);
      const byRound = new Map<
        number,
        {
          offer?: TrendPointLike;
          response?: TrendPointLike;
          price?: TrendPointLike;
        }
      >();
      for (const p of sorted) {
        if (p.roundNumber == null) continue;
        const bucket = byRound.get(p.roundNumber) ?? {};
        if (p.kind === 'target') bucket.offer = p;
        else {
          bucket.price = p;
          if (p.kind === 'accepted' || p.kind === 'counter') {
            bucket.response = p;
          }
        }
        byRound.set(p.roundNumber, bucket);
      }
      const rounds = [...byRound.keys()].sort((a, b) => a - b);
      const prices: Array<{
        round: number;
        unit: number;
        point: TrendPointLike;
      }> = [];
      for (const r of rounds) {
        const price = byRound.get(r)?.price;
        const unit = price ? num(price.unitPrice) : null;
        if (price && unit != null)
          prices.push({ round: r, unit, point: price });
      }
      const responses: TrendPointLike[] = [];
      const premiums: number[] = [];
      let acceptedCount = 0;
      let counterCount = 0;
      for (const r of rounds) {
        const bucket = byRound.get(r);
        const resp = bucket?.response;
        if (!resp) continue;
        responses.push(resp);
        if (resp.kind === 'accepted') acceptedCount += 1;
        if (resp.kind === 'counter') {
          counterCount += 1;
          const target = num(bucket?.offer?.unitPrice);
          const counter = num(resp.unitPrice);
          if (target && counter && target > 0) {
            premiums.push(((counter - target) / target) * 100);
          }
        }
      }
      const concessions: number[] = [];
      const concessionPcts: number[] = [];
      for (let i = 1; i < prices.length; i += 1) {
        const drop = prices[i - 1].unit - prices[i].unit;
        if (drop > 0) concessions.push(drop);
        if (prices[i - 1].unit > 0) {
          concessionPcts.push((drop / prices[i - 1].unit) * 100);
        }
      }
      const avg = (xs: number[]) =>
        xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;

      // Geometric decay floor: remaining drops shrink by ratio r.
      let floorUnit: number | null = null;
      let confidence: SupplierBehaviorRow['floorConfidence'] = 'low';
      const last = prices[prices.length - 1];
      if (last) {
        const positiveDrops = concessions.slice(-4);
        if (positiveDrops.length >= 2) {
          const ratios: number[] = [];
          for (let i = 1; i < positiveDrops.length; i += 1) {
            if (positiveDrops[i - 1] > 0) {
              ratios.push(positiveDrops[i] / positiveDrops[i - 1]);
            }
          }
          const r = Math.min(0.9, Math.max(0.1, avg(ratios) ?? 0.5));
          const lastDrop = positiveDrops[positiveDrops.length - 1];
          floorUnit = Math.max(0, last.unit - (lastDrop * r) / (1 - r));
          confidence =
            positiveDrops.length >= 4 && rounds.length >= 8
              ? 'high'
              : positiveDrops.length >= 3
                ? 'medium'
                : 'low';
        } else {
          floorUnit = last.unit;
        }
      }

      const latest = latestActual(series);
      const latestUnit = num(latest?.unitPrice);
      const headroomPct =
        floorUnit != null && latestUnit && latestUnit > 0
          ? Math.max(0, ((latestUnit - floorUnit) / latestUnit) * 100)
          : null;
      const floorTotal =
        floorUnit != null && latest && qty
          ? (() => {
              const latestTotal = num(latest.totalCost);
              const latestU = num(latest.unitPrice);
              return latestTotal != null && latestU != null
                ? asMoney(latestTotal - (latestU - floorUnit) * qty)
                : null;
            })()
          : null;

      // Pattern-based next offer:
      // - desired = just above estimated floor (or -3% when no floor model)
      // - habitual counters: offer desired/(1+premium) so the expected
      //   counter lands near desired; habitual accepters: offer desired.
      const avgPremium = avg(premiums);
      let suggestedNextOffer: string | null = null;
      if (latestUnit != null) {
        const desired =
          floorUnit != null && confidence !== 'low'
            ? floorUnit * 1.02
            : latestUnit * 0.97;
        let offer = desired;
        if (counterCount > 0 && avgPremium != null) {
          offer = desired / (1 + avgPremium / 100);
        }
        suggestedNextOffer = asMoney(Math.min(offer, latestUnit * 0.995));
      }

      const maxOfferRound = Math.max(
        -1,
        ...rounds.filter((r) => byRound.get(r)?.offer).map((r) => r),
      );
      const maxResponseRound = Math.max(
        -1,
        ...rounds.filter((r) => byRound.get(r)?.response).map((r) => r),
      );

      return {
        quotationId: series.quotationId,
        documentNumber: series.documentNumber,
        supplierLabel: labelOf(series.supplierTenantId),
        currency: series.currency,
        roundsAnalyzed: rounds.length ? rounds[rounds.length - 1] : 0,
        responses: responses.length,
        acceptedCount,
        counterCount,
        acceptanceRate:
          responses.length > 0
            ? Math.round((acceptedCount / responses.length) * 1000) / 10
            : null,
        avgCounterPremiumPct:
          avgPremium != null ? Math.round(avgPremium * 10) / 10 : null,
        avgConcessionPct: (() => {
          const v = avg(concessionPcts);
          return v != null ? Math.round(v * 100) / 100 : null;
        })(),
        lastConcession:
          concessions.length > 0
            ? asMoney(concessions[concessions.length - 1])
            : null,
        estimatedFloorUnit: floorUnit != null ? asMoney(floorUnit) : null,
        estimatedFloorTotal: floorTotal,
        floorConfidence: confidence,
        headroomPct:
          headroomPct != null ? Math.round(headroomPct * 10) / 10 : null,
        lastResponseKind:
          (responses[responses.length - 1]?.kind as
            'accepted' | 'counter' | undefined) ?? null,
        pendingResponse: maxOfferRound > maxResponseRound,
        suggestedNextOffer,
        strategy: !prices.length
          ? 'no_data'
          : maxOfferRound > maxResponseRound
            ? 'wait_for_response'
            : headroomPct != null && headroomPct <= 3
              ? 'lock_terms_stop_pushing'
              : counterCount > 0 && avgPremium != null
                ? 'counter_the_premium'
                : acceptedCount > 0 &&
                    responses.length > 0 &&
                    acceptedCount / responses.length >= 0.7
                  ? 'direct_target_offer'
                  : 'keep_pushing_gradually',
      };
    });
  }

  /** Competitive leverage for one item: how many suppliers cluster
   * near the cheapest total (the buyer's BATNA strength). */
  leverage(rows: SupplierPriceRow[]): LeverageInfo {
    const ranked = this.rankRows(rows, 'total');
    const cheapest = ranked[0] ?? null;
    const cheapestTotal = num(cheapest?.totalCost);
    let within5 = 0;
    if (cheapestTotal && cheapestTotal > 0) {
      within5 = ranked.filter((r) => {
        const t = num(r.totalCost);
        return t != null && t <= cheapestTotal * 1.05;
      }).length;
    }
    const medianTotal = (() => {
      const totals = ranked
        .map((r) => num(r.totalCost))
        .filter((t): t is number => t != null)
        .sort((a, b) => a - b);
      return totals.length ? totals[Math.floor(totals.length / 2)] : null;
    })();
    return {
      currency: cheapest?.currency ?? null,
      cheapest,
      secondCheapest: ranked[1] ?? null,
      competitiveWithin5Pct: within5,
      spreadPct:
        cheapestTotal && medianTotal && cheapestTotal > 0
          ? Math.round((medianTotal / cheapestTotal - 1) * 100 * 10) / 10
          : null,
    };
  }

  /**
   * Transparent multi-criteria scoring for award recommendation.
   * Weights: total cost 55, evaluation 20, negotiated saving 15,
   * lead time 10 — renormalized over components that have data.
   * Component scores are returned so the rationale is auditable.
   */
  scoreCandidates(
    rows: SupplierPriceRow[],
    extras: Map<
      string,
      { weightedTotal?: number | null; leadTimeDays?: number | null }
    >,
  ): ScoredCandidate[] {
    const ranked = this.rankRows(rows, 'total');
    if (!ranked.length) return [];
    const cheapestTotal = num(ranked[0].totalCost) ?? 0;
    const savings = ranked
      .map((r) => r.savingPct)
      .filter((v): v is number => v != null);
    const maxSaving = savings.length ? Math.max(...savings) : null;
    const leads = ranked
      .map((r) => extras.get(r.quotationId)?.leadTimeDays ?? null)
      .filter((v): v is number => v != null && v > 0);
    const minLead = leads.length ? Math.min(...leads) : null;

    return ranked
      .map((row) => {
        const total = num(row.totalCost) ?? 0;
        const costScore =
          total > 0 && cheapestTotal > 0
            ? Math.round((cheapestTotal / total) * 1000) / 10
            : 0;
        const weighted = extras.get(row.quotationId)?.weightedTotal ?? null;
        const lead = extras.get(row.quotationId)?.leadTimeDays ?? null;
        const savingScore =
          row.savingPct != null && maxSaving != null && maxSaving > 0
            ? Math.round((Math.max(0, row.savingPct) / maxSaving) * 1000) / 10
            : null;
        const leadScore =
          lead != null && lead > 0 && minLead
            ? Math.round((minLead / lead) * 1000) / 10
            : null;

        let weightSum = 55;
        let score = costScore * 55;
        if (weighted != null) {
          weightSum += 20;
          score += weighted * 20;
        }
        if (savingScore != null) {
          weightSum += 15;
          score += savingScore * 15;
        }
        if (leadScore != null) {
          weightSum += 10;
          score += leadScore * 10;
        }
        return {
          ...row,
          costScore,
          evaluationScore: weighted,
          savingScore,
          leadTimeScore: leadScore,
          totalScore: Math.round((score / weightSum) * 10) / 10,
          weightedTotal: weighted != null ? String(weighted) : null,
          leadTimeDays: lead,
        };
      })
      .sort((a, b) => b.totalScore - a.totalScore);
  }

  /** Deterministic next-round suggestion (heuristic, not an official
   * price): undercut the supplier's latest price slightly while
   * respecting the cheapest current offer on the market. */
  suggestTarget(
    rows: SupplierPriceRow[],
    quotationId: string,
    behavior?: SupplierBehaviorRow,
  ): {
    quotationId: string;
    documentNumber: string;
    currency: string;
    suggestedUnit: string | null;
    suggestedShipping: string | null;
    rationale: string[];
    options: Array<{
      label: 'anchor_competitor' | 'balanced' | 'pattern_based';
      unit: string | null;
      shipping: string | null;
      rationale: string;
    }>;
    behavior: SupplierBehaviorRow | null;
  } | null {
    const target = rows.find((r) => r.quotationId === quotationId);
    if (!target) return null;
    const sameCurrency = rows.filter((r) => r.currency === target.currency);
    const cheapestUnit = this.rankRows(sameCurrency, 'unit')[0];
    const cheapestShip = this.rankRows(sameCurrency, 'shipping')[0];
    const rationale: string[] = [];

    const round100 = (v: number) =>
      v >= 1000 ? asMoney(Math.round(v / 100) * 100) : asMoney(v);
    let suggestedUnit: string | null = null;
    const latestUnit = num(target.latestUnit);
    if (latestUnit != null) {
      const ownCut = round100(latestUnit * 0.97);
      const market = num(cheapestUnit?.latestUnit ?? null);
      suggestedUnit =
        market != null && target.quotationId !== cheapestUnit?.quotationId
          ? asMoney(Math.min(Number(ownCut), market))
          : ownCut;
      rationale.push(
        target.quotationId === cheapestUnit?.quotationId
          ? `This supplier already holds the lowest unit price (${cheapestUnit.latestUnit}); suggest a further 3% reduction for the next round.`
          : `Market-lowest unit price is ${cheapestUnit?.latestUnit} (${cheapestUnit?.documentNumber}); offering it (or 3% below own latest, whichever is lower) keeps pressure on.`,
      );
    }

    let suggestedShipping: string | null = null;
    const latestShip = num(target.shippingCost);
    if (latestShip != null && latestShip > 0) {
      const ownCut = round100(latestShip * 0.9);
      const market = num(cheapestShip?.shippingCost ?? null);
      suggestedShipping =
        market != null && target.quotationId !== cheapestShip?.quotationId
          ? asMoney(Math.min(Number(ownCut), market))
          : ownCut;
      rationale.push(
        "Shipping suggestion applies the same 10% cut / market-low logic to this line's total delivery fees.",
      );
    }
    if (!rationale.length) {
      rationale.push(
        'Insufficient price data to suggest a target — collect at least the initial and latest supplier prices first.',
      );
    }

    const options: Array<{
      label: 'anchor_competitor' | 'balanced' | 'pattern_based';
      unit: string | null;
      shipping: string | null;
      rationale: string;
    }> = [];
    if (latestUnit != null) {
      const others = sameCurrency.filter(
        (r) => r.quotationId !== target.quotationId,
      );
      const cheapestOtherUnit = this.rankRows(others, 'unit')[0];
      const cheapestOtherShip = this.rankRows(others, 'shipping')[0];
      options.push({
        label: 'anchor_competitor',
        unit: cheapestOtherUnit?.latestUnit ?? null,
        shipping: cheapestOtherShip?.shippingCost ?? null,
        rationale: cheapestOtherUnit
          ? `Anchor on the best competing offer: ${cheapestOtherUnit.documentNumber} at unit ${cheapestOtherUnit.latestUnit} (shipping ${cheapestOtherShip?.shippingCost ?? 'n/a'}). Use it explicitly as leverage — this supplier must beat a real alternative, not an abstract discount.`
          : 'No competing supplier offer to anchor on; leverage is weak, so anchor only on this supplier concession history.',
      });
      options.push({
        label: 'balanced',
        unit: suggestedUnit,
        shipping: suggestedShipping,
        rationale:
          'Balanced cut: about 3% under the latest unit price (capped at the market low) and 10% under latest shipping for this line.',
      });
      if (behavior) {
        options.push({
          label: 'pattern_based',
          unit: behavior.suggestedNextOffer,
          shipping: suggestedShipping,
          rationale: `Derived from this supplier's observed behavior over ${behavior.roundsAnalyzed} rounds: acceptance rate ${behavior.acceptanceRate ?? 'n/a'}%, average counter premium ${behavior.avgCounterPremiumPct ?? 'n/a'}% over buyer offers, estimated floor ${behavior.estimatedFloorUnit ?? 'n/a'} (confidence ${behavior.floorConfidence}, headroom ${behavior.headroomPct ?? 'n/a'}%).${
            behavior.pendingResponse
              ? ' A buyer offer is still awaiting their response — do not stack another round yet.'
              : ''
          }`,
        });
        if (behavior.headroomPct != null && behavior.headroomPct <= 2) {
          rationale.push(
            `Supplier is within ~2% of its estimated floor (${behavior.estimatedFloorUnit}); further unit-price pressure has low expected yield — recommend locking terms or shifting focus to shipping/lead time instead.`,
          );
        }
        if (behavior.acceptanceRate != null && behavior.acceptanceRate >= 70) {
          rationale.push(
            `Supplier accepted ${behavior.acceptanceRate}% of buyer targets — direct target offers work; use the pattern-based offer rather than asking for a generic discount.`,
          );
        }
      }
    }

    return {
      quotationId: target.quotationId,
      documentNumber: target.documentNumber,
      currency: target.currency,
      suggestedUnit,
      suggestedShipping,
      rationale,
      options,
      behavior: behavior ?? null,
    };
  }

  /**
   * Award simulation from fully-loaded quotation details.
   * Per-line cost = stored lineTotal (ex-shipping) + this line's
   * delivery fees. Strategies: cheapest supplier for every line
   * (single) vs cheapest supplier independently per line (split).
   * Mixed currencies are never summed together.
   */
  simulateAward(
    quotations: Array<{
      id: string;
      documentNumber: string;
      supplierTenantId: string;
      currency: string;
      status: string;
      lines: Array<{
        sourcingEventLineId: string;
        lineTotal: string;
        deliveryFees?: Array<{ feeAmount: string }>;
      }>;
    }>,
    labelOf: (tenantId: string) => string,
    lineLabelOf?: (sourcingEventLineId: string) => string,
  ): Record<string, unknown> {
    const usable = quotations.filter((q) => q.status === 'submitted');
    const currencies = [...new Set(usable.map((q) => q.currency))];
    const warnings: string[] = [];
    if (currencies.length > 1) {
      warnings.push(
        `Quotations use multiple currencies (${currencies.join(', ')}); totals are reported per currency and never summed across currencies.`,
      );
    }
    const lineIds = [
      ...new Set(
        usable.flatMap((q) => q.lines.map((l) => l.sourcingEventLineId)),
      ),
    ];

    const costOf = (
      q: (typeof usable)[number],
      lineId: string,
    ): string | null => {
      const line = q.lines.find((l) => l.sourcingEventLineId === lineId);
      if (!line) return null;
      return (line.deliveryFees ?? []).reduce(
        (acc, f) => addMoney(acc, f.feeAmount),
        asMoney(line.lineTotal),
      );
    };

    const incomplete: string[] = [];
    const singleOptions = usable
      .map((q) => {
        let total = '0.00';
        let complete = true;
        for (const lineId of lineIds) {
          const c = costOf(q, lineId);
          if (c == null) {
            complete = false;
            break;
          }
          total = addMoney(total, c);
        }
        if (!complete) incomplete.push(q.documentNumber);
        return complete
          ? {
              quotationId: q.id,
              documentNumber: q.documentNumber,
              supplierLabel: labelOf(q.supplierTenantId),
              currency: q.currency,
              total,
            }
          : null;
      })
      .filter((o): o is NonNullable<typeof o> => o != null)
      .sort((a, b) =>
        a.currency === b.currency ? compareMoney(a.total, b.total) : 0,
      );

    const cheapestPerLine = lineIds.map((lineId) => {
      const candidates = usable
        .map((q) => {
          const c = costOf(q, lineId);
          return c == null
            ? null
            : {
                quotationId: q.id,
                documentNumber: q.documentNumber,
                supplierLabel: labelOf(q.supplierTenantId),
                currency: q.currency,
                cost: c,
              };
        })
        .filter((c): c is NonNullable<typeof c> => c != null)
        .sort((a, b) => compareMoney(a.cost, b.cost));
      return {
        sourcingEventLineId: lineId,
        label: lineLabelOf?.(lineId) ?? lineId,
        cheapest: candidates[0] ?? null,
      };
    });

    const splitCurrencies = [
      ...new Set(
        cheapestPerLine.map((l) => l.cheapest?.currency).filter(Boolean),
      ),
    ];
    let splitTotal: string | null = null;
    if (splitCurrencies.length === 1) {
      splitTotal = cheapestPerLine.reduce(
        (acc, l) => (l.cheapest ? addMoney(acc, l.cheapest.cost) : acc),
        '0.00',
      );
    }
    const bestSingle = singleOptions[0] ?? null;
    const savingVsSingle =
      splitTotal != null &&
      bestSingle &&
      bestSingle.currency === splitCurrencies[0]
        ? subMoney(bestSingle.total, splitTotal)
        : null;

    if (incomplete.length) {
      warnings.push(
        `Excluded from single-supplier options (missing lines): ${incomplete.join(', ')}`,
      );
    }
    if (!usable.length) {
      warnings.push('No submitted quotations available for simulation.');
    }

    return {
      comparable: currencies.length <= 1,
      currencies,
      singleSupplierOptions: singleOptions,
      cheapestPerLine,
      splitTotal,
      splitCurrency: splitCurrencies[0] ?? null,
      bestSingle,
      savingSplitVsSingle: savingVsSingle,
      warnings,
    };
  }

  summaryLines(rows: SupplierPriceRow[]): string {
    const ranked = this.rankRows(rows, 'total');
    if (!ranked.length) return 'No valid supplier prices.';
    const top = ranked.slice(0, 5);
    return top
      .map(
        (r, i) =>
          `${i + 1}. ${r.documentNumber} [id=${r.quotationId}] (${r.supplierLabel}) total ${r.totalCost} ${r.currency} — unit ${r.latestUnit}, shipping ${r.shippingCost}, saving vs initial ${r.savingAmount ?? 'n/a'} (${r.savingPct != null ? `${r.savingPct.toFixed(1)}%` : 'n/a'})`,
      )
      .join('\n');
  }

  datasetFromRows(rows: SupplierPriceRow[], metric: string): AgentDataset {
    return {
      kind: 'ranking',
      metric,
      currency: rows[0]?.currency,
      rows: rows.map((r) => ({
        quotationId: r.quotationId,
        documentNumber: r.documentNumber,
        supplierLabel: r.supplierLabel,
        currency: r.currency,
        unitPrice: r.latestUnit,
        shippingCost: r.shippingCost,
        totalCost: r.totalCost,
        itemAmount: r.itemAmount,
        savingAmount: r.savingAmount,
        savingPct: r.savingPct,
      })),
    };
  }
}
