import {
  allSameCurrency,
  lowestLineTotalQuotationId,
  negotiationRoundsInOrder,
  rankByTotalAmountAsc,
  roundForSubmission,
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

  it('numbers negotiation rounds per quotation in creation order', () => {
    const rounds = negotiationRoundsInOrder([
      { id: 'n2', createdAt: '2027-01-02T00:00:00Z' },
      { id: 'n1', createdAt: '2027-01-01T00:00:00Z' },
    ]);
    expect(rounds.get('n1')).toBe(1);
    expect(rounds.get('n2')).toBe(2);
  });

  it('assigns the initial version to round 0 and resubmissions to their round', () => {
    const negs = [
      {
        id: 'n1',
        createdAt: new Date('2027-01-01T10:00:00Z'),
        responseCreatedAt: new Date('2027-01-01T11:00:00Z'),
      },
      {
        id: 'n2',
        createdAt: new Date('2027-01-02T10:00:00Z'),
        responseCreatedAt: new Date('2027-01-02T11:00:00Z'),
      },
    ];
    expect(
      roundForSubmission(negs, new Date('2027-01-01T09:00:00Z'), true),
    ).toEqual({ roundNumber: 0, negotiationId: null });
    // Resubmission after round 1 response, before round 2 target.
    expect(
      roundForSubmission(negs, new Date('2027-01-01T12:00:00Z'), false),
    ).toEqual({ roundNumber: 1, negotiationId: 'n1' });
    // Resubmission after round 2 response belongs to round 2, even
    // though round 1 also precedes it.
    expect(
      roundForSubmission(negs, new Date('2027-01-03T00:00:00Z'), false),
    ).toEqual({ roundNumber: 2, negotiationId: 'n2' });
    // A non-first submission with no preceding negotiation gets no
    // invented round.
    expect(
      roundForSubmission([], new Date('2027-01-01T09:00:00Z'), false),
    ).toEqual({ roundNumber: null, negotiationId: null });
  });

  it('detects mixed currencies', () => {
    expect(allSameCurrency(['VND', 'VND'])).toBe(true);
    expect(allSameCurrency(['VND', 'USD'])).toBe(false);
  });
});
