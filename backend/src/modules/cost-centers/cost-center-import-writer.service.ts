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
import type { CostCenterImportRow } from './cost-center-import.types';

type ExistingCostCenterRef = { id: string; updated_at: Date | string };

/**
 * Applies previewed import rows to cost_centers. Owned by the cost-centers
 * module; the master-data import flow calls applyRow() per row. Parent
 * cost centers are resolved by code at write time, so import files must
 * list parents before children.
 */
@Injectable()
export class CostCenterImportWriterService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  async applyRow(
    rowId: string,
    tenantId: string,
    jobId: string,
  ): Promise<void> {
    try {
      await this.db.transaction(async (manager) => {
        const locked = await lockImportRow<CostCenterImportRow>(manager, rowId);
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
        const current = await this.findCostCenterForUpdate(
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
        let parentId: string | null = null;
        if (data.parentCode) {
          const [parent] = await manager.query(
            'SELECT id FROM cost_centers WHERE tenant_id=$1 AND code=$2',
            [tenantId, data.parentCode],
          );
          if (!parent) {
            await manager.query(
              "UPDATE import_job_rows SET status='ERROR',error_code='BUSINESS_RULE',error_message='Parent cost center not found: $2',processed_at=now() WHERE id=$1",
              [rowId, data.parentCode],
            );
            return;
          }
          parentId = parent.id;
        }
        let costCenterId: string;
        let action: 'cost_center.created' | 'cost_center.updated';
        if (!current) {
          costCenterId = await this.insertCostCenter(
            manager,
            tenantId,
            data,
            parentId,
          );
          action = 'cost_center.created';
        } else {
          await this.updateCostCenter(manager, current.id, data, parentId);
          costCenterId = current.id;
          action = 'cost_center.updated';
        }
        await markRowCompleted(manager, rowId);
        await this.writeCostCenterAudit(manager, {
          tenantId,
          importJobId: jobId,
          costCenterId,
          code: data.code,
          action,
        });
      });
    } catch (error) {
      if (await handleBusinessRuleError(this.db, rowId, error)) return;
      throw error;
    }
  }

  private async findCostCenterForUpdate(
    manager: EntityManager,
    tenantId: string,
    code: string,
  ): Promise<ExistingCostCenterRef | undefined> {
    const [current] = await manager.query(
      'SELECT id,updated_at FROM cost_centers WHERE tenant_id=$1 AND code=$2 FOR UPDATE',
      [tenantId, code],
    );
    return current;
  }

  private async insertCostCenter(
    manager: EntityManager,
    tenantId: string,
    data: CostCenterImportRow,
    parentId: string | null,
  ): Promise<string> {
    const [saved] = await manager.query(
      `INSERT INTO cost_centers (tenant_id,code,name,parent_id,status)
       VALUES ($1,$2,$3,$4,'active') RETURNING id`,
      [tenantId, data.code, data.name, parentId],
    );
    return saved.id;
  }

  private async updateCostCenter(
    manager: EntityManager,
    costCenterId: string,
    data: CostCenterImportRow,
    parentId: string | null,
  ) {
    await manager.query(
      `UPDATE cost_centers SET name=$2,parent_id=COALESCE($3,parent_id),updated_at=now() WHERE id=$1`,
      [costCenterId, data.name, parentId],
    );
  }

  private async writeCostCenterAudit(
    manager: EntityManager,
    input: {
      tenantId: string;
      importJobId: string;
      costCenterId: string;
      code: string;
      action: 'cost_center.created' | 'cost_center.updated';
    },
  ) {
    const [job] = await manager.query(
      'SELECT created_by FROM jobs WHERE id=$1',
      [input.importJobId],
    );
    await manager.query(
      `INSERT INTO audit_events (tenant_id,actor_user_id,action,resource_type,resource_id,metadata)
       VALUES ($1,$2,$3,'cost_center',$4,$5::jsonb)`,
      [
        input.tenantId,
        job.created_by,
        input.action,
        input.costCenterId,
        JSON.stringify({
          importJobId: input.importJobId,
          code: input.code,
        }),
      ],
    );
  }
}
