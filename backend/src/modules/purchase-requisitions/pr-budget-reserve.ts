import { addMoney, asMoney, compareMoney, subMoney } from '../../common/money';
import {
  computeAvailability,
  type BudgetAvailabilitySnapshot,
} from '../budget-availability/compute-availability';
import type { OverspendPolicy } from '../../database/entities/budget-account.entity';

export function snapshotFromBalances(params: {
  allocatedAmount: string;
  reservedAmount: string;
  committedAmount: string;
  consumedAmount: string;
}): BudgetAvailabilitySnapshot {
  return computeAvailability({
    allocatedAmount: asMoney(params.allocatedAmount),
    reservedAmount: asMoney(params.reservedAmount),
    committedAmount: asMoney(params.committedAmount),
    consumedAmount: asMoney(params.consumedAmount),
  });
}

export function aggregateReserveByAccount(
  lines: { budgetAccountId: string; amount: string }[],
): Map<string, string> {
  const totals = new Map<string, string>();
  for (const line of lines) {
    const prev = totals.get(line.budgetAccountId) ?? '0.00';
    totals.set(line.budgetAccountId, addMoney(prev, asMoney(line.amount)));
  }
  return totals;
}

export function canReserveAmount(params: {
  additionalReserve: string;
  snapshot: BudgetAvailabilitySnapshot;
  overspendPolicy: OverspendPolicy;
}): { allowed: boolean; needsApproval: boolean } {
  const additional = asMoney(params.additionalReserve);
  if (compareMoney(additional, '0.00') <= 0) {
    return { allowed: true, needsApproval: false };
  }
  if (compareMoney(params.snapshot.availableAmount, additional) >= 0) {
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

export function applyReserveDelta(
  currentReserved: string,
  delta: string,
): string {
  return addMoney(asMoney(currentReserved), asMoney(delta));
}

export function releaseReserveAmount(
  currentReserved: string,
  releaseAmount: string,
): string {
  return subMoney(asMoney(currentReserved), asMoney(releaseAmount));
}
