import {
  aggregateRequestedByAccount,
  canReserveAgainstAvailable,
  computeAvailability,
  evaluateLineSufficiency,
} from './compute-availability';

describe('compute-availability', () => {
  it('subtracts reserved and committed from allocated', () => {
    const snap = computeAvailability({
      allocatedAmount: '1000.00',
      reservedAmount: '100.00',
      committedAmount: '200.00',
      consumedAmount: '50.00',
    });
    expect(snap.availableAmount).toBe('700.00');
    expect(snap.consumedAmount).toBe('50.00');
  });

  it('evaluates sufficiency with block policy', () => {
    const snap = computeAvailability({
      allocatedAmount: '100.00',
      reservedAmount: '0.00',
      committedAmount: '0.00',
      consumedAmount: '0.00',
    });
    expect(
      evaluateLineSufficiency({
        requestedAmount: '99.99',
        snapshot: snap,
        overspendPolicy: 'block',
      }).sufficient,
    ).toBe(true);
    expect(
      evaluateLineSufficiency({
        requestedAmount: '100.01',
        snapshot: snap,
        overspendPolicy: 'block',
      }).sufficient,
    ).toBe(false);
  });

  it('aggregates multi-line amounts per account', () => {
    const map = aggregateRequestedByAccount([
      { budgetAccountId: 'a', amount: '10.00' },
      { budgetAccountId: 'a', amount: '5.00' },
    ]);
    expect(map.get('a')).toBe('15.00');
  });

  it('validates reserve totals against available', () => {
    expect(
      canReserveAgainstAvailable({
        totalsByAccount: new Map([['a', '50.00']]),
        availableByAccount: new Map([['a', '100.00']]),
      }),
    ).toBe(true);
    expect(
      canReserveAgainstAvailable({
        totalsByAccount: new Map([['a', '100.01']]),
        availableByAccount: new Map([['a', '100.00']]),
      }),
    ).toBe(false);
  });
});