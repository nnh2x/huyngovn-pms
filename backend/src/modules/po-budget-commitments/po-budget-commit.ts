import { addMoney, compareMoney, subMoney } from '../../common/money';

export function splitCommitAmount(
  requestedAmount: string,
  reservationAmount: string,
  alreadyCommitted: string,
): { reservedApplied: string; extraAmount: string } {
  const remaining = subMoney(reservationAmount, alreadyCommitted);
  const reservedApplied =
    compareMoney(requestedAmount, remaining) <= 0 ? requestedAmount : remaining;
  return {
    reservedApplied,
    extraAmount: subMoney(requestedAmount, reservedApplied),
  };
}

export function applyCommitBalances(
  reservedAmount: string,
  committedAmount: string,
  requestedAmount: string,
  reservedApplied: string,
): { reservedAmount: string; committedAmount: string } {
  return {
    reservedAmount: subMoney(reservedAmount, reservedApplied),
    committedAmount: addMoney(committedAmount, requestedAmount),
  };
}
