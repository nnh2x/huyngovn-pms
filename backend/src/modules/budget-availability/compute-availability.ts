import { addMoney, asMoney, compareMoney, subMoney } from '../../common/money';
import type { OverspendPolicy } from '../../database/entities/budget-account.entity';

export type BudgetBucketBalances = {
  allocatedAmount: string;
  reservedAmount: string;
  committedAmount: string;
  consumedAmount: string;
};

export type BudgetAvailabilitySnapshot = BudgetBucketBalances & {
  availableAmount: string;
};

export function computeAvailability(
  balances: BudgetBucketBalances,
): BudgetAvailabilitySnapshot {
  const allocatedAmount = asMoney(balances.allocatedAmount);
  const reservedAmount = asMoney(balances.reservedAmount);
  const committedAmount = asMoney(balances.committedAmount);
  const consumedAmount = asMoney(balances.consumedAmount);

  let availableAmount = subMoney(allocatedAmount, reservedAmount);
  availableAmount = subMoney(availableAmount, committedAmount);

  return {
    allocatedAmount,
    reservedAmount,
    committedAmount,
    consumedAmount,
    availableAmount,
  };
}

export function evaluateLineSufficiency(params: {
  requestedAmount: string;
  snapshot: BudgetAvailabilitySnapshot;
  overspendPolicy: OverspendPolicy;
}): { sufficient: boolean; needsApproval: boolean; warning: boolean } {
  const requested = asMoney(params.requestedAmount);
  if (compareMoney(params.snapshot.availableAmount, requested) >= 0) {
    return { sufficient: true, needsApproval: false, warning: false };
  }
  if (params.overspendPolicy === 'block') {
    return { sufficient: false, needsApproval: false, warning: false };
  }
  if (params.overspendPolicy === 'allow_with_approval') {
    return { sufficient: false, needsApproval: true, warning: false };
  }
  return { sufficient: true, needsApproval: false, warning: true };
}

export function aggregateRequestedByAccount(
  lines: { budgetAccountId: string; amount: string }[],
): Map<string, string> {
  const byAccount = new Map<string, string>();
  for (const line of lines) {
    const prev = byAccount.get(line.budgetAccountId) ?? '0.00';
    byAccount.set(line.budgetAccountId, addMoney(prev, line.amount));
  }
  return byAccount;
}

export function canReserveAgainstAvailable(params: {
  totalsByAccount: Map<string, string>;
  availableByAccount: Map<string, string>;
}): boolean {
  for (const [accountId, requestedTotal] of params.totalsByAccount) {
    const available = params.availableByAccount.get(accountId);
    if (!available) return false;
    if (compareMoney(available, requestedTotal) < 0) return false;
  }
  return true;
}