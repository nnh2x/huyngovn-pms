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
import type { UomImportRow } from './uom-import.types';

type ExistingUnitRef = { id: string; updated_at: Date | string };

/**
 * Applies previewed import rows to units_of_measure. Owned by the
 * units-of-measure module; the master-data import flow calls applyRow()
 * per row and nothing else.
 */
@Injectable()
export class UomImportWriterService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  async applyRow(
    rowId: string,
    tenantId: string,
    jobId: string,
  ): Promise<void> {
    try {
      await this.db.transaction(async (manager) => {
        const locked = await lockImportRow<UomImportRow>(manager, rowId);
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
        const current = await this.findUnitForUpdate(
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
        let unitId: string;
        let action: 'unit_of_measure.created' | 'unit_of_measure.updated';
        if (!current) {
          unitId = await this.insertUnit(manager, tenantId, data);
          action = 'unit_of_measure.created';
        } else {
          await this.updateUnit(manager, current.id, data);
          unitId = current.id;
          action = 'unit_of_measure.updated';
        }
        await markRowCompleted(manager, rowId);
        await this.writeUnitAudit(manager, {
          tenantId,
          importJobId: jobId,
          unitId,
          code: data.code,
          action,
        });
      });
    } catch (error) {
      if (await handleBusinessRuleError(this.db, rowId, error)) return;
      throw error;
    }
  }

  private async findUnitForUpdate(
    manager: EntityManager,
    tenantId: string,
    code: string,
  ): Promise<ExistingUnitRef | undefined> {
    const [current] = await manager.query(
      'SELECT id,updated_at FROM units_of_measure WHERE tenant_id=$1 AND code=$2 FOR UPDATE',
      [tenantId, code],
    );
    return current;
  }

  private async insertUnit(
    manager: EntityManager,
    tenantId: string,
    data: UomImportRow,
  ): Promise<string> {
    const [saved] = await manager.query(
      `INSERT INTO units_of_measure (tenant_id,code,name,decimal_precision,rounding_policy,status)
       VALUES ($1,$2,$3,$4,$5,'active') RETURNING id`,
      [
        tenantId,
        data.code,
        data.name,
        data.decimalPrecision ?? 4,
        data.roundingPolicy ?? 'half_up',
      ],
    );
    return saved.id;
  }

  private async updateUnit(
    manager: EntityManager,
    unitId: string,
    data: UomImportRow,
  ) {
    await manager.query(
      `UPDATE units_of_measure SET name=$2,decimal_precision=COALESCE($3,decimal_precision),rounding_policy=COALESCE($4,rounding_policy),updated_at=now() WHERE id=$1`,
      [
        unitId,
        data.name,
        data.decimalPrecision ?? null,
        data.roundingPolicy ?? null,
      ],
    );
  }

  private async writeUnitAudit(
    manager: EntityManager,
    input: {
      tenantId: string;
      importJobId: string;
      unitId: string;
      code: string;
      action: 'unit_of_measure.created' | 'unit_of_measure.updated';
    },
  ) {
    const [job] = await manager.query(
      'SELECT created_by FROM jobs WHERE id=$1',
      [input.importJobId],
    );
    await manager.query(
      `INSERT INTO audit_events (tenant_id,actor_user_id,action,resource_type,resource_id,metadata)
       VALUES ($1,$2,$3,'unit_of_measure',$4,$5::jsonb)`,
      [
        input.tenantId,
        job.created_by,
        input.action,
        input.unitId,
        JSON.stringify({
          importJobId: input.importJobId,
          code: input.code,
        }),
      ],
    );
  }
}
