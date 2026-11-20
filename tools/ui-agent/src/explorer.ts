import type { Page } from 'playwright';
import { join } from 'node:path';
import {
  BUYER_ROUTES,
  SUPPLIER_ROUTES,
  isSafeClickLabel,
  maxClicksPerPage,
  slowMs,
  type Portal,
} from './config.js';
import type { createJournal } from './journal.js';

/** Hook for future LLM: return button index to click, or -1 to skip. */
export function planNextAction(
  _pageUrl: string,
  labels: string[],
): number {
  for (let i = 0; i < labels.length; i++) {
    if (isSafeClickLabel(labels[i]!)) return i;
  }
  return -1;
}

async function safeClickButtonsOnPage(
  page: Page,
  journal: ReturnType<typeof createJournal>,
): Promise<number> {
  const buttons = page.locator('main button, main a[role="button"], .ant-layout-content button');
  const count = await buttons.count();
  const labels: string[] = [];
  for (let i = 0; i < Math.min(count, 40); i++) {
    const text = (await buttons.nth(i).innerText().catch(() => '')).trim();
    labels.push(text.split('\n')[0] ?? text);
  }

  let clicked = 0;
  for (let round = 0; round < maxClicksPerPage && clicked < maxClicksPerPage; round++) {
    const idx = planNextAction(page.url(), labels);
    if (idx < 0 || idx >= count) break;
    const btn = buttons.nth(idx);
    const name = labels[idx] ?? '';
    if (!isSafeClickLabel(name)) {
      labels[idx] = '';
      continue;
    }
    if (!(await btn.isVisible().catch(() => false))) continue;
    try {
      await btn.scrollIntoViewIfNeeded();
      await btn.click({ timeout: 5000 });
      journal.log({ action: 'click', label: name, url: page.url() });
      clicked++;
      await page.waitForTimeout(slowMs);
      await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
    } catch (err) {
      journal.log({
        action: 'click-skip',
        label: name,
        error: err instanceof Error ? err.message : String(err),
      });
    }
    labels[idx] = '';
  }
  return clicked;
}

async function openRouteFromSidebar(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.waitForLoadState('domcontentloaded');
  await page.locator('.ant-layout-content').waitFor({ timeout: 15_000 });
}

export async function runExplorer(
  page: Page,
  portal: Portal,
  journal: ReturnType<typeof createJournal>,
): Promise<void> {
  const routes = portal === 'supplier' ? SUPPLIER_ROUTES : BUYER_ROUTES;
  for (const route of routes) {
    journal.log({ action: 'navigate', route });
    await openRouteFromSidebar(page, route);
    await page.screenshot({
      path: join(journal.dir, `page-${route.replace(/\//g, '_')}.png`),
      fullPage: true,
    });
  }

  for (const route of routes) {
    await openRouteFromSidebar(page, route);
    const clicks = await safeClickButtonsOnPage(page, journal);
    journal.log({ action: 'explore-done', route, clicks });
  }
}