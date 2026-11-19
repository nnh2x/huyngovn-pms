import { openCommitmentAmount } from './budget-release';

describe('openCommitmentAmount', () => {
  it('excludes consumed and already released amounts', () => {
    expect(openCommitmentAmount('100.00', '25.00', '15.00')).toBe('60.00');
  });
});
