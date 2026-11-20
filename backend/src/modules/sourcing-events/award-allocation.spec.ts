import {
  assertAllocationsWithinCaps,
  groupPoInputBySupplier,
  totalAwardedAmount,
} from './award-allocation';

describe('award-allocation', () => {
  it('rejects allocation above event line cap', () => {
    expect(() =>
      assertAllocationsWithinCaps(
        [
          {
            sourcingEventLineId: 'line-1',
            awardedAmount: '600.00',
          },
        ],
        [{ sourcingEventLineId: 'line-1', lineAmount: '500.00' }],
      ),
    ).toThrow(/exceeds event line/);
  });

  it('allows split award within cap', () => {
    expect(() =>
      assertAllocationsWithinCaps(
        [
          { sourcingEventLineId: 'line-1', awardedAmount: '300.00' },
          { sourcingEventLineId: 'line-1', awardedAmount: '200.00' },
        ],
        [{ sourcingEventLineId: 'line-1', lineAmount: '500.00' }],
      ),
    ).not.toThrow();
    expect(
      totalAwardedAmount([
        { sourcingEventLineId: 'line-1', awardedAmount: '300.00' },
        { sourcingEventLineId: 'line-1', awardedAmount: '200.00' },
      ]),
    ).toBe('500.00');
  });

  it('groups PO input by supplier', () => {
    const groups = groupPoInputBySupplier([
      {
        supplierTenantId: 's2',
        purchaseRequisitionLineId: 'prl1',
        sourcingEventLineId: 'sel1',
        supplierQuotationId: 'q2',
        supplierQuotationLineId: 'ql2',
        awardedAmount: '100.00',
        unitPrice: '100.00',
        currency: 'VND',
        leadTimeDays: 7,
      },
      {
        supplierTenantId: 's1',
        purchaseRequisitionLineId: 'prl1',
        sourcingEventLineId: 'sel1',
        supplierQuotationId: 'q1',
        supplierQuotationLineId: 'ql1',
        awardedAmount: '200.00',
        unitPrice: '200.00',
        currency: 'VND',
        leadTimeDays: 14,
      },
    ]);
    expect(groups).toHaveLength(2);
    expect(groups[0].supplierTenantId).toBe('s1');
    expect(groups[0].totalAmount).toBe('200.00');
  });
});
