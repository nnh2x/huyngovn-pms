import type { DataSource, EntityManager } from 'typeorm';

/**
 * Shared operations on import_job_rows used by every entity writer
 * (items, locations, uom, currencies, cost centers, ...). Writers keep
 * only their entity-specific insert/update/audit logic.
 */

export type ImportJobRow<Planned> = {
  id: string;
  status: string;
  action: string;
  planned_data: Planned;
  before_updated_at: Date | string | null;
};

export async function lockImportRow<Planned>(
  manager: EntityManager,
  rowId: string,
): Promise<ImportJobRow<Planned> | undefined> {
  const [locked] = await manager.query(
    'SELECT * FROM import_job_rows WHERE id=$1 FOR UPDATE',
    [rowId],
  );
  return locked?.status === 'PREVIEW' ? locked : undefined;
}

export async function markRowSkipped(manager: EntityManager, rowId: string) {
  await manager.query(
    "UPDATE import_job_rows SET status='SKIPPED',processed_at=now() WHERE id=$1",
    [rowId],
  );
}

export async function markRowCompleted(manager: EntityManager, rowId: string) {
  await manager.query(
    "UPDATE import_job_rows SET status='COMPLETED',processed_at=now() WHERE id=$1",
    [rowId],
  );
}

export async function markRowError(
  db: DataSource,
  rowId: string,
  errorCode: string,
  errorMessage: string,
) {
  await db.query(
    `UPDATE import_job_rows SET status='ERROR',error_code=$2,error_message=$3,processed_at=now()
     WHERE id=$1 AND status='PREVIEW'`,
    [rowId, errorCode, errorMessage],
  );
}

/** A row is stale when the target record changed after preview (or appeared meanwhile). */
export function isPreviewStale(
  beforeUpdatedAt: Date | string | null,
  currentUpdatedAt: Date | string | undefined,
): boolean {
  if (beforeUpdatedAt) {
    return (
      !currentUpdatedAt ||
      new Date(currentUpdatedAt).getTime() !==
        new Date(beforeUpdatedAt).getTime()
    );
  }
  return !!currentUpdatedAt;
}

const BUSINESS_RULE_ERROR_CODES = ['23503', '23505', '23514', '22P02', '22001'];

/**
 * Marks the row as BUSINESS_RULE when the error is a known constraint
 * violation. Returns true when handled; rethrow anything else.
 */
export async function handleBusinessRuleError(
  db: DataSource,
  rowId: string,
  error: unknown,
): Promise<boolean> {
  const code = (error as { driverError?: { code?: string } })?.driverError
    ?.code;
  if (!BUSINESS_RULE_ERROR_CODES.includes(code ?? '')) return false;
  await markRowError(
    db,
    rowId,
    'BUSINESS_RULE',
    'The row violates a master data rule',
  );
  return true;
}
