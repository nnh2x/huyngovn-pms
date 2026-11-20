import { compareMoney, parseMoney, subMoney } from '../../common/money';

export function remainingLineAmount(
  lineAmount: string,
  alreadySourced: string,
): string {
  return subMoney(parseMoney(lineAmount), parseMoney(alreadySourced));
}

export function assertAllocationWithinRemaining(
  lineAmount: string,
  alreadySourced: string,
  requested: string,
): void {
  const remaining = remainingLineAmount(lineAmount, alreadySourced);
  if (compareMoney(parseMoney(requested), remaining) > 0) {
    throw new Error('Allocation exceeds remaining PR line amount');
  }
}
