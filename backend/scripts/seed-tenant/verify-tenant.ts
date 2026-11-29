import type { DataSource } from 'typeorm';

export type TenantTableCount = {
  table: string;
  rowCount: number;
};

/** Tables where seed visibility spans buyer + supplier orgs (not only `tenant_id`). */
const CROSS_TENANT_COUNT: Record<
  string,
  (ids: string[]) => { sql: string; params: string[] }
> = {
  buyer_supplier_relationships: (ids) => ({
    sql: `SELECT COUNT(*)::int AS count FROM buyer_supplier_relationships WHERE buyer_tenant_id = ANY($1::uuid[]) OR supplier_tenant_id = ANY($1::uuid[])`,
    params: ids,
  }),
};

export async function countTenantScopedRows(
  dataSource: DataSource,
  tenantId: string | string[],
  tables: string[],
): Promise<TenantTableCount[]> {
  const tenantIds = Array.isArray(tenantId) ? tenantId : [tenantId];
  const results: TenantTableCount[] = [];
  for (const table of tables) {
    const crossFn = CROSS_TENANT_COUNT[table];
    const crossQuery = crossFn?.(tenantIds);
    const [{ count }] = crossQuery
      ? await dataSource.query(crossQuery.sql, [crossQuery.params])
      : await dataSource.query(
          `SELECT COUNT(*)::int AS count FROM "${table}" WHERE tenant_id = ANY($1::uuid[])`,
          [tenantIds],
        );
    results.push({ table, rowCount: count as number });
  }
  return results;
}
