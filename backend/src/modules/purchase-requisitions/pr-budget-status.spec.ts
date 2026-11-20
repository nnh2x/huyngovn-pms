import { derivePrListBudgetStatus } from './pr-budget-status';

describe('derivePrListBudgetStatus', () => {
  it('prefers reserved when active reservations exist', () => {
    expect(derivePrListBudgetStatus('submitted', 2, 2)).toBe('reserved');
  });

  it('marks released when only inactive reservations', () => {
    expect(derivePrListBudgetStatus('cancelled', 0, 1)).toBe('released');
  });

  it('draft without reservations is none', () => {
    expect(derivePrListBudgetStatus('draft', 0, 0)).toBe('none');
  });
});
