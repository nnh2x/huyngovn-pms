/**
 * Inserts active tenant row (Postgres) + registers buyer & supplier via API.
 * Writes tools/ui-agent/.credentials.local.json (gitignored).
 */
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { apiUrl } from './config.js';

const pkgRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

async function main(): Promise<void> {
  const client = new pg.Client({
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? '15432'),
    user: process.env.DB_USERNAME ?? 'postgres',
    password: process.env.DB_PASSWORD ?? 'postgres',
    database: process.env.DB_NAME ?? 'pms',
  });
  await client.connect();

  const tenantId = randomUUID();
  const slug = `ui-agent-${Date.now()}`;
  await client.query(
    `INSERT INTO tenants (id, slug, name, status, created_at, updated_at)
     VALUES ($1, $2, $3, 'active', NOW(), NOW())
     ON CONFLICT DO NOTHING`,
    [tenantId, slug, 'UI Agent Tenant'],
  );
  await client.end();

  const password = process.env.PMS_BUYER_PASSWORD ?? 'SecurePass123!';
  const buyerEmail = `buyer-ui-${Date.now()}@test.local`;
  const supplierEmail = `supplier-ui-${Date.now()}@test.local`;

  async function register(
    email: string,
    role: 'buyer' | 'supplier',
  ): Promise<void> {
    const res = await fetch(`${apiUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, role, tenantId }),
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`register ${role} failed: ${res.status} ${body}`);
    }
  }

  await register(buyerEmail, 'buyer');
  await register(supplierEmail, 'supplier');

  const credPath = join(pkgRoot, '.credentials.local.json');
  const payload = {
    tenantId,
    buyerEmail,
    buyerPassword: password,
    supplierEmail,
    supplierPassword: password,
  };
  writeFileSync(credPath, `${JSON.stringify(payload, null, 2)}\n`);

  console.log('Bootstrap OK');
  console.log(`  tenantId: ${tenantId}`);
  console.log(`  buyer:    ${buyerEmail}`);
  console.log(`  supplier: ${supplierEmail}`);
  console.log(`  saved:    ${credPath}`);
  console.log('');
  console.log('Tip: npm run e2e:smoke  # full procurement data via API');
  console.log('Then: npm run ui-agent -- explore --portal all');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});