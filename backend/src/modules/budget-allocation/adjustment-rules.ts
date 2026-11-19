import { compareMoney } from '../../common/money';
import type { OverspendPolicy } from '../../database/entities/budget-account.entity';

export type AdjustmentKind = 'increase' | 'decrease' | 'transfer';

export function requiresAdjustmentApproval(params: {
  kind: AdjustmentKind;
  amount: string;
  approvalThresholdAmount: string;
}): boolean {
  return compareMoney(params.amount, params.approvalThresholdAmount) > 0;
}

export function canApplyDecrease(params: {
  allocatedAmount: string;
  decreaseAmount: string;
  overspendPolicy: OverspendPolicy;
}): { allowed: boolean; needsApproval: boolean } {
  const after = compareMoney(params.allocatedAmount, params.decreaseAmount);
  if (after >= 0) {
    return { allowed: true, needsApproval: false };
  }
  if (params.overspendPolicy === 'block') {
    return { allowed: false, needsApproval: false };
  }
  if (params.overspendPolicy === 'allow_with_approval') {
    return { allowed: true, needsApproval: true };
  }
  return { allowed: true, needsApproval: false };
}
