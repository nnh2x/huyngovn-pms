import { addMoney, asMoney, compareMoney } from '../../common/money';
import { allSameCurrency } from './quotation-comparison';

/**
 * Deterministic supplier recommendation for award drafting
 * (backend/tasks/rfq_supplier.md §7–§9). Pure function over plain
 * inputs so the ranking/tie-breaking rules are unit-testable without
 * a database. The service layer loads submitted quotations and their
 * lines, then delegates every decision here:
 *
 * - Per item: lowest evaluated line cost among eligible quotations,
 *   tie-broken by lead time, quotation validity, then weighted score.
 *   Still tied after every configured criterion → reported as tied,
 *   never silently picked by id/insertion order.
 * - Single supplier: only quotations covering every event line are
 *   ranked. With a complete weighted evaluation the rank is by
 *   weighted score; otherwise by total evaluated cost (RFQ legacy
 *   events without criteria use the `price_fallback` method and no
 *   weighted score is ever fabricated for them).
 * - Mixed currencies are never compared: recommendations come back
 *   null with a `CURRENCY_NOT_COMPARABLE` blocking reason.
 */

export type RecommendationMethod =
  'lowest_evaluated_cost' | 'weighted_score' | 'price_fallback' | 'manual';

export type RecommendationQuoteLineInput = {
  id: string;
  sourcingEventLineId: string;
  unitPrice: string;
  taxAmount: string;
  /** qty × unit price + tax, excludes delivery fees. */
  lineTotal: string;
  /** Sum of this line's delivery fees; defaults to 0 when absent. */
  shippingCost?: string | null;
  quantity: string | null;
};

export type RecommendationQuoteInput = {
  id: string;
  documentNumber: string;
  supplierTenantId: string;
  currency: string;
  totalAmount: string;
  leadTimeDays: number | null;
  validityDate: string | null;
  revisionNumber: number;
  weightedTotal: string | null;
  lines: RecommendationQuoteLineInput[];
};

export type RecommendationEventLineInput = {
  id: string;
  amount: string;
};

export type RecommendationAlternative = {
  quotationId: string;
  quotationLineId: string;
  documentNumber: string;
  supplierTenantId: string;
  unitPrice: string;
  taxAmount: string;
  shippingCost: string;
  /** lineTotal + shippingCost — the comparable per-item cost. */
  evaluatedTotalCost: string;
  priceRank: number | null;
  priceDifference: string | null;
  priceDifferencePercent: string | null;
  leadTimeDays: number | null;
  weightedTotal: string | null;
  eligible: boolean;
  blockingReasons: string[];
};

export type ItemRecommendation = {
  sourcingEventLineId: string;
  recommendedQuotationId: string | null;
  recommendedQuotationLineId: string | null;
  tiedQuotationIds: string[];
  reasons: string[];
  blockingReasons: string[];
  alternatives: RecommendationAlternative[];
};

export type SingleSupplierRanked = {
  quotationId: string;
  documentNumber: string;
  supplierTenantId: string;
  totalEvaluatedCost: string;
  shippingTotalAmount: string;
  coverageCount: number;
  fullCoverage: boolean;
  leadTimeDays: number | null;
  validityDate: string | null;
  weightedTotal: string | null;
  priceRank: number | null;
  eligible: boolean;
  blockingReasons: string[];
  reasons: string[];
};

export type AwardRecommendations = {
  recommendationMethod: RecommendationMethod;
  comparableTotals: boolean;
  currenciesPresent: string[];
  warnings: string[];
  perItem: ItemRecommendation[];
  singleSupplier: {
    recommendedQuotationId: string | null;
    tiedQuotationIds: string[];
    reasons: string[];
    ranked: SingleSupplierRanked[];
  };
  bestPerItemTotalAmount: string | null;
  bestSingleTotalAmount: string | null;
  expectedPurchaseOrdersBestPerItem: number | null;
  priceScoreSuggestions: {
    quotationId: string;
    suggestedPriceScore: string | null;
  }[];
};

function leadRank(v: number | null): number {
  return v == null ? Number.POSITIVE_INFINITY : v;
}

function validityRank(v: string | null): number {
  // Later validity wins tie-breaks; missing validity sorts last.
  if (!v) return -Infinity;
  const t = Date.parse(v.slice(0, 10));
  return Number.isNaN(t) ? -Infinity : t;
}

function weightedRank(v: string | null): number {
  if (v == null) return -Infinity;
  const n = Number(v);
  return Number.isNaN(n) ? -Infinity : n;
}

function sameNumber(a: number, b: number): boolean {
  return a === b || (Number.isNaN(a) && Number.isNaN(b));
}

function shippingOf(line: RecommendationQuoteLineInput): string {
  return line.shippingCost ? asMoney(line.shippingCost) : '0.00';
}

function evaluatedOf(line: RecommendationQuoteLineInput): string {
  return addMoney(asMoney(line.lineTotal), shippingOf(line));
}

function percentDifference(diff: string, base: string): string | null {
  const baseNum = Number(base);
  if (!Number.isFinite(baseNum) || baseNum === 0) return null;
  const pct = (Number(diff) / baseNum) * 100;
  return Number.isFinite(pct) ? pct.toFixed(2) : null;
}

export function computeAwardRecommendations(
  eventLines: RecommendationEventLineInput[],
  quotes: RecommendationQuoteInput[],
  opts: { hasEvaluationCriteria: boolean; now?: Date },
): AwardRecommendations {
  const today = (opts.now ?? new Date()).toISOString().slice(0, 10);
  const warnings: string[] = [];

  const globalBlocking = (q: RecommendationQuoteInput): string[] => {
    const reasons: string[] = [];
    if (q.validityDate && q.validityDate.slice(0, 10) < today) {
      reasons.push('QUOTATION_EXPIRED');
    }
    return reasons;
  };

  const currencies = quotes.map((q) => q.currency);
  const comparableTotals = allSameCurrency(currencies);

  const lineFor = (
    q: RecommendationQuoteInput,
    eventLineId: string,
  ): RecommendationQuoteLineInput | undefined =>
    q.lines.find((l) => l.sourcingEventLineId === eventLineId);

  const hasCompleteWeightedEvaluation =
    opts.hasEvaluationCriteria &&
    quotes.length > 0 &&
    quotes.every((q) => q.weightedTotal != null);
  if (
    opts.hasEvaluationCriteria &&
    !hasCompleteWeightedEvaluation &&
    quotes.length > 0
  ) {
    warnings.push('EVALUATION_INCOMPLETE');
  }
  if (!comparableTotals) {
    warnings.push('CURRENCY_NOT_COMPARABLE');
  }

  // ---- Per-item recommendation (lowest evaluated cost) ----
  const perItem: ItemRecommendation[] = eventLines.map((eventLine) => {
    const cells = quotes
      .map((quote) => ({ quote, line: lineFor(quote, eventLine.id) }))
      .filter(
        (
          c,
        ): c is {
          quote: RecommendationQuoteInput;
          line: RecommendationQuoteLineInput;
        } => Boolean(c.line),
      );
    const eligibleCells = cells.filter(
      (c) => globalBlocking(c.quote).length === 0,
    );

    let recommendedQuotationId: string | null = null;
    let recommendedQuotationLineId: string | null = null;
    let tiedQuotationIds: string[] = [];
    let reasons: string[] = [];
    let blockingReasons: string[] = [];
    let bestCost: string | null = null;

    if (!comparableTotals && eligibleCells.length > 0) {
      blockingReasons = ['CURRENCY_NOT_COMPARABLE'];
    } else if (eligibleCells.length > 0) {
      const sorted = [...eligibleCells].sort((a, b) => {
        const byCost = compareMoney(evaluatedOf(a.line), evaluatedOf(b.line));
        if (byCost !== 0) return byCost;
        const byLead =
          leadRank(a.quote.leadTimeDays) - leadRank(b.quote.leadTimeDays);
        if (byLead !== 0) return byLead;
        const byValidity =
          validityRank(b.quote.validityDate) -
          validityRank(a.quote.validityDate);
        if (byValidity !== 0) return byValidity;
        return (
          weightedRank(b.quote.weightedTotal) -
          weightedRank(a.quote.weightedTotal)
        );
      });
      const best = sorted[0];
      bestCost = evaluatedOf(best.line);
      const tied = eligibleCells.filter(
        (c) =>
          compareMoney(evaluatedOf(c.line), evaluatedOf(best.line)) === 0 &&
          sameNumber(
            leadRank(c.quote.leadTimeDays),
            leadRank(best.quote.leadTimeDays),
          ) &&
          validityRank(c.quote.validityDate) ===
            validityRank(best.quote.validityDate) &&
          weightedRank(c.quote.weightedTotal) ===
            weightedRank(best.quote.weightedTotal),
      );
      if (tied.length > 1) {
        tiedQuotationIds = tied.map((c) => c.quote.id);
        reasons = ['TIED_SUPPLIERS'];
      } else {
        recommendedQuotationId = best.quote.id;
        recommendedQuotationLineId = best.line.id;
        reasons = ['LOWEST_EVALUATED_COST', 'MEETS_MANDATORY_REQUIREMENTS'];
        const runnerUp = sorted[1];
        if (
          runnerUp &&
          best.quote.leadTimeDays != null &&
          runnerUp.quote.leadTimeDays != null &&
          best.quote.leadTimeDays < runnerUp.quote.leadTimeDays
        ) {
          reasons.push('SHORTER_LEAD_TIME');
        }
        if (
          best.quote.weightedTotal != null &&
          (runnerUp == null ||
            weightedRank(best.quote.weightedTotal) >
              weightedRank(runnerUp.quote.weightedTotal))
        ) {
          reasons.push('HIGHEST_EVALUATION_SCORE');
        }
      }
    }

    const eligibleSortedByCost = [...eligibleCells].sort((a, b) =>
      compareMoney(evaluatedOf(a.line), evaluatedOf(b.line)),
    );
    const rankByQuotation = new Map<string, number>();
    eligibleSortedByCost.forEach((c, idx) => {
      if (comparableTotals) rankByQuotation.set(c.quote.id, idx + 1);
    });

    const alternatives: RecommendationAlternative[] = cells.map((c) => {
      const blocking = globalBlocking(c.quote);
      const evaluated = evaluatedOf(c.line);
      const diff =
        comparableTotals && bestCost != null && blocking.length === 0
          ? asMoney((Number(evaluated) - Number(bestCost)).toFixed(2))
          : null;
      return {
        quotationId: c.quote.id,
        quotationLineId: c.line.id,
        documentNumber: c.quote.documentNumber,
        supplierTenantId: c.quote.supplierTenantId,
        unitPrice: asMoney(c.line.unitPrice),
        taxAmount: asMoney(c.line.taxAmount),
        shippingCost: shippingOf(c.line),
        evaluatedTotalCost: evaluated,
        priceRank: rankByQuotation.get(c.quote.id) ?? null,
        priceDifference: diff,
        priceDifferencePercent:
          diff != null && bestCost != null
            ? percentDifference(diff, bestCost)
            : null,
        leadTimeDays: c.quote.leadTimeDays,
        weightedTotal: c.quote.weightedTotal,
        eligible: blocking.length === 0,
        blockingReasons: blocking,
      };
    });
    alternatives.sort((a, b) => {
      const byCost = compareMoney(a.evaluatedTotalCost, b.evaluatedTotalCost);
      if (byCost !== 0) return byCost;
      return leadRank(a.leadTimeDays) - leadRank(b.leadTimeDays);
    });

    return {
      sourcingEventLineId: eventLine.id,
      recommendedQuotationId,
      recommendedQuotationLineId,
      tiedQuotationIds,
      reasons,
      blockingReasons,
      alternatives,
    };
  });

  // ---- Single-supplier recommendation (full coverage only) ----
  const singleCandidates = quotes
    .map((quote) => {
      const coveredLines = eventLines
        .map((l) => lineFor(quote, l.id))
        .filter((l): l is RecommendationQuoteLineInput => Boolean(l));
      const totalEvaluatedCost = coveredLines.reduce(
        (acc, l) => addMoney(acc, evaluatedOf(l)),
        '0.00',
      );
      const shippingTotalAmount = coveredLines.reduce(
        (acc, l) => addMoney(acc, shippingOf(l)),
        '0.00',
      );
      return {
        quote,
        coverageCount: coveredLines.length,
        totalEvaluatedCost,
        shippingTotalAmount,
      };
    })
    .filter(
      (c) => c.coverageCount === eventLines.length && eventLines.length > 0,
    );

  const useWeighted =
    opts.hasEvaluationCriteria &&
    singleCandidates.length > 0 &&
    singleCandidates.every((c) => c.quote.weightedTotal != null);

  const singleSorted = [...singleCandidates].sort((a, b) => {
    if (useWeighted) {
      const byScore =
        weightedRank(b.quote.weightedTotal) -
        weightedRank(a.quote.weightedTotal);
      if (byScore !== 0) return byScore;
    }
    const byCost = compareMoney(a.totalEvaluatedCost, b.totalEvaluatedCost);
    if (byCost !== 0) return byCost;
    const byLead =
      leadRank(a.quote.leadTimeDays) - leadRank(b.quote.leadTimeDays);
    if (byLead !== 0) return byLead;
    const byValidity =
      validityRank(b.quote.validityDate) - validityRank(a.quote.validityDate);
    if (byValidity !== 0) return byValidity;
    return (
      weightedRank(b.quote.weightedTotal) - weightedRank(a.quote.weightedTotal)
    );
  });

  const eligibleSingle = singleSorted.filter(
    (c) => globalBlocking(c.quote).length === 0,
  );
  let singleRecommendedId: string | null = null;
  let singleTied: string[] = [];
  let singleReasons: string[] = [];
  if (!comparableTotals) {
    singleReasons = [];
  } else if (eligibleSingle.length > 0) {
    const best = eligibleSingle[0];
    const tied = eligibleSingle.filter((c) => {
      if (compareMoney(c.totalEvaluatedCost, best.totalEvaluatedCost) !== 0)
        return false;
      if (
        !sameNumber(
          leadRank(c.quote.leadTimeDays),
          leadRank(best.quote.leadTimeDays),
        )
      )
        return false;
      if (
        validityRank(c.quote.validityDate) !==
        validityRank(best.quote.validityDate)
      )
        return false;
      return (
        weightedRank(c.quote.weightedTotal) ===
        weightedRank(best.quote.weightedTotal)
      );
    });
    if (tied.length > 1) {
      singleTied = tied.map((c) => c.quote.id);
      singleReasons = ['TIED_SUPPLIERS'];
    } else {
      singleRecommendedId = best.quote.id;
      singleReasons = [
        'FULL_COVERAGE',
        useWeighted ? 'HIGHEST_WEIGHTED_SCORE' : 'LOWEST_EVALUATED_COST',
        'MEETS_MANDATORY_REQUIREMENTS',
      ];
      const runnerUp = eligibleSingle[1];
      if (
        runnerUp &&
        best.quote.leadTimeDays != null &&
        runnerUp.quote.leadTimeDays != null &&
        best.quote.leadTimeDays < runnerUp.quote.leadTimeDays
      ) {
        singleReasons.push('SHORTER_LEAD_TIME');
      }
    }
  }

  const ranked: SingleSupplierRanked[] = singleSorted.map((c, idx) => {
    const blocking = globalBlocking(c.quote);
    return {
      quotationId: c.quote.id,
      documentNumber: c.quote.documentNumber,
      supplierTenantId: c.quote.supplierTenantId,
      totalEvaluatedCost: c.totalEvaluatedCost,
      shippingTotalAmount: c.shippingTotalAmount,
      coverageCount: c.coverageCount,
      fullCoverage: true,
      leadTimeDays: c.quote.leadTimeDays,
      validityDate: c.quote.validityDate,
      weightedTotal: c.quote.weightedTotal,
      priceRank: comparableTotals ? idx + 1 : null,
      eligible: blocking.length === 0,
      blockingReasons: blocking,
      reasons:
        singleRecommendedId === c.quote.id
          ? singleReasons
          : c.coverageCount === eventLines.length
            ? ['FULL_COVERAGE']
            : [],
    };
  });
  // Partial-coverage quotations are listed for transparency but never
  // ranked as single-supplier candidates.
  for (const quote of quotes) {
    const covered = eventLines.filter((l) => lineFor(quote, l.id)).length;
    if (covered === eventLines.length && eventLines.length > 0) continue;
    if (singleCandidates.some((c) => c.quote.id === quote.id)) continue;
    const coveredLines = eventLines
      .map((l) => lineFor(quote, l.id))
      .filter((l): l is RecommendationQuoteLineInput => Boolean(l));
    ranked.push({
      quotationId: quote.id,
      documentNumber: quote.documentNumber,
      supplierTenantId: quote.supplierTenantId,
      totalEvaluatedCost: coveredLines.reduce(
        (acc, l) => addMoney(acc, evaluatedOf(l)),
        '0.00',
      ),
      shippingTotalAmount: coveredLines.reduce(
        (acc, l) => addMoney(acc, shippingOf(l)),
        '0.00',
      ),
      coverageCount: covered,
      fullCoverage: false,
      leadTimeDays: quote.leadTimeDays,
      validityDate: quote.validityDate,
      weightedTotal: quote.weightedTotal,
      priceRank: null,
      eligible: globalBlocking(quote).length === 0,
      blockingReasons: globalBlocking(quote),
      reasons: [],
    });
  }

  // ---- Totals / price-score suggestions ----
  const bestPerItemTotalAmount =
    comparableTotals && perItem.every((p) => p.recommendedQuotationId)
      ? perItem.reduce((acc, p) => {
          const alt = p.alternatives.find(
            (a) => a.quotationId === p.recommendedQuotationId,
          );
          return alt ? addMoney(acc, alt.evaluatedTotalCost) : acc;
        }, '0.00')
      : null;

  const bestSingleTotalAmount =
    comparableTotals && eligibleSingle.length > 0
      ? eligibleSingle[0].totalEvaluatedCost
      : null;

  const expectedPurchaseOrdersBestPerItem =
    bestPerItemTotalAmount == null
      ? null
      : new Set(
          perItem
            .map(
              (p) =>
                p.alternatives.find(
                  (a) => a.quotationId === p.recommendedQuotationId,
                )?.supplierTenantId,
            )
            .filter(Boolean),
        ).size;

  const fullCoverageEligibleTotals = singleCandidates
    .filter((c) => globalBlocking(c.quote).length === 0)
    .map((c) => Number(c.quote.totalAmount))
    .filter((n) => Number.isFinite(n) && n > 0);
  const lowestFullCoverageTotal = fullCoverageEligibleTotals.length
    ? Math.min(...fullCoverageEligibleTotals)
    : null;
  const priceScoreSuggestions = quotes.map((quote) => {
    const total = Number(quote.totalAmount);
    const eligibleForScore =
      comparableTotals &&
      lowestFullCoverageTotal != null &&
      total > 0 &&
      eventLines.length > 0 &&
      eventLines.every((l) => lineFor(quote, l.id)) &&
      globalBlocking(quote).length === 0;
    return {
      quotationId: quote.id,
      suggestedPriceScore: eligibleForScore
        ? ((lowestFullCoverageTotal / total) * 100).toFixed(2)
        : null,
    };
  });

  const recommendationMethod: RecommendationMethod = useWeighted
    ? 'weighted_score'
    : opts.hasEvaluationCriteria
      ? 'lowest_evaluated_cost'
      : 'price_fallback';
  void hasCompleteWeightedEvaluation;

  return {
    recommendationMethod,
    comparableTotals,
    currenciesPresent: [...new Set(currencies)],
    warnings,
    perItem,
    singleSupplier: {
      recommendedQuotationId: singleRecommendedId,
      tiedQuotationIds: singleTied,
      reasons: singleReasons,
      ranked,
    },
    bestPerItemTotalAmount,
    bestSingleTotalAmount,
    expectedPurchaseOrdersBestPerItem,
    priceScoreSuggestions,
  };
}
