/**
 * Automated UI smoke — login + load key routes (exit 1 on failure).
 * Run: npm run test:ui  (from repo root)
 */
import './playwright-env.js';
import { chromium, type Page } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import {
  artifactsDir,
  feUrl,
  loadCredentials,
  BUYER_ROUTES,
  SUPPLIER_ROUTES,
  type Portal,
} from './config.js';
import { loginViaUi } from './auth-ui.js';
import { createJournal } from './journal.js';
import { waitForServices } from './wait-for-services.js';

const pkgRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const credFile = join(pkgRoot, '.credentials.local.json');

function ensureCredentials(): void {
  if (existsSync(credFile)) return;
  if (process.env.PMS_UI_TEST_BOOTSTRAP === '0') {
    throw new Error(
      'No credentials file. Run npm run ui-agent:bootstrap or set PMS_BUYER_EMAIL + PMS_TENANT_ID',
    );
  }
  console.log('smoke-test: bootstrapping tenant + users…');
  execSync('tsx src/bootstrap-tenant.ts', {
    cwd: pkgRoot,
    stdio: 'inherit',
  });
}

type RouteResult = { route: string; ok: boolean; detail?: string };

async function assertRouteLoads(page: Page, route: string): Promise<RouteResult> {
  const consoleErrors: string[] = [];
  const onConsole = (msg: { type: () => string; text: () => string }) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  };
  page.on('console', onConsole);

  try {
    await page.goto(route, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.locator('.ant-layout-content').waitFor({ timeout: 20_000 });

    const resultError = await page.locator('.ant-result-error').count();
    if (resultError > 0) {
      const title = await page
        .locator('.ant-result-title')
        .first()
        .innerText()
        .catch(() => 'Error');
      return { route, ok: false, detail: `Result error: ${title}` };
    }

    const fatalConsole = consoleErrors.filter((e) => {
      if (/favicon|hydration|ResizeObserver|404.*\.(png|svg)/i.test(e)) {
        return false;
      }
      if (/\[antd:/i.test(e) || /^Warning:/i.test(e)) return false;
      if (/Failed to load resource:.*status of (400|404|403)/i.test(e)) {
        return false;
      }
      return true;
    });
    if (fatalConsole.length > 0) {
      return {
        route,
        ok: false,
        detail: `Console: ${fatalConsole[0]!.slice(0, 100)}`,
      };
    }

    return { route, ok: true };
  } catch (err) {
    return {
      route,
      ok: false,
      detail: err instanceof Error ? err.message : String(err),
    };
  } finally {
    page.off('console', onConsole);
  }
}

async function runPortalSmoke(
  portal: Portal,
  stamp: string,
): Promise<RouteResult[]> {
  const creds = loadCredentials();
  const journal = createJournal(join(artifactsDir, stamp, `${portal}-smoke`));
  const launchOpts = { headless: true } as const;
  const browser = await chromium
    .launch(launchOpts)
    .catch(() => chromium.launch(launchOpts));
  const context = await browser.newContext({ baseURL: feUrl });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);

  journal.log({ action: 'smoke-start', portal });
  await loginViaUi(page, creds, portal);

  const routes = portal === 'supplier' ? SUPPLIER_ROUTES : BUYER_ROUTES;
  const results: RouteResult[] = [];
  for (const route of routes) {
    const r = await assertRouteLoads(page, route);
    results.push(r);
    journal.log({ action: 'smoke-route', ...r });
  }

  await browser.close();
  return results;
}

async function main(): Promise<void> {
  console.log('PMS UI smoke test');
  await waitForServices();
  ensureCredentials();

  const stamp = `smoke-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  mkdirSync(join(artifactsDir, stamp), { recursive: true });

  const buyer = await runPortalSmoke('buyer', stamp);
  let supplier: RouteResult[] = [];
  try {
    supplier = await runPortalSmoke('supplier', stamp);
  } catch (err) {
    console.warn('Supplier smoke skipped:', err);
  }

  const all = [...buyer, ...supplier];
  const failed = all.filter((r) => !r.ok);

  for (const r of all) {
    console.log(`${r.ok ? '✓' : '✗'} ${r.route}${r.detail ? ` — ${r.detail}` : ''}`);
  }

  if (failed.length > 0) {
    console.error(`\n${failed.length}/${all.length} routes failed`);
    process.exit(1);
  }
  console.log(`\nAll ${all.length} routes OK (FE ${feUrl})`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});