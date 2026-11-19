import { addMoney, subMoney } from '../../common/money';
import type { BudgetConsumptionKind } from '../../database/entities/budget-consumption.entity';

export function applyConsumptionBalances(
  committedAmount: string,
  consumedAmount: string,
  amount: string,
  kind: BudgetConsumptionKind,
): { committedAmount: string; consumedAmount: string } {
  return kind === 'consume'
    ? {
        committedAmount: subMoney(committedAmount, amount),
        consumedAmount: addMoney(consumedAmount, amount),
      }
    : {
        committedAmount: addMoney(committedAmount, amount),
        consumedAmount: subMoney(consumedAmount, amount),
      };
}
