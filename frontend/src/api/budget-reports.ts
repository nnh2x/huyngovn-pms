import { apiFetch } from './client';

export type BudgetReportRow = {
  budgetAccountId: string;
  code: string;
  name: string;
  fiscalPeriodId: string;
  status: string;
  actualAmount: string;
  availability: {
    allocatedAmount: string;
    reservedAmount: string;
    committedAmount: string;
    consumedAmount: string;
    availableAmount: string;
  };
};

export type BudgetReportLedgerEntry = {
  id: string;
  budgetAccountId: string;
  eventType: string;
  sourceType: string;
  sourceId: string;
  allocatedDelta: string;
  reservedDelta: string;
  committedDelta: string;
  consumedDelta: string;
  createdAt: string;
};

export function getBudgetReportSummary(
  token: string,
  params: { fiscalPeriodId?: string } = {},
): Promise<BudgetReportRow[]> {
  const search = new URLSearchParams();
  if (params.fiscalPeriodId) search.set('fiscalPeriodId', params.fiscalPeriodId);
  const qs = search.toString();
  return apiFetch(`/budget-reports/summary${qs ? `?${qs}` : ''}`, { token });
}

export function getBudgetReportLedger(
  token: string,
  params: {
    budgetAccountId?: string;
    fiscalPeriodId?: string;
    createdFrom?: string;
    createdTo?: string;
  } = {},
): Promise<BudgetReportLedgerEntry[]> {
  const search = new URLSearchParams();
  if (params.budgetAccountId) search.set('budgetAccountId', params.budgetAccountId);
  if (params.fiscalPeriodId) search.set('fiscalPeriodId', params.fiscalPeriodId);
  if (params.createdFrom) search.set('createdFrom', params.createdFrom);
  if (params.createdTo) search.set('createdTo', params.createdTo);
  const qs = search.toString();
  return apiFetch(`/budget-reports/ledger${qs ? `?${qs}` : ''}`, { token });
}