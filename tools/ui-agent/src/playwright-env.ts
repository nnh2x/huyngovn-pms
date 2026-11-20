import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const repoBrowsers = join(pkgRoot, '..', '..', '.playwright-browsers');
const localBrowsers = join(pkgRoot, '.playwright-browsers');

/** Set PLAYWRIGHT_BROWSERS_PATH before importing playwright in other modules. */
export function initPlaywrightBrowsersPath(): void {
  if (process.env.PLAYWRIGHT_BROWSERS_PATH) return;
  if (existsSync(localBrowsers)) {
    process.env.PLAYWRIGHT_BROWSERS_PATH = localBrowsers;
  } else if (existsSync(repoBrowsers)) {
    process.env.PLAYWRIGHT_BROWSERS_PATH = repoBrowsers;
  } else {
    console.warn(
      'Playwright browsers missing — run: npm run ui-agent:install',
    );
  }
}

initPlaywrightBrowsersPath();