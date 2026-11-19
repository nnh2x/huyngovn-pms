import type { OverspendPolicy } from '../../database/entities/budget-account.entity';

export type ResolveBudgetPolicyInput = {
  fiscalPeriodId: string;
  costCenterId?: string | null;
  itemCategoryId?: string | null;
};

export type BudgetAccountPolicySlice = {
  id: string;
  fiscalPeriodId: string;
  costCenterId: string | null;
  itemCategoryId: string | null;
  approvalThresholdAmount: string;
  overspendPolicy: OverspendPolicy;
  policyRevision: number;
  status: string;
  updatedAt?: Date;
};

function specificityScore(account: BudgetAccountPolicySlice): number {
  return (account.costCenterId ? 1 : 0) + (account.itemCategoryId ? 1 : 0);
}

export function resolveBudgetPolicy(
  accounts: BudgetAccountPolicySlice[],
  input: ResolveBudgetPolicyInput,
): BudgetAccountPolicySlice | null {
  const candidates = accounts.filter((account) => {
    if (account.fiscalPeriodId !== input.fiscalPeriodId) return false;
    if (account.status !== 'active') return false;
    if (
      account.costCenterId != null &&
      account.costCenterId !== (input.costCenterId ?? null)
    ) {
      return false;
    }
    if (
      account.itemCategoryId != null &&
      account.itemCategoryId !== (input.itemCategoryId ?? null)
    ) {
      return false;
    }
    return true;
  });

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    const scoreDiff = specificityScore(b) - specificityScore(a);
    if (scoreDiff !== 0) return scoreDiff;
    const timeDiff = (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0);
    if (timeDiff !== 0) return timeDiff;
    return a.id.localeCompare(b.id);
  });

  return candidates[0] ?? null;
}