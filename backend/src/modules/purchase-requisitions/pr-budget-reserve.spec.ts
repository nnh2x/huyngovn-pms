import {
  aggregateReserveByAccount,
  applyReserveDelta,
  canReserveAmount,
  releaseReserveAmount,
  snapshotFromBalances,
} from './pr-budget-reserve';

describe('pr-budget-reserve', () => {
  it('aggregates line amounts per budget account', () => {
    const map = aggregateReserveByAccount([
      { budgetAccountId: 'a', amount: '10.00' },
      { budgetAccountId: 'a', amount: '5.00' },
      { budgetAccountId: 'b', amount: '3.00' },
    ]);
    expect(map.get('a')).toBe('15.00');
    expect(map.get('b')).toBe('3.00');
  });

  it('blocks reserve when policy is block and insufficient', () => {
    const snap = snapshotFromBalances({
      allocatedAmount: '100.00',
      reservedAmount: '20.00',
      committedAmount: '0.00',
      consumedAmount: '0.00',
    });
    expect(
      canReserveAmount({
        additionalReserve: '80.00',
        snapshot: snap,
        overspendPolicy: 'block',
      }).allowed,
    ).toBe(true);
    expect(
      canReserveAmount({
        additionalReserve: '80.01',
        snapshot: snap,
        overspendPolicy: 'block',
      }).allowed,
    ).toBe(false);
  });

  it('applies and releases reserve deltas', () => {
    expect(applyReserveDelta('100.00', '25.00')).toBe('125.00');
    expect(releaseReserveAmount('125.00', '25.00')).toBe('100.00');
  });
});
