import { compareMoney } from '../../common/money';
import { openCommitmentAmount } from './budget-release';
import { planPoCommitmentReductionReleases } from './po-budget-release-allocation';

describe('planPoCommitmentReductionReleases', () => {
  it('allocates reduction across open commitment without exceeding eligible', () => {
    const plan = planPoCommitmentReductionReleases(
      [
        {
          id: 'a',
          amount: '500.00',
          consumedAmount: '100.00',
          releasedAmount: '0.00',
        },
        {
          id: 'b',
          amount: '300.00',
          consumedAmount: '0.00',
          releasedAmount: '50.00',
        },
      ],
      '350.00',
    );
    expect(plan).toEqual([{ commitmentId: 'a', amount: '350.00' }]);
    for (const row of plan) {
      const match = [
        {
          id: 'a',
          amount: '500.00',
          consumedAmount: '100.00',
          releasedAmount: '0.00',
        },
        {
          id: 'b',
          amount: '300.00',
          consumedAmount: '0.00',
          releasedAmount: '50.00',
        },
      ].find((c) => c.id === row.commitmentId)!;
      const open = openCommitmentAmount(
        match.amount,
        match.consumedAmount,
        match.releasedAmount,
      );
      expect(compareMoney(row.amount, open)).toBeLessThanOrEqual(0);
    }
  });
});
