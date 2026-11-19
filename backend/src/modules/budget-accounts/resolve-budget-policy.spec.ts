import type { BudgetAccount } from '../../database/entities/budget-account.entity';
import { resolveBudgetPolicy } from './resolve-budget-policy';

const base = (overrides: Partial<BudgetAccount>): BudgetAccount =>
  ({
    id: overrides.id ?? 'a1',
    tenantId: 't1',
    fiscalPeriodId: 'fp1',
    costCenterId: null,
    itemCategoryId: null,
    code: 'X',
    name: 'X',
    approvalThresholdAmount: '1000',
    overspendPolicy: 'block',
    policyVersion: 1,
    status: 'active',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }) as BudgetAccount;

describe('resolveBudgetPolicy', () => {
  it('prefers cost center + category over tenant default', () => {
    const accounts = [
      base({ id: 'default', policyVersion: 1, approvalThresholdAmount: '100' }),
      base({
        id: 'scoped',
        costCenterId: 'cc1',
        itemCategoryId: 'cat1',
        policyVersion: 1,
        approvalThresholdAmount: '5000',
        overspendPolicy: 'warn',
      }),
    ];
    const resolved = resolveBudgetPolicy(accounts, {
      fiscalPeriodId: 'fp1',
      costCenterId: 'cc1',
      itemCategoryId: 'cat1',
    });
    expect(resolved?.budgetAccountId).toBe('scoped');
    expect(resolved?.approvalThresholdAmount).toBe('5000');
  });

  it('uses higher policy version on equal specificity', () => {
    const accounts = [
      base({
        id: 'v1',
        costCenterId: 'cc1',
        policyVersion: 1,
        approvalThresholdAmount: '100',
      }),
      base({
        id: 'v2',
        costCenterId: 'cc1',
        policyVersion: 3,
        approvalThresholdAmount: '900',
      }),
    ];
    const resolved = resolveBudgetPolicy(accounts, {
      fiscalPeriodId: 'fp1',
      costCenterId: 'cc1',
    });
    expect(resolved?.budgetAccountId).toBe('v2');
  });
});
