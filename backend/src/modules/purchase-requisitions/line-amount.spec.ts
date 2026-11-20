import { resolveLineAmount } from './line-amount';

describe('resolveLineAmount', () => {
  it('accepts amount-only lines', () => {
    expect(resolveLineAmount({ amount: '100.00' })).toBe('100.00');
  });

  it('validates qty × price', () => {
    expect(
      resolveLineAmount({
        amount: '250.00',
        quantity: '10.0000',
        unitPrice: '25.00',
      }),
    ).toBe('250.00');
  });
});
