import type { BudgetAccountPolicySlice } from './resolve-budget-policy';
import { resolveBudgetPolicy } from './resolve-budget-policy';

const periodId = 'period-1';

function account(
  partial: Partial<BudgetAccountPolicySlice> & Pick<BudgetAccountPolicySlice, 'id'>,
): BudgetAccountPolicySlice {
  return {
    fiscalPeriodId: periodId,
    costCenterId: null,
    itemCategoryId: null,
    approvalThresholdAmount: '0',
    overspendPolicy: 'block',
    policyRevision: 1,
    status: 'active',
    ...partial,
  };
}

describe('resolveBudgetPolicy', () => {
  it('prefers cost-center + category scoped account', () => {
    const accounts = [
      account({ id: 'default' }),
      account({ id: 'scoped', costCenterId: 'cc1', itemCategoryId: 'cat1' }),
    ];
    const resolved = resolveBudgetPolicy(accounts, {
      fiscalPeriodId: periodId,
      costCenterId: 'cc1',
      itemCategoryId: 'cat1',
    });
    expect(resolved?.id).toBe('scoped');
  });

  it('falls back to period default when no scoped match', () => {
    const accounts = [
      account({ id: 'default' }),
      account({ id: 'scoped', costCenterId: 'cc1' }),
    ];
    const resolved = resolveBudgetPolicy(accounts, {
      fiscalPeriodId: periodId,
      itemCategoryId: 'cat9',
    });
    expect(resolved?.id).toBe('default');
  });

  it('uses latest policy revision data on the account row', () => {
    const accounts = [
      account({
        id: 'v2',
        policyRevision: 2,
        approvalThresholdAmount: '5000',
        overspendPolicy: 'warn',
      }),
    ];
    const resolved = resolveBudgetPolicy(accounts, { fiscalPeriodId: periodId });
    expect(resolved?.policyRevision).toBe(2);
    expect(resolved?.overspendPolicy).toBe('warn');
  });
});