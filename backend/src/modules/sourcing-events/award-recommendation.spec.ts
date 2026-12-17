import { computeAwardRecommendations } from './award-recommendation';

const line = (
  id: string,
  eventLineId: string,
  lineTotal: string,
  shippingCost = '0.00',
) => ({
  id,
  sourcingEventLineId: eventLineId,
  unitPrice: '10.00',
  taxAmount: '0.00',
  lineTotal,
  shippingCost,
  quantity: '1',
});

const quote = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  documentNumber: `QT-${id}`,
  supplierTenantId: `sup-${id}`,
  currency: 'VND',
  totalAmount: '100.00',
  leadTimeDays: 5,
  validityDate: '2999-01-01',
  revisionNumber: 1,
  weightedTotal: null as string | null,
  lines: [] as ReturnType<typeof line>[],
  ...over,
});

const eventLines = [
  { id: 'L1', amount: '100.00' },
  { id: 'L2', amount: '100.00' },
];

describe('computeAwardRecommendations', () => {
  it('recommends the cheapest eligible quotation per item and splits suppliers', () => {
    const a = quote('A', {
      totalAmount: '800.00',
      lines: [line('LA1', 'L1', '500.00'), line('LA2', 'L2', '300.00')],
    });
    const b = quote('B', {
      totalAmount: '700.00',
      leadTimeDays: 9,
      lines: [line('LB1', 'L1', '400.00'), line('LB2', 'L2', '300.00')],
    });
    const result = computeAwardRecommendations(eventLines, [a, b], {
      hasEvaluationCriteria: false,
      now: new Date('2026-01-01T00:00:00Z'),
    });
    expect(result.recommendationMethod).toBe('price_fallback');
    expect(result.perItem[0].recommendedQuotationId).toBe('B');
    expect(result.perItem[0].recommendedQuotationLineId).toBe('LB1');
    expect(result.perItem[0].reasons).toContain('LOWEST_EVALUATED_COST');
    // L2 ties on cost (300 = 300) but A has the shorter lead time.
    expect(result.perItem[1].recommendedQuotationId).toBe('A');
    expect(result.perItem[1].reasons).toContain('SHORTER_LEAD_TIME');
    expect(result.bestPerItemTotalAmount).toBe('700.00');
    expect(result.expectedPurchaseOrdersBestPerItem).toBe(2);
    // Single supplier: B total evaluated 700 < A 800.
    expect(result.singleSupplier.recommendedQuotationId).toBe('B');
    expect(result.bestSingleTotalAmount).toBe('700.00');
  });

  it('reports tied suppliers instead of picking by order', () => {
    const a = quote('A', {
      leadTimeDays: 5,
      lines: [line('LA1', 'L1', '100.00'), line('LA2', 'L2', '100.00')],
    });
    const b = quote('B', {
      leadTimeDays: 5,
      lines: [line('LB1', 'L1', '100.00'), line('LB2', 'L2', '100.00')],
    });
    const result = computeAwardRecommendations(eventLines, [a, b], {
      hasEvaluationCriteria: false,
      now: new Date('2026-01-01T00:00:00Z'),
    });
    expect(result.perItem[0].recommendedQuotationId).toBeNull();
    expect(result.perItem[0].tiedQuotationIds).toEqual(['A', 'B']);
    expect(result.singleSupplier.recommendedQuotationId).toBeNull();
    expect(result.singleSupplier.tiedQuotationIds).toEqual(['A', 'B']);
    expect(result.bestPerItemTotalAmount).toBeNull();
  });

  it('excludes expired quotations from recommendations but keeps them visible', () => {
    const cheapExpired = quote('A', {
      validityDate: '2020-01-01',
      lines: [line('LA1', 'L1', '10.00'), line('LA2', 'L2', '10.00')],
    });
    const valid = quote('B', {
      lines: [line('LB1', 'L1', '90.00'), line('LB2', 'L2', '90.00')],
    });
    const result = computeAwardRecommendations(
      eventLines,
      [cheapExpired, valid],
      {
        hasEvaluationCriteria: false,
        now: new Date('2026-01-01T00:00:00Z'),
      },
    );
    expect(result.perItem[0].recommendedQuotationId).toBe('B');
    const expiredAlt = result.perItem[0].alternatives.find(
      (a) => a.quotationId === 'A',
    );
    expect(expiredAlt?.eligible).toBe(false);
    expect(expiredAlt?.blockingReasons).toContain('QUOTATION_EXPIRED');
    expect(result.singleSupplier.recommendedQuotationId).toBe('B');
  });

  it('only full-coverage suppliers can win single-supplier award', () => {
    const partial = quote('A', {
      totalAmount: '10.00',
      lines: [line('LA1', 'L1', '10.00')],
    });
    const full = quote('B', {
      totalAmount: '500.00',
      lines: [line('LB1', 'L1', '250.00'), line('LB2', 'L2', '250.00')],
    });
    const result = computeAwardRecommendations(eventLines, [partial, full], {
      hasEvaluationCriteria: false,
      now: new Date('2026-01-01T00:00:00Z'),
    });
    expect(result.singleSupplier.recommendedQuotationId).toBe('B');
    const partialRank = result.singleSupplier.ranked.find(
      (r) => r.quotationId === 'A',
    );
    expect(partialRank?.fullCoverage).toBe(false);
    expect(partialRank?.priceRank).toBeNull();
    // Per-item best still uses the partial supplier for L1.
    expect(result.perItem[0].recommendedQuotationId).toBe('A');
  });

  it('ranks single supplier by weighted score when criteria evaluation is complete', () => {
    const cheapLowScore = quote('A', {
      totalAmount: '100.00',
      weightedTotal: '40.00',
      lines: [line('LA1', 'L1', '50.00'), line('LA2', 'L2', '50.00')],
    });
    const priceyHighScore = quote('B', {
      totalAmount: '900.00',
      weightedTotal: '95.00',
      lines: [line('LB1', 'L1', '450.00'), line('LB2', 'L2', '450.00')],
    });
    const result = computeAwardRecommendations(
      eventLines,
      [cheapLowScore, priceyHighScore],
      {
        hasEvaluationCriteria: true,
        now: new Date('2026-01-01T00:00:00Z'),
      },
    );
    expect(result.recommendationMethod).toBe('weighted_score');
    expect(result.singleSupplier.recommendedQuotationId).toBe('B');
    expect(result.singleSupplier.reasons).toContain('HIGHEST_WEIGHTED_SCORE');
    // Per-item is cost-based regardless of the single-supplier method.
    expect(result.perItem[0].recommendedQuotationId).toBe('A');
  });

  it('never compares mixed currencies', () => {
    const vnd = quote('A', {
      currency: 'VND',
      lines: [line('LA1', 'L1', '10.00'), line('LA2', 'L2', '10.00')],
    });
    const usd = quote('B', {
      currency: 'USD',
      lines: [line('LB1', 'L1', '10.00'), line('LB2', 'L2', '10.00')],
    });
    const result = computeAwardRecommendations(eventLines, [vnd, usd], {
      hasEvaluationCriteria: false,
      now: new Date('2026-01-01T00:00:00Z'),
    });
    expect(result.comparableTotals).toBe(false);
    expect(result.perItem[0].recommendedQuotationId).toBeNull();
    expect(result.perItem[0].blockingReasons).toContain(
      'CURRENCY_NOT_COMPARABLE',
    );
    expect(result.singleSupplier.recommendedQuotationId).toBeNull();
  });

  it('includes shipping in evaluated cost so expensive freight loses', () => {
    const cheapItemExpensiveShip = quote('A', {
      // Quotation total already includes shipping (300 + 250).
      totalAmount: '550.00',
      lines: [line('LA1', 'L1', '300.00', '250.00')],
    });
    const pricierItemCheapShip = quote('B', {
      totalAmount: '420.00',
      lines: [line('LB1', 'L1', '400.00', '20.00')],
    });
    const result = computeAwardRecommendations(
      [{ id: 'L1', amount: '1000.00' }],
      [cheapItemExpensiveShip, pricierItemCheapShip],
      {
        hasEvaluationCriteria: false,
        now: new Date('2026-01-01T00:00:00Z'),
      },
    );
    // Evaluated: A = 300 + 250 = 550; B = 400 + 20 = 420 → B wins.
    expect(result.perItem[0].recommendedQuotationId).toBe('B');
    const altA = result.perItem[0].alternatives.find(
      (a) => a.quotationId === 'A',
    );
    expect(altA?.shippingCost).toBe('250.00');
    expect(altA?.evaluatedTotalCost).toBe('550.00');
    expect(result.bestPerItemTotalAmount).toBe('420.00');
    const rankedB = result.singleSupplier.ranked.find(
      (r) => r.quotationId === 'B',
    );
    expect(rankedB?.shippingTotalAmount).toBe('20.00');
    expect(rankedB?.totalEvaluatedCost).toBe('420.00');
  });

  it('suggests an automatic price score from the lowest full-coverage total', () => {
    const best = quote('A', {
      totalAmount: '400.00',
      lines: [line('LA1', 'L1', '200.00'), line('LA2', 'L2', '200.00')],
    });
    const other = quote('B', {
      totalAmount: '800.00',
      lines: [line('LB1', 'L1', '400.00'), line('LB2', 'L2', '400.00')],
    });
    const result = computeAwardRecommendations(eventLines, [best, other], {
      hasEvaluationCriteria: true,
      now: new Date('2026-01-01T00:00:00Z'),
    });
    expect(
      result.priceScoreSuggestions.find((s) => s.quotationId === 'A')
        ?.suggestedPriceScore,
    ).toBe('100.00');
    expect(
      result.priceScoreSuggestions.find((s) => s.quotationId === 'B')
        ?.suggestedPriceScore,
    ).toBe('50.00');
  });
});
