import type { DataSource } from 'typeorm';

/** Sum |allocated on account − Σ allocated_delta on ledger| per account (PMS-103 sanity check). */
export async function reconcileBudgetLedger(
  dataSource: DataSource,
  tenantId: string,
): Promise<{ delta: string; ok: boolean }> {
  const rows: Array<{ delta: string }> = await dataSource.query(
    `SELECT ABS(
       ba.allocated_amount::numeric
       - COALESCE(SUM(ble.allocated_delta::numeric), 0)
     )::text AS delta
     FROM budget_accounts ba
     LEFT JOIN budget_ledger_entries ble
       ON ble.budget_account_id = ba.id AND ble.tenant_id = ba.tenant_id
     WHERE ba.tenant_id = $1
     GROUP BY ba.id, ba.allocated_amount`,
    [tenantId],
  );
  const worst = rows.reduce(
    (max, r) => Math.max(max, Number.parseFloat(r.delta || '0')),
    0,
  );
  return {
    delta: worst.toFixed(2),
    ok: worst < 0.02,
  };
}