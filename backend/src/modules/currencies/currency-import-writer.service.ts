import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource, EntityManager } from 'typeorm';
import {
  handleBusinessRuleError,
  isPreviewStale,
  lockImportRow,
  markRowCompleted,
  markRowSkipped,
} from '../background-jobs/import-job-rows';
import type { CurrencyImportRow } from './currency-import.types';

type ExistingCurrencyRef = { id: string; updated_at: Date | string };

/**
 * Applies previewed import rows to currencies. Owned by the currencies
 * module; the master-data import flow calls applyRow() per row.
 */
@Injectable()
export class CurrencyImportWriterService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  async applyRow(
    rowId: string,
    tenantId: string,
    jobId: string,
  ): Promise<void> {
    try {
      await this.db.transaction(async (manager) => {
        const locked = await lockImportRow<CurrencyImportRow>(manager, rowId);
        if (!locked) return;
        if (locked.action === 'SKIP') {
          await markRowSkipped(manager, rowId);
          return;
        }
        const data = locked.planned_data;
        await manager.query(
          'SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))',
          [tenantId, data.code],
        );
        const current = await this.findCurrencyForUpdate(
          manager,
          tenantId,
          data.code,
        );
        if (isPreviewStale(locked.before_updated_at, current?.updated_at)) {
          await manager.query(
            "UPDATE import_job_rows SET status='ERROR',error_code='PREVIEW_STALE',error_message='Record changed after preview; validate the file again',processed_at=now() WHERE id=$1",
            [rowId],
          );
          return;
        }
        let currencyId: string;
        let action: 'currency.created' | 'currency.updated';
        if (!current) {
          currencyId = await this.insertCurrency(manager, tenantId, data);
          action = 'currency.created';
        } else {
          await this.updateCurrency(manager, current.id, data);
          currencyId = current.id;
          action = 'currency.updated';
        }
        await markRowCompleted(manager, rowId);
        await this.writeCurrencyAudit(manager, {
          tenantId,
          importJobId: jobId,
          currencyId,
          code: data.code,
          action,
        });
      });
    } catch (error) {
      if (await handleBusinessRuleError(this.db, rowId, error)) return;
      throw error;
    }
  }

  private async findCurrencyForUpdate(
    manager: EntityManager,
    tenantId: string,
    code: string,
  ): Promise<ExistingCurrencyRef | undefined> {
    const [current] = await manager.query(
      'SELECT id,updated_at FROM currencies WHERE tenant_id=$1 AND code=$2 FOR UPDATE',
      [tenantId, code],
    );
    return current;
  }

  private async insertCurrency(
    manager: EntityManager,
    tenantId: string,
    data: CurrencyImportRow,
  ): Promise<string> {
    const [saved] = await manager.query(
      `INSERT INTO currencies (tenant_id,code,name,symbol,decimal_places,status)
       VALUES ($1,$2,$3,$4,$5,'active') RETURNING id`,
      [
        tenantId,
        data.code,
        data.name,
        data.symbol ?? null,
        data.decimalPlaces ?? 2,
      ],
    );
    return saved.id;
  }

  private async updateCurrency(
    manager: EntityManager,
    currencyId: string,
    data: CurrencyImportRow,
  ) {
    await manager.query(
      `UPDATE currencies SET name=$2,symbol=COALESCE($3,symbol),decimal_places=COALESCE($4,decimal_places),updated_at=now() WHERE id=$1`,
      [currencyId, data.name, data.symbol ?? null, data.decimalPlaces ?? null],
    );
  }

  private async writeCurrencyAudit(
    manager: EntityManager,
    input: {
      tenantId: string;
      importJobId: string;
      currencyId: string;
      code: string;
      action: 'currency.created' | 'currency.updated';
    },
  ) {
    const [job] = await manager.query(
      'SELECT created_by FROM jobs WHERE id=$1',
      [input.importJobId],
    );
    await manager.query(
      `INSERT INTO audit_events (tenant_id,actor_user_id,action,resource_type,resource_id,metadata)
       VALUES ($1,$2,$3,'currency',$4,$5::jsonb)`,
      [
        input.tenantId,
        job.created_by,
        input.action,
        input.currencyId,
        JSON.stringify({
          importJobId: input.importJobId,
          code: input.code,
        }),
      ],
    );
  }
}
