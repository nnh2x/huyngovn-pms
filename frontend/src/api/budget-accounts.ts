import { apiFetch } from './client';

export type BudgetAccount = {
  id: string;
  code: string;
  name: string;
  fiscalPeriodId: string;
};

export function listBudgetAccounts(
  token: string,
  fiscalPeriodId?: string,
): Promise<BudgetAccount[]> {
  const qs = fiscalPeriodId
    ? `?fiscalPeriodId=${encodeURIComponent(fiscalPeriodId)}`
    : '';
  return apiFetch(`/budget-accounts${qs}`, { token });
}