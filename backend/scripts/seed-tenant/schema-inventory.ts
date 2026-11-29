import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { DataSource } from 'typeorm';

export type SchemaInventoryRow = {
  table: string;
  entity: string | null;
  hasTenantIdColumn: boolean;
  classification: 'TENANT_MASTER' | 'TRANSACTION' | 'TECHNICAL' | 'GLOBAL';
};

export type SchemaInventory = {
  generatedAt: string;
  database: string;
  tables: SchemaInventoryRow[];
};

function classifyTable(
  table: string,
  hasTenantId: boolean,
  hasEntity: boolean,
): SchemaInventoryRow['classification'] {
  if (table === 'tenant_seed_runs' || table === 'migrations') {
    return 'TECHNICAL';
  }
  if (table === 'tenants' || table === 'app_bootstrap') {
    return 'GLOBAL';
  }
  if (hasTenantId) {
    return hasEntity ? 'TENANT_MASTER' : 'TRANSACTION';
  }
  return 'GLOBAL';
}

export async function buildSchemaInventory(
  dataSource: DataSource,
): Promise<SchemaInventory> {
  const columns: Array<{ table_name: string; column_name: string }> =
    await dataSource.query(`
      SELECT table_name, column_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name NOT LIKE 'pg_%'
      ORDER BY table_name, ordinal_position
    `);

  const tenantTables = new Set<string>();
  for (const row of columns) {
    if (row.column_name === 'tenant_id') {
      tenantTables.add(row.table_name);
    }
  }

  const tableNames = [
    ...new Set(columns.map((c) => c.table_name)),
  ].sort();

  const entityByTable = new Map<string, string>();
  for (const meta of dataSource.entityMetadatas) {
    entityByTable.set(meta.tableName, meta.name);
  }

  const tables: SchemaInventoryRow[] = tableNames.map((table) => {
    const hasTenantId = tenantTables.has(table);
    const entity = entityByTable.get(table) ?? null;
    return {
      table,
      entity,
      hasTenantIdColumn: hasTenantId,
      classification: classifyTable(table, hasTenantId, entity !== null),
    };
  });

  return {
    generatedAt: new Date().toISOString(),
    database: dataSource.options.database as string,
    tables,
  };
}

export async function writeSchemaArtifacts(
  artifactsDir: string,
  inventory: SchemaInventory,
): Promise<{ inventoryPath: string; coverageCsvPath: string }> {
  await mkdir(artifactsDir, { recursive: true });
  const inventoryPath = path.join(artifactsDir, 'schema-inventory.json');
  await writeFile(inventoryPath, JSON.stringify(inventory, null, 2));

  const header =
    'table,entity,has_tenant_id,classification,seed_strategy,expected_rows,actual_rows,status,reason\n';
  const rows = inventory.tables
    .map((t) => {
      const strategy =
        t.classification === 'TECHNICAL' || t.classification === 'GLOBAL'
          ? 'skip'
          : 'service_or_fixture';
      return `${t.table},${t.entity ?? ''},${t.hasTenantIdColumn},${t.classification},${strategy},TBD,,pending,inventory_only`;
    })
    .join('\n');
  const coverageCsvPath = path.join(artifactsDir, 'seed-coverage.csv');
  await writeFile(coverageCsvPath, header + rows + '\n');

  return { inventoryPath, coverageCsvPath };
}