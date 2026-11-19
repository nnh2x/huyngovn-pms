import type { BudgetAccount } from '../../database/entities/budget-account.entity';

export type PolicyResolveContext = {
  fiscalPeriodId: string;
  costCenterId?: string | null;
  itemCategoryId?: string | null;
};

export type ResolvedBudgetPolicy = {
  budgetAccountId: string;
  specificity: number;
  approvalThresholdAmount: string;
  overspendPolicy: BudgetAccount['overspendPolicy'];
  policyVersion: number;
};

function specificityOf(
  account: BudgetAccount,
  ctx: PolicyResolveContext,
): number {
  if (account.fiscalPeriodId !== ctx.fiscalPeriodId) return -1;

  const ccMatch =
    account.costCenterId === null || account.costCenterId === ctx.costCenterId;
  const catMatch =
    account.itemCategoryId === null ||
    account.itemCategoryId === ctx.itemCategoryId;

  if (!ccMatch || !catMatch) return -1;

  let score = 0;
  if (account.costCenterId) score += 2;
  if (account.itemCategoryId) score += 2;
  if (score === 0) score = 1;
  return score;
}

export function resolveBudgetPolicy(
  accounts: BudgetAccount[],
  ctx: PolicyResolveContext,
): ResolvedBudgetPolicy | null {
  let best: { account: BudgetAccount; specificity: number } | null = null;

  for (const account of accounts) {
    if (account.status !== 'active') continue;
    const specificity = specificityOf(account, ctx);
    if (specificity < 0) continue;
    if (
      !best ||
      specificity > best.specificity ||
      (specificity === best.specificity &&
        account.policyVersion > best.account.policyVersion)
    ) {
      best = { account, specificity };
    }
  }

  if (!best) return null;

  return {
    budgetAccountId: best.account.id,
    specificity: best.specificity,
    approvalThresholdAmount: best.account.approvalThresholdAmount,
    overspendPolicy: best.account.overspendPolicy,
    policyVersion: best.account.policyVersion,
  };
}
