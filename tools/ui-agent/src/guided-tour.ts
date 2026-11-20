import type { Page } from 'playwright';
import type { createJournal } from './journal.js';
import { slowMs } from './config.js';

export async function runGuidedTour(
  page: Page,
  journal: ReturnType<typeof createJournal>,
): Promise<void> {
  const steps: { name: string; run: () => Promise<void> }[] = [
    {
      name: 'dashboard-kpis',
      run: async () => {
        await page.goto('/buyer/dashboard');
        await page.waitForLoadState('networkidle');
      },
    },
    {
      name: 'pr-list',
      run: async () => {
        await page.goto('/buyer/purchase-requisitions');
        await page.getByRole('button', { name: 'Refresh' }).click().catch(() => {});
      },
    },
    {
      name: 'pr-create-open',
      run: async () => {
        await page.getByRole('link', { name: /create|new/i }).first().click().catch(() => {});
        await page.waitForTimeout(slowMs);
        if (page.url().includes('/new')) {
          journal.log({ action: 'tour', step: 'pr-create-form-open' });
        }
      },
    },
    {
      name: 'approvals-inbox',
      run: async () => {
        await page.goto('/buyer/approvals');
        await page.getByRole('button', { name: 'Refresh' }).click().catch(() => {});
      },
    },
    {
      name: 'po-list',
      run: async () => {
        await page.goto('/buyer/purchase-orders');
        await page.getByRole('button', { name: 'Refresh' }).click().catch(() => {});
        const link = page.locator('table tbody a').first();
        if (await link.isVisible().catch(() => false)) {
          await link.click();
          journal.log({ action: 'tour', step: 'po-detail-open' });
        }
      },
    },
    {
      name: 'sourcing',
      run: async () => {
        await page.goto('/buyer/sourcing');
        await page.getByRole('link', { name: /from|new|rfq/i }).first().click().catch(() => {});
      },
    },
    {
      name: 'grn',
      run: async () => {
        await page.goto('/buyer/goods-receipts');
        await page.getByRole('link', { name: /create/i }).first().click().catch(() => {});
      },
    },
    {
      name: 'master-items',
      run: async () => {
        await page.goto('/buyer/master/items');
      },
    },
    {
      name: 'budget-reports',
      run: async () => {
        await page.goto('/buyer/budget');
        await page.goto('/buyer/reports');
      },
    },
  ];

  for (const step of steps) {
    journal.log({ action: 'tour-start', step: step.name });
    try {
      await step.run();
      await page.waitForTimeout(slowMs);
    } catch (err) {
      journal.log({
        action: 'tour-error',
        step: step.name,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
}