import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const here = dirname(fileURLToPath(import.meta.url));
const pkgRoot = join(here, '..');
const repoRoot = join(pkgRoot, '..', '..');

dotenv.config({ path: join(repoRoot, 'backend', '.env') });
dotenv.config({ path: join(pkgRoot, '.env') });

export type Portal = 'buyer' | 'supplier';

export type Credentials = {
  tenantId: string;
  buyerEmail: string;
  buyerPassword: string;
  supplierEmail?: string;
  supplierPassword?: string;
};

const credFile = join(pkgRoot, '.credentials.local.json');

export function loadCredentials(): Credentials {
  if (existsSync(credFile)) {
    const raw = JSON.parse(readFileSync(credFile, 'utf8')) as Credentials;
    if (raw.buyerEmail && raw.tenantId) return raw;
  }
  const tenantId = process.env.PMS_TENANT_ID?.trim();
  const buyerEmail = process.env.PMS_BUYER_EMAIL?.trim();
  const buyerPassword =
    process.env.PMS_BUYER_PASSWORD?.trim() ?? 'SecurePass123!';
  if (!buyerEmail || !tenantId) {
    throw new Error(
      'Missing login: run `npm run ui-agent:bootstrap` or set PMS_BUYER_EMAIL + PMS_TENANT_ID',
    );
  }
  return {
    tenantId,
    buyerEmail,
    buyerPassword,
    supplierEmail: process.env.PMS_SUPPLIER_EMAIL?.trim(),
    supplierPassword:
      process.env.PMS_SUPPLIER_PASSWORD?.trim() ?? buyerPassword,
  };
}

export const feUrl = process.env.PMS_FE_URL ?? 'http://localhost:5173';
export const apiUrl = process.env.PMS_API_URL ?? 'http://localhost:3000/api/v1';
export const headless = process.env.PMS_AGENT_HEADLESS !== 'false';
export const slowMs = Number(process.env.PMS_AGENT_SLOW_MS ?? '400');
export const maxClicksPerPage = Number(
  process.env.PMS_AGENT_MAX_CLICKS_PER_PAGE ?? '12',
);
export const artifactsDir = join(pkgRoot, 'artifacts');

export const BUYER_ROUTES = [
  '/buyer/dashboard',
  '/buyer/purchase-requisitions',
  '/buyer/approvals',
  '/buyer/sourcing',
  '/buyer/purchase-orders',
  '/buyer/goods-receipts',
  '/buyer/invoice-matching',
  '/buyer/master/items',
  '/buyer/budget',
  '/buyer/reports',
];

export const SUPPLIER_ROUTES = [
  '/supplier/dashboard',
  '/supplier/invitations',
  '/supplier/quotations',
  '/supplier/purchase-orders',
];

const DENY = /\b(delete|cancel|reject|sign out|đăng xuất|remove|discard)\b/i;
const ALLOW = /\b(create|new|add|refresh|open|view|submit|save|register|sync|export|load|from|đăng nhập|next|previous|đi|post)\b/i;

export function isSafeClickLabel(label: string): boolean {
  const t = label.trim();
  if (!t || t.length > 80) return false;
  if (DENY.test(t)) return false;
  if (ALLOW.test(t)) return true;
  return /^(open|view|\d)/i.test(t);
}