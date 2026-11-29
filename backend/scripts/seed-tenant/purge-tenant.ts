import type { DataSource } from 'typeorm';

/**
 * Dev/staging only: remove tenant-scoped rows for a clean re-seed.
 * Requires PostgreSQL; uses session_replication_role to simplify FK order.
 */
export async function purgeTenantScopedData(
  dataSource: DataSource,
  tenantId: string,
): Promise<string[]> {
  if (dataSource.options.type !== 'postgres') {
    throw new Error('purgeTenantScopedData requires PostgreSQL');
  }

  const tenantColumns: Array<{ table_name: string; column_name: string }> =
    await dataSource.query(`
    SELECT c.table_name, c.column_name
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.column_name LIKE '%tenant_id%'
      AND c.table_name <> 'tenants'
    ORDER BY c.table_name, c.column_name
  `);

  const purged: string[] = [];
  const runner = dataSource.createQueryRunner();
  await runner.connect();
  await runner.startTransaction();
  try {
    await runner.query(`SET LOCAL session_replication_role = 'replica'`);
    for (const { table_name, column_name } of tenantColumns) {
      const result = await runner.query(
        `DELETE FROM "${table_name}" WHERE "${column_name}" = $1`,
        [tenantId],
      );
      const count = Array.isArray(result)
        ? (result[1] as number | undefined)
        : undefined;
      purged.push(`${table_name}.${column_name}:${count ?? 'ok'}`);
    }
    await runner.query(`DELETE FROM tenants WHERE id = $1`, [tenantId]);
    await runner.commitTransaction();
  } catch (err) {
    await runner.rollbackTransaction();
    throw err;
  } finally {
    await runner.release();
  }
  return purged;
}

/** Remove leftover `e2e-*` tenants from prior smoke runs (multi-buyer isolation, etc.). */
export async function purgeOrphanE2eTenants(
  dataSource: DataSource,
  keepTenantIds: string[],
): Promise<void> {
  if (dataSource.options.type !== 'postgres') return;
  const keep = new Set(keepTenantIds);
  const rows: Array<{ id: string }> = await dataSource.query(
    `SELECT id FROM tenants WHERE slug LIKE 'e2e-%'`,
  );
  for (const { id } of rows) {
    if (keep.has(id)) continue;
    await purgeTenantScopedData(dataSource, id);
  }
}