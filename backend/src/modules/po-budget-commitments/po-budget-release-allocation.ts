import { asMoney, compareMoney, subMoney } from '../../common/money';
import { openCommitmentAmount } from './budget-release';

export type CommitmentBalance = {
  id: string;
  amount: string;
  consumedAmount: string;
  releasedAmount: string;
};

export type PlannedRelease = {
  commitmentId: string;
  amount: string;
};

export function planPoCommitmentReductionReleases(
  commitments: CommitmentBalance[],
  reductionAmount: string,
): PlannedRelease[] {
  let remaining = asMoney(reductionAmount);
  const plan: PlannedRelease[] = [];
  for (const row of commitments) {
    if (compareMoney(remaining, '0.00') <= 0) break;
    const eligible = openCommitmentAmount(
      asMoney(row.amount),
      asMoney(row.consumedAmount),
      asMoney(row.releasedAmount),
    );
    if (compareMoney(eligible, '0.00') <= 0) continue;
    const slice =
      compareMoney(eligible, remaining) < 0 ? eligible : remaining;
    plan.push({ commitmentId: row.id, amount: slice });
    remaining = subMoney(remaining, slice);
  }
  return plan;
}