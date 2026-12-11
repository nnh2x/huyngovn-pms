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
import type { ItemImportRow } from './item-import.types';

type ExistingItemRef = { id: string; updated_at: Date | string };

/**
 * Applies previewed import rows to item_masters. Owned by the items module;
 * the master-data import flow calls applyRow() per row and nothing else.
 */
@Injectable()
export class ItemImportWriterService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  /**
   * Applies one previewed import row inside a transaction:
   * SKIP -> skipped, stale -> error, otherwise insert/update + audit.
   * Constraint violations become BUSINESS_RULE row errors; other errors throw.
   */
  async applyRow(
    rowId: string,
    tenantId: string,
    jobId: string,
  ): Promise<void> {
    try {
      await this.db.transaction(async (manager) => {
        const locked = await lockImportRow<ItemImportRow>(manager, rowId);
        if (!locked) return;
        if (locked.action === 'SKIP') {
          await markRowSkipped(manager, rowId);
          return;
        }
        const data = locked.planned_data;
        await manager.query(
          'SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))',
          [tenantId, data.itemCode],
        );
        const current = await this.findItemForUpdate(
          manager,
          tenantId,
          data.itemCode,
        );
        if (isPreviewStale(locked.before_updated_at, current?.updated_at)) {
          await manager.query(
            "UPDATE import_job_rows SET status='ERROR',error_code='PREVIEW_STALE',error_message='Record changed after preview; validate the file again',processed_at=now() WHERE id=$1",
            [rowId],
          );
          return;
        }
        let itemId: string;
        let action: 'item_master.created' | 'item_master.updated';
        if (!current) {
          itemId = await this.insertItem(manager, tenantId, data);
          action = 'item_master.created';
        } else {
          await this.updateItem(manager, current.id, data);
          itemId = current.id;
          action = 'item_master.updated';
        }
        await markRowCompleted(manager, rowId);
        await this.writeItemAudit(manager, {
          tenantId,
          importJobId: jobId,
          itemId,
          itemCode: data.itemCode,
          action,
        });
      });
    } catch (error) {
      if (await handleBusinessRuleError(this.db, rowId, error)) return;
      throw error;
    }
  }

  private async findItemForUpdate(
    manager: EntityManager,
    tenantId: string,
    itemCode: string,
  ): Promise<ExistingItemRef | undefined> {
    const [current] = await manager.query(
      'SELECT id,updated_at FROM item_masters WHERE tenant_id=$1 AND item_code=$2 FOR UPDATE',
      [tenantId, itemCode],
    );
    return current;
  }

  private async insertItem(
    manager: EntityManager,
    tenantId: string,
    data: ItemImportRow,
  ): Promise<string> {
    const [saved] = await manager.query(
      `INSERT INTO item_masters (tenant_id,item_code,name,item_type,default_uom_code,default_tax_rate,non_catalog_request,status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'active') RETURNING id`,
      [
        tenantId,
        data.itemCode,
        data.name,
        data.itemType ?? 'goods',
        data.defaultUomCode ?? null,
        data.defaultTaxRate?.toFixed(2) ?? null,
        data.nonCatalogRequest ?? false,
      ],
    );
    return saved.id;
  }

  private async updateItem(
    manager: EntityManager,
    itemId: string,
    data: ItemImportRow,
  ) {
    await manager.query(
      `UPDATE item_masters SET name=$2,item_type=COALESCE($3,item_type),default_uom_code=COALESCE($4,default_uom_code),
       default_tax_rate=COALESCE($5,default_tax_rate),non_catalog_request=COALESCE($6,non_catalog_request),updated_at=now() WHERE id=$1`,
      [
        itemId,
        data.name,
        data.itemType ?? null,
        data.defaultUomCode ?? null,
        data.defaultTaxRate?.toFixed(2) ?? null,
        data.nonCatalogRequest ?? null,
      ],
    );
  }

  private async writeItemAudit(
    manager: EntityManager,
    input: {
      tenantId: string;
      importJobId: string;
      itemId: string;
      itemCode: string;
      action: 'item_master.created' | 'item_master.updated';
    },
  ) {
    const [job] = await manager.query(
      'SELECT created_by FROM jobs WHERE id=$1',
      [input.importJobId],
    );
    await manager.query(
      `INSERT INTO audit_events (tenant_id,actor_user_id,action,resource_type,resource_id,metadata)
       VALUES ($1,$2,$3,'item_master',$4,$5::jsonb)`,
      [
        input.tenantId,
        job.created_by,
        input.action,
        input.itemId,
        JSON.stringify({
          importJobId: input.importJobId,
          itemCode: input.itemCode,
        }),
      ],
    );
  }
}
