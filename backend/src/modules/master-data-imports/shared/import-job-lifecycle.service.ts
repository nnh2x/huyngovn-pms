import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';

/**
 * Generic import-job lifecycle shared by every importable entity (items,
 * locations, ...): counters, advisory locking, failure handling and
 * completion notifications. Entity-specific logic lives in the entity
 * module (e.g. ItemsModule); this service knows nothing about items.
 */
@Injectable()
export class ImportJobLifecycleService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  async syncJobCounters(jobId: string): Promise<void> {
    const [counts] = await this.db.query(
      `SELECT count(*) FILTER (WHERE status<>'PREVIEW')::int processed,
      count(*) FILTER (WHERE action='INSERT' AND status='COMPLETED')::int inserted,
      count(*) FILTER (WHERE action='UPDATE' AND status='COMPLETED')::int updated,
      count(*) FILTER (WHERE status='SKIPPED')::int skipped,
      count(*) FILTER (WHERE status='ERROR')::int failed FROM master_data_import_job_rows WHERE import_job_id=$1`,
      [jobId],
    );
    await this.db.query(
      `UPDATE master_data_import_jobs SET processed_rows=$2,inserted_rows=$3,updated_rows=$4,skipped_rows=$5,failed_rows=$6,
      progress=CASE WHEN total_rows=0 THEN 0 ELSE LEAST(99,round($2::int::numeric*100/total_rows)::int) END,stage='upserting',updated_at=now() WHERE id=$1`,
      [
        jobId,
        counts.processed,
        counts.inserted,
        counts.updated,
        counts.skipped,
        counts.failed,
      ],
    );
  }

  async withJobLock<T>(
    jobId: string,
    work: () => Promise<T>,
  ): Promise<T | undefined> {
    const runner = this.db.createQueryRunner();
    await runner.connect();
    try {
      await runner.query('SELECT pg_advisory_lock(hashtext($1),hashtext($2))', [
        'master-data-import',
        jobId,
      ]);
      try {
        return await work();
      } finally {
        await runner.query(
          'SELECT pg_advisory_unlock(hashtext($1),hashtext($2))',
          ['master-data-import', jobId],
        );
      }
    } finally {
      await runner.release();
    }
  }

  async notifyImportJob(
    jobId: string,
    tenantId: string,
    eventType: string,
    message: string,
    route = '/buyer/master/items',
  ) {
    await this.db.transaction(async (manager) => {
      const key = `${eventType}:${jobId}`;
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [key]);
      await manager.query(
        `INSERT INTO outbox_messages (idempotency_key,event_type,payload,status)
        VALUES ($1,$2,$3::jsonb,'sent') ON CONFLICT (idempotency_key) DO NOTHING`,
        [key, eventType, JSON.stringify({ tenantId, jobId })],
      );
      const [outbox] = await manager.query(
        'SELECT id FROM outbox_messages WHERE idempotency_key=$1',
        [key],
      );
      const [job] = await manager.query(
        'SELECT file_name FROM master_data_import_jobs WHERE id=$1',
        [jobId],
      );
      await manager.query(
        `INSERT INTO in_app_notifications (tenant_id,recipient_user_id,event_type,title,body,payload,source_outbox_id)
        SELECT $1,NULL,$2,$3,$4,$5::jsonb,$6 WHERE NOT EXISTS (SELECT 1 FROM in_app_notifications WHERE source_outbox_id=$6)`,
        [
          tenantId,
          eventType,
          'Master Data import update',
          `${job.file_name}: ${message}. Job ${jobId}`,
          JSON.stringify({ jobId, route }),
          outbox.id,
        ],
      );
    });
  }

  async failImportJob(
    jobId: string,
    tenantId: string,
    message: string,
    retrying = false,
    errorCode = 'WORKER_FAILED',
    retryAction: 'VALIDATE' | 'EXECUTE' = 'EXECUTE',
  ) {
    const safeMessage = message.slice(0, 500);
    await this.db.query(
      `UPDATE master_data_import_jobs SET status=$3::text,next_action=$7::text,stage=$4::text,error_code=$5::text,error_message=$6::text,
      completed_at=CASE WHEN $3::text='FAILED' THEN now() ELSE completed_at END,updated_at=now() WHERE id=$1 AND tenant_id=$2`,
      [
        jobId,
        tenantId,
        retrying ? 'RETRYING' : 'FAILED',
        retrying ? 'retrying' : 'failed',
        retrying ? 'WORKER_RETRY' : errorCode,
        safeMessage,
        retryAction,
      ],
    );
    await this.db.query(
      'INSERT INTO master_data_import_job_events (tenant_id,import_job_id,status,stage,message) VALUES ($1,$2,$3,$4,$5)',
      [
        tenantId,
        jobId,
        retrying ? 'RETRYING' : 'FAILED',
        retrying ? 'retrying' : 'failed',
        safeMessage,
      ],
    );
    if (!retrying)
      await this.notifyImportJob(
        jobId,
        tenantId,
        'master_data_import.failed',
        'Import failed',
      );
  }
}
