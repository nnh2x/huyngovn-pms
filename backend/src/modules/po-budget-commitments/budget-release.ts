import { subMoney } from '../../common/money';

export function openCommitmentAmount(
  amount: string,
  consumedAmount: string,
  releasedAmount: string,
): string {
  return subMoney(subMoney(amount, consumedAmount), releasedAmount);
}
