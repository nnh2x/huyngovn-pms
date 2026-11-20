import { computeQuoteLineTotal } from './quote-line-total';

describe('computeQuoteLineTotal', () => {
  it('adds tax', () => {
    expect(
      computeQuoteLineTotal({
        unitPrice: '100.00',
        taxAmount: '10.00',
      }),
    ).toBe('110.00');
  });
});
