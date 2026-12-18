// Generates dist/_redirects for Cloudflare Pages multi-environment
// deploys. The FE bundle itself always calls the same-origin
// "/api/v1"; the proxy target differs per environment and is injected
// at build time via BACKEND_ORIGIN (falls back to the dev Cloud Run
// backend). Usage per environment:
//   BACKEND_ORIGIN=https://pms-dev-...run.app npm run build:fe
//   BACKEND_ORIGIN=https://pms-staging-...run.app npm run build:fe
//   BACKEND_ORIGIN=https://pms-prod-...run.app npm run build:fe 2
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const origin = (
  process.env.BACKEND_ORIGIN ||
  "https://pms-dev-204683107593.asia-southeast1.run.app"
).replace(/\/$/, "");

if (!origin.startsWith("https://")) {
  console.error(`BACKEND_ORIGIN must be an https origin, got: ${origin}`);
  process.exit(1);
}

const here = dirname(fileURLToPath(import.meta.url));
const target = join(here, "..", "dist", "_redirects");
const content = `/api/* ${origin}/api/:splat 200\n/*    /index.html   200\n`;
writeFileSync(target, content);
console.log(`wrote ${target} -> proxy /api/* to ${origin}/api/:splat`);
