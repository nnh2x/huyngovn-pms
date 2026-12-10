import {
  ProcurementAnalysisService,
  type TrendSeriesLike,
} from './procurement-analysis.service';

const service = new ProcurementAnalysisService();
const label = (id: string) => `Supplier-${id}`;

function series(
  overrides: Partial<TrendSeriesLike> & Pick<TrendSeriesLike, 'quotationId'>,
): TrendSeriesLike {
  return {
    documentNumber: `QT-${overrides.quotationId}`,
    supplierTenantId: overrides.quotationId,
    currency: 'VND',
    buyerDecision: null,
    status: 'submitted',
    points: [],
    ...overrides,
  };
}

describe('ProcurementAnalysisService.buildRows', () => {
  it('distinguishes counter-offer from agreed price', () => {
    const s = series({
      quotationId: 'q1',
      points: [
        {
          at: '2027-01-01T00:00:00Z',
          kind: 'quoted',
          roundNumber: 0,
          unitPrice: '100.00',
          shippingCost: '10.00',
          totalCost: '110.00',
        },
        {
          at: '2027-01-02T00:00:00Z',
          kind: 'target',
          roundNumber: 1,
          unitPrice: '90.00',
          shippingCost: '9.00',
          totalCost: '99.00',
        },
        {
          at: '2027-01-02T01:00:00Z',
          kind: 'counter',
          roundNumber: 1,
          unitPrice: '95.00',
          shippingCost: '9.50',
          totalCost: '104.50',
        },
      ],
    });
    const [row] = service.buildRows([s], '1.0000', label);
    expect(row.initialUnit).toBe('100.00');
    expect(row.latestUnit).toBe('95.00');
    expect(row.agreedUnit).toBeNull();
    expect(row.savingAmount).toBe('5.50');
  });

  it('treats accepted target as agreed and buyer-accepted quote latest as agreed', () => {
    const accepted = series({
      quotationId: 'q2',
      points: [
        {
          at: '2027-01-01T00:00:00Z',
          kind: 'quoted',
          roundNumber: 0,
          unitPrice: '100.00',
          shippingCost: '10.00',
          totalCost: '110.00',
        },
        {
          at: '2027-01-02T00:00:00Z',
          kind: 'accepted',
          roundNumber: 1,
          unitPrice: '90.00',
          shippingCost: '9.00',
          totalCost: '99.00',
        },
      ],
    });
    const buyerAccepted = series({
      quotationId: 'q3',
      buyerDecision: 'accepted',
      points: [
        {
          at: '2027-01-01T00:00:00Z',
          kind: 'quoted',
          roundNumber: 0,
          unitPrice: '100.00',
          shippingCost: '10.00',
          totalCost: '110.00',
        },
        {
          at: '2027-01-02T00:00:00Z',
          kind: 'counter',
          roundNumber: 1,
          unitPrice: '96.00',
          shippingCost: '9.00',
          totalCost: '105.00',
        },
      ],
    });
    const rows = service.buildRows([accepted, buyerAccepted], '1', label);
    expect(rows[0].agreedUnit).toBe('90.00');
    expect(rows[1].agreedUnit).toBe('96.00');
  });

  it('never compares totals across currencies in rankings', () => {
    const vnd = series({
      quotationId: 'v',
      currency: 'VND',
      points: [
        {
          at: '2027-01-01T00:00:00Z',
          kind: 'quoted',
          roundNumber: 0,
          unitPrice: '100.00',
          shippingCost: '0.00',
          totalCost: '100.00',
        },
      ],
    });
    const usd = series({
      quotationId: 'u',
      currency: 'USD',
      points: [
        {
          at: '2027-01-01T00:00:00Z',
          kind: 'quoted',
          roundNumber: 0,
          unitPrice: '1.00',
          shippingCost: '0.00',
          totalCost: '1.00',
        },
      ],
    });
    const rows = service.buildRows([vnd, usd], '1', label);
    const ranked = service.rankRows(rows, 'total');
    expect(ranked.map((r) => r.quotationId)).toEqual(['v']);
  });

  it('suggests a deterministic next target capped at market low', () => {
    const cheap = series({
      quotationId: 'cheap',
      points: [
        {
          at: '2027-01-01T00:00:00Z',
          kind: 'quoted',
          roundNumber: 0,
          unitPrice: '80.00',
          shippingCost: '5.00',
          totalCost: '85.00',
        },
      ],
    });
    const pricey = series({
      quotationId: 'pricey',
      points: [
        {
          at: '2027-01-01T00:00:00Z',
          kind: 'quoted',
          roundNumber: 0,
          unitPrice: '100.00',
          shippingCost: '20.00',
          totalCost: '120.00',
        },
      ],
    });
    const rows = service.buildRows([cheap, pricey], '1', label);
    const suggestion = service.suggestTarget(rows, 'pricey');
    expect(suggestion?.suggestedUnit).toBe('80.00');
    expect(suggestion?.suggestedShipping).toBe('5.00');
  });
});

describe('ProcurementAnalysisService.simulateAward', () => {
  const quotations = [
    {
      id: 'a',
      documentNumber: 'QT-A',
      supplierTenantId: 'a',
      currency: 'VND',
      status: 'submitted',
      lines: [
        {
          sourcingEventLineId: 'l1',
          lineTotal: '100.00',
          deliveryFees: [{ feeAmount: '10.00' }],
        },
        {
          sourcingEventLineId: 'l2',
          lineTotal: '200.00',
          deliveryFees: [{ feeAmount: '20.00' }],
        },
      ],
    },
    {
      id: 'b',
      documentNumber: 'QT-B',
      supplierTenantId: 'b',
      currency: 'VND',
      status: 'submitted',
      lines: [
        {
          sourcingEventLineId: 'l1',
          lineTotal: '90.00',
          deliveryFees: [{ feeAmount: '30.00' }],
        },
        {
          sourcingEventLineId: 'l2',
          lineTotal: '210.00',
          deliveryFees: [{ feeAmount: '5.00' }],
        },
      ],
    },
  ];

  it('counts per-line shipping once and finds split cheaper than single', () => {
    const sim = service.simulateAward(quotations, label) as {
      splitTotal: string | null;
      bestSingle: { documentNumber: string; total: string } | null;
      savingSplitVsSingle: string | null;
    };
    // Single: A=330, B=335 -> best A 330. Split: l1 A=110 (B=120), l2 B=215 (A=220) -> 325.
    expect(sim.bestSingle?.documentNumber).toBe('QT-A');
    expect(sim.bestSingle?.total).toBe('330.00');
    expect(sim.splitTotal).toBe('325.00');
    expect(sim.savingSplitVsSingle).toBe('5.00');
  });

  it('excludes incomplete single-supplier options explicitly', () => {
    const partial = [
      ...quotations,
      {
        id: 'c',
        documentNumber: 'QT-C',
        supplierTenantId: 'c',
        currency: 'VND',
        status: 'submitted',
        lines: [
          { sourcingEventLineId: 'l1', lineTotal: '50.00', deliveryFees: [] },
        ],
      },
    ];
    const sim = service.simulateAward(partial, label) as {
      singleSupplierOptions: Array<{ documentNumber: string }>;
      warnings: string[];
    };
    expect(
      sim.singleSupplierOptions.map((o) => o.documentNumber),
    ).not.toContain('QT-C');
    expect(sim.warnings.join(' ')).toContain('QT-C');
  });
});
