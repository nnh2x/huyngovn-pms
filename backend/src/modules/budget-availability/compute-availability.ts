import { asMoney, compareMoney, subMoney } from '../../common/money';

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
  availableAmount = subMoney(availableAmount, consumedAmount);

  return {
    allocatedAmount,
    reservedAmount,
    committedAmount,
    consumedAmount,
    availableAmount,
  };
}

export function hasSufficientAvailable(
  snapshot: BudgetAvailabilitySnapshot,
  requestedAmount: string,
): boolean {
  return compareMoney(snapshot.availableAmount, asMoney(requestedAmount)) >= 0;
}
