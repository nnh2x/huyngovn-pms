import './playwright-env.js';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  artifactsDir,
  feUrl,
  headless,
  loadCredentials,
  slowMs,
  type Portal,
} from './config.js';
import { loginViaUi } from './auth-ui.js';
import { createJournal } from './journal.js';
import { runExplorer } from './explorer.js';
import { runGuidedTour } from './guided-tour.js';

type Mode = 'explore' | 'tour';
type PortalArg = Portal | 'all';

function parseArgs(): { mode: Mode; portal: PortalArg } {
  const argv = process.argv.slice(2);
  const mode = (argv.find((a) => a === 'explore' || a === 'tour') ??
    'explore') as Mode;
  const portalIdx = argv.indexOf('--portal');
  const portal = (
    portalIdx >= 0 ? argv[portalIdx + 1] : 'buyer'
  ) as PortalArg;
  if (!['buyer', 'supplier', 'all'].includes(portal)) {
    throw new Error('Use --portal buyer | supplier | all');
  }
  return { mode, portal };
}

async function runForPortal(
  portal: Portal,
  mode: Mode,
  stamp: string,
): Promise<void> {
  const creds = loadCredentials();
  const journal = createJournal(join(artifactsDir, stamp, portal));
  const launchOpts = { headless, slowMo: headless ? 0 : slowMs } as const;
  const browser = await chromium
    .launch(
      process.env.PMS_AGENT_CHROME_CHANNEL
        ? { ...launchOpts, channel: process.env.PMS_AGENT_CHROME_CHANNEL }
        : launchOpts,
    )
    .catch(() => chromium.launch(launchOpts));
  const context = await browser.newContext({ baseURL: feUrl });
  const page = await context.newPage();

  journal.log({ action: 'start', portal, mode, feUrl });
  await loginViaUi(page, creds, portal);

  if (mode === 'tour' && portal === 'buyer') {
    await runGuidedTour(page, journal);
  } else if (mode === 'explore') {
    await runExplorer(page, portal, journal);
  } else {
    journal.log({ action: 'skip', reason: 'tour only implemented for buyer' });
    await runExplorer(page, portal, journal);
  }

  await browser.close();
  console.log(`[${portal}] journal: ${journal.path}`);
}

async function main(): Promise<void> {
  const { mode, portal } = parseArgs();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  mkdirSync(join(artifactsDir, stamp), { recursive: true });

  console.log(`PMS UI Agent — mode=${mode} portal=${portal} headless=${headless}`);

  if (portal === 'all') {
    await runForPortal('buyer', mode, stamp);
    await runForPortal('supplier', mode, stamp);
  } else {
    await runForPortal(portal, mode, stamp);
  }

  console.log(`Artifacts: ${join(artifactsDir, stamp)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});