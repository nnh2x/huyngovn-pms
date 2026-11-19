import {
  canApplyDecrease,
  requiresAdjustmentApproval,
} from './adjustment-rules';

describe('adjustment-rules', () => {
  it('requires approval when amount exceeds threshold', () => {
    expect(
      requiresAdjustmentApproval({
        kind: 'increase',
        amount: '1000.01',
        approvalThresholdAmount: '1000.00',
      }),
    ).toBe(true);
    expect(
      requiresAdjustmentApproval({
        kind: 'increase',
        amount: '500.00',
        approvalThresholdAmount: '1000.00',
      }),
    ).toBe(false);
  });

  it('blocks decrease below zero when policy is block', () => {
    expect(
      canApplyDecrease({
        allocatedAmount: '100.00',
        decreaseAmount: '150.00',
        overspendPolicy: 'block',
      }),
    ).toEqual({ allowed: false, needsApproval: false });
  });

  it('allows negative balance only with allow_with_approval', () => {
    expect(
      canApplyDecrease({
        allocatedAmount: '50.00',
        decreaseAmount: '60.00',
        overspendPolicy: 'allow_with_approval',
      }),
    ).toEqual({ allowed: true, needsApproval: true });
  });
});
