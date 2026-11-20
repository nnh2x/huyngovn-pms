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

export function createBudgetAccount(
  token: string,
  body: {
    fiscalPeriodId: string;
    code: string;
    name: string;
    approvalThresholdAmount: string;
    overspendPolicy: 'block' | 'warn' | 'allow_with_approval';
    costCenterId?: string;
    itemCategoryId?: string;
  },
): Promise<BudgetAccount> {
  return apiFetch('/budget-accounts', {
    token,
    method: 'POST',
    body: JSON.stringify(body),
  });
}