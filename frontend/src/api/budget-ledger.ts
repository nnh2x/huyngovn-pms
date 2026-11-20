import { apiFetch } from './client';

export type BudgetLedgerEntry = {
  id: string;
  budgetAccountId: string;
  eventType: string;
  sourceType: string;
  sourceId: string;
  allocatedDelta: string;
  createdAt: string;
};

export function listBudgetLedger(
  token: string,
  budgetAccountId?: string,
): Promise<BudgetLedgerEntry[]> {
  const qs = budgetAccountId
    ? `?budgetAccountId=${encodeURIComponent(budgetAccountId)}`
    : '';
  return apiFetch(`/budget-ledger${qs}`, { token });
}