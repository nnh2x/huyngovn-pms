import { applyCommitBalances, splitCommitAmount } from './po-budget-commit';

describe('po-budget-commit', () => {
  it('transfers reserve and identifies only the excess', () => {
    expect(splitCommitAmount('80.00', '100.00', '30.00')).toEqual({
      reservedApplied: '70.00',
      extraAmount: '10.00',
    });
    expect(applyCommitBalances('70.00', '20.00', '80.00', '70.00')).toEqual({
      reservedAmount: '0.00',
      committedAmount: '100.00',
    });
  });
});
