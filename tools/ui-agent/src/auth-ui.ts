import type { Page } from 'playwright';
import type { Credentials, Portal } from './config.js';

export async function loginViaUi(
  page: Page,
  creds: Credentials,
  portal: Portal,
): Promise<void> {
  await page.goto('/login');
  const label = portal === 'supplier' ? 'Supplier' : 'Buyer';
  await page.getByText(label, { exact: true }).click();
  await page.locator('#email').fill(
    portal === 'supplier'
      ? (creds.supplierEmail ?? creds.buyerEmail)
      : creds.buyerEmail,
  );
  await page.locator('#password').fill(
    portal === 'supplier'
      ? (creds.supplierPassword ?? creds.buyerPassword)
      : creds.buyerPassword,
  );

  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await page.waitForURL(`**/${portal}/**`, { timeout: 30_000 });
}