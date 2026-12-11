import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource, EntityManager } from 'typeorm';
import type { LocationImportRow } from './location-import.types';

type ImportJobRow = {
  id: string;
  status: string;
  action: string;
  planned_data: LocationImportRow;
  before_updated_at: Date | string | null;
};

type ExistingLocationRef = { id: string; updated_at: Date | string };

const BUSINESS_RULE_ERROR_CODES = ['23503', '23505', '23514', '22P02', '22001'];

/**
 * Applies previewed import rows to delivery_locations. Owned by the
 * delivery-locations module; the master-data import flow calls
 * applyRow() per row and nothing else.
 */
@Injectable()
export class LocationImportWriterService {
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
        const locked = await this.lockImportRow(manager, rowId);
        if (!locked) return;
        if (locked.action === 'SKIP') {
          await this.markRowSkipped(manager, rowId);
          return;
        }
        const data = locked.planned_data;
        await manager.query(
          'SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))',
          [tenantId, data.code],
        );
        const current = await this.findLocationForUpdate(
          manager,
          tenantId,
          data.code,
        );
        if (this.isPreviewStale(locked, current)) {
          await manager.query(
            "UPDATE import_job_rows SET status='ERROR',error_code='PREVIEW_STALE',error_message='Record changed after preview; validate the file again',processed_at=now() WHERE id=$1",
            [rowId],
          );
          return;
        }
        let locationId: string;
        let action: 'delivery_location.created' | 'delivery_location.updated';
        if (!current) {
          locationId = await this.insertLocation(manager, tenantId, data);
          action = 'delivery_location.created';
        } else {
          await this.updateLocation(manager, current.id, data);
          locationId = current.id;
          action = 'delivery_location.updated';
        }
        await this.markRowCompleted(manager, rowId);
        await this.writeLocationAudit(manager, {
          tenantId,
          importJobId: jobId,
          locationId,
          code: data.code,
          action,
        });
      });
    } catch (error) {
      const code = (error as { driverError?: { code?: string } })?.driverError
        ?.code;
      if (BUSINESS_RULE_ERROR_CODES.includes(code ?? '')) {
        await this.markRowError(
          rowId,
          'BUSINESS_RULE',
          'The row violates a master data rule',
        );
        return;
      }
      throw error;
    }
  }

  private async lockImportRow(
    manager: EntityManager,
    rowId: string,
  ): Promise<ImportJobRow | undefined> {
    const [locked] = await manager.query(
      'SELECT * FROM import_job_rows WHERE id=$1 FOR UPDATE',
      [rowId],
    );
    return locked?.status === 'PREVIEW' ? locked : undefined;
  }

  private async markRowSkipped(manager: EntityManager, rowId: string) {
    await manager.query(
      "UPDATE import_job_rows SET status='SKIPPED',processed_at=now() WHERE id=$1",
      [rowId],
    );
  }

  private async markRowCompleted(manager: EntityManager, rowId: string) {
    await manager.query(
      "UPDATE import_job_rows SET status='COMPLETED',processed_at=now() WHERE id=$1",
      [rowId],
    );
  }

  private async markRowError(
    rowId: string,
    errorCode: string,
    errorMessage: string,
  ) {
    await this.db.query(
      `UPDATE import_job_rows SET status='ERROR',error_code=$2,error_message=$3,processed_at=now()
       WHERE id=$1 AND status='PREVIEW'`,
      [rowId, errorCode, errorMessage],
    );
  }

  private async findLocationForUpdate(
    manager: EntityManager,
    tenantId: string,
    code: string,
  ): Promise<ExistingLocationRef | undefined> {
    const [current] = await manager.query(
      'SELECT id,updated_at FROM delivery_locations WHERE tenant_id=$1 AND code=$2 FOR UPDATE',
      [tenantId, code],
    );
    return current;
  }

  /** A row is stale when the location changed after preview (or appeared meanwhile). */
  private isPreviewStale(
    locked: ImportJobRow,
    current: ExistingLocationRef | undefined,
  ): boolean {
    if (locked.before_updated_at) {
      return (
        !current ||
        new Date(current.updated_at).getTime() !==
          new Date(locked.before_updated_at).getTime()
      );
    }
    return !!current;
  }

  private async insertLocation(
    manager: EntityManager,
    tenantId: string,
    data: LocationImportRow,
  ): Promise<string> {
    const [saved] = await manager.query(
      `INSERT INTO delivery_locations (tenant_id,code,name,address_line1,address_line2,city,postal_code,country,receiving_contact_name,receiving_contact_phone,receiving_contact_email,status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'active') RETURNING id`,
      [
        tenantId,
        data.code,
        data.name,
        data.addressLine1,
        data.addressLine2 ?? null,
        data.city,
        data.postalCode ?? null,
        data.country ?? 'VN',
        data.receivingContactName ?? null,
        data.receivingContactPhone ?? null,
        data.receivingContactEmail ?? null,
      ],
    );
    return saved.id;
  }

  private async updateLocation(
    manager: EntityManager,
    locationId: string,
    data: LocationImportRow,
  ) {
    await manager.query(
      `UPDATE delivery_locations SET name=$2,address_line1=$3,address_line2=COALESCE($4,address_line2),city=$5,postal_code=COALESCE($6,postal_code),country=COALESCE($7,country),receiving_contact_name=COALESCE($8,receiving_contact_name),receiving_contact_phone=COALESCE($9,receiving_contact_phone),receiving_contact_email=COALESCE($10,receiving_contact_email),updated_at=now() WHERE id=$1`,
      [
        locationId,
        data.name,
        data.addressLine1,
        data.addressLine2 ?? null,
        data.city,
        data.postalCode ?? null,
        data.country ?? null,
        data.receivingContactName ?? null,
        data.receivingContactPhone ?? null,
        data.receivingContactEmail ?? null,
      ],
    );
  }

  private async writeLocationAudit(
    manager: EntityManager,
    input: {
      tenantId: string;
      importJobId: string;
      locationId: string;
      code: string;
      action: 'delivery_location.created' | 'delivery_location.updated';
    },
  ) {
    const [job] = await manager.query(
      'SELECT created_by FROM jobs WHERE id=$1',
      [input.importJobId],
    );
    await manager.query(
      `INSERT INTO audit_events (tenant_id,actor_user_id,action,resource_type,resource_id,metadata)
       VALUES ($1,$2,$3,'delivery_location',$4,$5::jsonb)`,
      [
        input.tenantId,
        job.created_by,
        input.action,
        input.locationId,
        JSON.stringify({
          importJobId: input.importJobId,
          code: input.code,
        }),
      ],
    );
  }
}
