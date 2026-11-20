import {
  allSameCurrency,
  lowestLineTotalQuotationId,
  rankByTotalAmountAsc,
} from './quotation-comparison';

describe('quotation-comparison', () => {
  it('picks lowest line total per event line', () => {
    const winner = lowestLineTotalQuotationId([
      {
        quotationId: 'a',
        supplierTenantId: 's1',
        unitPrice: '10.00',
        taxAmount: '0.00',
        subtotalExTax: '10.00',
        lineTotal: '10.00',
        quantity: '1.0000',
      },
      {
        quotationId: 'b',
        supplierTenantId: 's2',
        unitPrice: '8.00',
        taxAmount: '1.00',
        subtotalExTax: '8.00',
        lineTotal: '9.00',
        quantity: '1.0000',
      },
    ]);
    expect(winner).toBe('b');
  });

  it('ranks quotations by ascending total amount', () => {
    const ranks = rankByTotalAmountAsc([
      { quotationId: 'x', totalAmount: '900.00' },
      { quotationId: 'y', totalAmount: '800.00' },
    ]);
    expect(ranks.get('y')).toBe(1);
    expect(ranks.get('x')).toBe(2);
  });

  it('detects mixed currencies', () => {
    expect(allSameCurrency(['VND', 'VND'])).toBe(true);
    expect(allSameCurrency(['VND', 'USD'])).toBe(false);
  });
});
