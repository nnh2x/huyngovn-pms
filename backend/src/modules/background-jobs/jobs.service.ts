import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { InjectDataSource } from '@nestjs/typeorm';
import type { Queue } from 'bullmq';
import { DataSource } from 'typeorm';
import { randomUUID } from 'node:crypto';
import ExcelJS from 'exceljs';
import { safeExcelValue } from '../master-data-imports/shared/excel-safety';
import { QUEUE_NAMES } from '../../infrastructure/queue/queue-names';
import { S3ObjectStorage } from '../../infrastructure/storage/s3-object-storage.service';
import { assertTenantAccess } from '../tenants/tenant-access';
import type { RequestUser } from '../auth/jwt.strategy';
import type {
  BackgroundJob,
  BackgroundJobFilePreview,
  ImportPreviewRecord,
  ValidateImportHooks,
} from './background-jobs.types';

const DEFAULT_JOB_ROUTE = '/buyer/master/import-history';
const MAX_IMPORT_ROWS = 20_000;
const PREVIEW_PAGE_SIZE = 50;
const SYSTEM_COLUMNS = new Set([
  'Excel Row Number',
  'Action',
  'Processing Status',
  'Error Code',
  'Error Message',
  'Changed Fields',
  'Processed At',
]);
const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * Generic background-job provider: queue scheduling, lifecycle (counters,
 * locking, failure, notifications, reconciliation) and job/file queries.
 * Feature modules (master-data imports, transaction-data imports, ...)
 * create rows in `jobs`, enqueue via schedule(), and register a
 * BackgroundJobHandler for their job_type.
 */
@Injectable()
export class JobsService implements OnModuleInit, OnModuleDestroy {
  private reconcileTimer?: NodeJS.Timeout;
  private nextCleanupAt = 0;

  constructor(
    @InjectDataSource() private readonly db: DataSource,
    @InjectQueue(QUEUE_NAMES.backgroundJobs)
    private readonly queue: Queue,
    private readonly storage: S3ObjectStorage,
  ) {}

  onModuleInit(): void {
    this.reconcileTimer = setInterval(() => void this.reconcile(), 5000);
    this.reconcileTimer.unref();
    void this.reconcile();
  }

  onModuleDestroy(): void {
    if (this.reconcileTimer) clearInterval(this.reconcileTimer);
  }

  tenantId(user: RequestUser): string {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  async schedule(jobId: string, name?: 'validate' | 'execute') {
    try {
      const [row] = await this.db.query(
        'SELECT tenant_id,job_type,entity_type,next_action,queue_generation FROM jobs WHERE id=$1',
        [jobId],
      );
      if (!row) return;
      const actionName =
        name ?? (row.next_action === 'EXECUTE' ? 'execute' : 'validate');
      const action = actionName.toUpperCase();
      await this.queue.add(
        `${row.job_type}.${actionName}`,
        {
          jobId,
          tenantId: row.tenant_id,
          jobType: row.job_type,
          entityType: row.entity_type,
          action,
        },
        {
          jobId: `${jobId}_${actionName}_${row.queue_generation}`,
          attempts: Math.max(
            1,
            Number(
              process.env.BACKGROUND_JOB_ATTEMPTS ??
                process.env.MASTER_DATA_IMPORT_ATTEMPTS ??
                3,
            ),
          ),
          backoff: { type: 'exponential', delay: 1500 },
          removeOnComplete: { age: 86400, count: 1000 },
          removeOnFail: false,
        },
      );
    } catch {
      // PostgreSQL stays authoritative; the reconciliation timer schedules this job later.
    }
  }

  private async reconcile() {
    try {
      const stale = await this.db.query(`WITH stuck AS (
        SELECT id,status FROM jobs
        WHERE status IN ('VALIDATING','PROCESSING','GENERATING_RESULT') AND updated_at < now() - interval '5 minutes'
        FOR UPDATE SKIP LOCKED
      ) UPDATE jobs j SET status='RETRYING',next_action=CASE WHEN stuck.status='VALIDATING' THEN 'VALIDATE' ELSE 'EXECUTE' END,
        queue_generation=queue_generation+1,stage='worker_recovery',updated_at=now()
        FROM stuck WHERE j.id=stuck.id RETURNING j.tenant_id,j.id,j.next_action`);
      for (const row of stale)
        await this.db.query(
          `INSERT INTO job_events (tenant_id,job_id,status,stage,message)
        VALUES ($1,$2,'RETRYING','worker_recovery','Recovered after worker interruption')`,
          [row.tenant_id, row.id],
        );
      const rows = await this.db.query<
        Array<{ id: string; status: string; next_action: string }>
      >(
        `SELECT id,status,next_action FROM jobs
         WHERE status IN ('QUEUED','RETRYING') ORDER BY created_at LIMIT 50`,
      );
      for (const row of rows)
        await this.schedule(
          row.id,
          row.next_action === 'EXECUTE' ? 'execute' : 'validate',
        );
      if (Date.now() >= this.nextCleanupAt) {
        this.nextCleanupAt = Date.now() + 60_000;
        await this.cleanupExpiredJobs();
      }
    } catch {
      // Database/Redis outages are retried on the next reconciliation tick.
    }
  }

  private async cleanupExpiredJobs() {
    const expired = await this.db.query(
      `UPDATE jobs SET status='EXPIRED',stage='expired',completed_at=now(),updated_at=now()
       WHERE status='AWAITING_CONFIRMATION' AND expires_at < now() RETURNING tenant_id,id`,
    );
    for (const job of expired)
      await this.db.query(
        `INSERT INTO job_events (tenant_id,job_id,status,stage,message)
         VALUES ($1,$2,'EXPIRED','expired','Import preview expired before confirmation')`,
        [job.tenant_id, job.id],
      );
    const jobs = await this.db
      .query(`SELECT id FROM jobs WHERE expires_at < now()
      AND status IN ('COMPLETED','PARTIALLY_COMPLETED','FAILED','CANCELLED','EXPIRED') LIMIT 25`);
    for (const job of jobs) {
      const files = await this.db.query(
        'SELECT id,storage_key FROM job_files WHERE job_id=$1',
        [job.id],
      );
      let complete = true;
      for (const file of files) {
        try {
          await this.storage.delete(file.storage_key);
        } catch {
          complete = false;
        }
        if (complete)
          await this.db.query('DELETE FROM job_files WHERE id=$1', [file.id]);
      }
      if (complete)
        await this.db.query(
          "UPDATE jobs SET status='EXPIRED',stage='expired',updated_at=now() WHERE id=$1",
          [job.id],
        );
    }
  }

  async syncJobCounters(jobId: string): Promise<void> {
    const [counts] = await this.db.query(
      `SELECT count(*) FILTER (WHERE status<>'PREVIEW')::int processed,
      count(*) FILTER (WHERE action='INSERT' AND status='COMPLETED')::int inserted,
      count(*) FILTER (WHERE action='UPDATE' AND status='COMPLETED')::int updated,
      count(*) FILTER (WHERE status='SKIPPED')::int skipped,
      count(*) FILTER (WHERE status='ERROR')::int failed FROM import_job_rows WHERE job_id=$1`,
      [jobId],
    );
    await this.db.query(
      `UPDATE jobs SET processed_rows=$2,inserted_rows=$3,updated_rows=$4,skipped_rows=$5,failed_rows=$6,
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
        'background-job',
        jobId,
      ]);
      try {
        return await work();
      } finally {
        await runner.query(
          'SELECT pg_advisory_unlock(hashtext($1),hashtext($2))',
          ['background-job', jobId],
        );
      }
    } finally {
      await runner.release();
    }
  }

  async notifyJob(
    jobId: string,
    tenantId: string,
    eventType: string,
    message: string,
    route: string = DEFAULT_JOB_ROUTE,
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
        'SELECT file_name FROM jobs WHERE id=$1',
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

  async failJob(
    jobId: string,
    tenantId: string,
    message: string,
    retrying = false,
    errorCode = 'WORKER_FAILED',
    retryAction: 'VALIDATE' | 'EXECUTE' = 'EXECUTE',
    route: string = DEFAULT_JOB_ROUTE,
  ) {
    const safeMessage = message.slice(0, 500);
    await this.db.query(
      `UPDATE jobs SET status=$3::text,next_action=$7::text,stage=$4::text,error_code=$5::text,error_message=$6::text,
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
      'INSERT INTO job_events (tenant_id,job_id,status,stage,message) VALUES ($1,$2,$3,$4,$5)',
      [
        tenantId,
        jobId,
        retrying ? 'RETRYING' : 'FAILED',
        retrying ? 'retrying' : 'failed',
        safeMessage,
      ],
    );
    if (!retrying)
      await this.notifyJob(
        jobId,
        tenantId,
        'master_data_import.failed',
        'Import failed',
        route,
      );
  }

  /** Appends one entry to the job's persistent log (job_events). */
  async logEvent(
    tenantId: string,
    jobId: string,
    status: string,
    stage: string,
    message: string,
  ) {
    await this.db.query(
      'INSERT INTO job_events (tenant_id,job_id,status,stage,message) VALUES ($1,$2,$3,$4,$5)',
      [tenantId, jobId, status, stage, message],
    );
  }

  /** Stores a generated artifact workbook and upserts its job_files row. */
  async saveArtifact(
    jobId: string,
    tenantId: string,
    fileType: string,
    fileName: string,
    bytes: Buffer,
  ) {
    const mimeType =
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    const key = `${tenantId}/${jobId}/${fileType}.xlsx`;
    await this.storage.put(key, bytes, mimeType);
    const [job] = await this.db.query(
      'SELECT expires_at FROM jobs WHERE id=$1',
      [jobId],
    );
    await this.db.query(
      `INSERT INTO job_files (tenant_id,job_id,file_type,original_file_name,storage_key,mime_type,file_size,checksum,expires_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (job_id,file_type) DO UPDATE
      SET original_file_name=EXCLUDED.original_file_name,storage_key=EXCLUDED.storage_key,file_size=EXCLUDED.file_size,checksum=EXCLUDED.checksum,expires_at=EXCLUDED.expires_at,created_at=now()`,
      [
        tenantId,
        jobId,
        fileType,
        fileName,
        key,
        mimeType,
        bytes.length,
        this.storage.checksum(bytes),
        job.expires_at,
      ],
    );
  }

  /**
   * Generic import execution pipeline shared by every importable entity:
   * PROCESSING transition -> batched row application via the entity hook ->
   * counter sync -> artifact generation hook -> terminal status + log +
   * notification. Entity logic is only `applyRow` and `generateArtifacts`.
   */
  async executeImportJob(
    jobId: string,
    tenantId: string,
    hooks: {
      applyRow(row: { id: string }): Promise<void>;
      generateArtifacts(jobId: string, tenantId: string): Promise<void>;
      notifyRoute?: string;
    },
  ) {
    const [job] = await this.db.query(
      `UPDATE jobs SET status='PROCESSING',stage='upserting',progress=0,processed_rows=0,started_at=COALESCE(started_at,now()),updated_at=now()
      WHERE id=$1 AND tenant_id=$2 AND status IN ('QUEUED','RETRYING','PROCESSING','GENERATING_RESULT') AND next_action='EXECUTE' RETURNING *`,
      [jobId, tenantId],
    );
    if (!job) return;
    const rows = await this.db.query(
      "SELECT * FROM import_job_rows WHERE job_id=$1 AND status='PREVIEW' ORDER BY row_number",
      [jobId],
    );
    const batchSize = Math.max(
      1,
      Math.min(
        500,
        Number(
          process.env.BACKGROUND_JOB_BATCH_SIZE ??
            process.env.MASTER_DATA_IMPORT_BATCH_SIZE ??
            100,
        ),
      ),
    );
    for (let i = 0; i < rows.length; i += batchSize) {
      const batch = rows.slice(i, i + batchSize);
      for (const row of batch) await hooks.applyRow(row);
      await this.syncJobCounters(jobId);
    }
    // Recompute counters from rows even when a retry found no PREVIEW rows
    // left (a previous attempt already applied them).
    await this.syncJobCounters(jobId);
    await this.db.query(
      "UPDATE jobs SET status='GENERATING_RESULT',stage='generating_result',updated_at=now() WHERE id=$1",
      [jobId],
    );
    await this.logEvent(
      tenantId,
      jobId,
      'GENERATING_RESULT',
      'generating_result',
      'Generating result file',
    );
    await hooks.generateArtifacts(jobId, tenantId);
    const [summary] = await this.db.query(
      'SELECT failed_rows,processed_rows FROM jobs WHERE id=$1',
      [jobId],
    );
    const terminal = Number(summary.failed_rows)
      ? Number(summary.processed_rows)
        ? 'PARTIALLY_COMPLETED'
        : 'FAILED'
      : 'COMPLETED';
    await this.db.query(
      'UPDATE jobs SET status=$2,stage=$2,progress=100,completed_at=now(),updated_at=now() WHERE id=$1',
      [jobId, terminal],
    );
    await this.logEvent(tenantId, jobId, terminal, terminal, 'Import finished');
    await this.notifyJob(
      jobId,
      tenantId,
      terminal === 'COMPLETED'
        ? `${job.job_type}.completed`
        : `${job.job_type}.failed`,
      `Import ${terminal.toLowerCase().replace('_', ' ')}`,
      hooks.notifyRoute,
    );
  }

  async createJob(input: {
    user: RequestUser;
    entityType: string;
    jobType: string;
    file: Express.Multer.File;
    idempotencyKey?: string;
    storageKeyPrefix: string;
    maxActivePerTenant: number;
    retentionDays: number;
    lockKey: string;
  }) {
    const { user, file } = input;
    const tenantId = this.tenantId(user);
    if (!process.env.REDIS_URL)
      throw new ServiceUnavailableException('Import queue is not configured');
    if (!file.buffer?.length || file.size > 20 * 1024 * 1024)
      throw new BadRequestException(
        'Excel file must be between 1 byte and 20 MB',
      );
    if (
      !file.originalname.toLowerCase().endsWith('.xlsx') ||
      ![XLSX_MIME, 'application/octet-stream'].includes(file.mimetype)
    ) {
      throw new BadRequestException('Only .xlsx files are supported');
    }
    const idempotencyKey = (input.idempotencyKey ?? randomUUID()).slice(0, 128);
    const checksum = this.storage.checksum(file.buffer);
    const existing = await this.db.query(
      'SELECT * FROM jobs WHERE tenant_id=$1 AND idempotency_key=$2',
      [tenantId, idempotencyKey],
    );
    if (existing[0]) {
      if (existing[0].checksum !== checksum)
        throw new ConflictException(
          'Idempotency key was already used for another file',
        );
      void this.schedule(existing[0].id);
      return this.get(existing[0].id, user);
    }
    const id = randomUUID();
    const safeName = file.originalname
      .replace(/[\\/\r\n\0]/g, '_')
      .slice(0, 255);
    const storageKey = `${tenantId}/${input.storageKeyPrefix}/${id}/ORIGINAL.xlsx`;
    const expiresAt = new Date(
      Date.now() + Math.max(1, input.retentionDays) * 86_400_000,
    );
    await this.storage.put(storageKey, file.buffer, XLSX_MIME);
    try {
      await this.db.transaction(async (manager) => {
        await manager.query(
          'SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))',
          [input.lockKey, tenantId],
        );
        const [active] = await manager.query(
          `SELECT count(*)::int AS count FROM jobs
           WHERE tenant_id=$1 AND status IN ('QUEUED','VALIDATING','AWAITING_CONFIRMATION','PROCESSING','GENERATING_RESULT','RETRYING')`,
          [tenantId],
        );
        if (Number(active.count) >= Math.max(1, input.maxActivePerTenant)) {
          throw new HttpException(
            'Tenant has reached its active import job limit',
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }
        await manager.query(
          `INSERT INTO jobs (id,tenant_id,entity_type,file_name,checksum,status,stage,created_by,idempotency_key,expires_at,job_type)
           VALUES ($1,$2,$3,$4,$5,'QUEUED','upload_received',$6,$7,$8,$9)`,
          [
            id,
            tenantId,
            input.entityType,
            safeName,
            checksum,
            user.sub,
            idempotencyKey,
            expiresAt,
            input.jobType,
          ],
        );
        await manager.query(
          `INSERT INTO job_files (tenant_id,job_id,file_type,original_file_name,storage_key,mime_type,file_size,checksum,expires_at)
           VALUES ($1,$2,'ORIGINAL',$3,$4,$5,$6,$7,$8)`,
          [
            tenantId,
            id,
            safeName,
            storageKey,
            XLSX_MIME,
            file.size,
            checksum,
            expiresAt,
          ],
        );
        await manager.query(
          `INSERT INTO job_events (tenant_id,job_id,status,stage,message)
           VALUES ($1,$2,'QUEUED','upload_received','Upload accepted')`,
          [tenantId, id],
        );
      });
    } catch (error) {
      await this.storage.delete(storageKey).catch(() => undefined);
      throw error;
    }
    void this.schedule(id);
    return this.get(id, user);
  }

  async previewRows(id: string, user: RequestUser, page = 1) {
    const job = await this.get(id, user);
    const rows = await this.db.query(
      `SELECT row_number AS "rowNumber",source_data AS "sourceData",planned_data AS "plannedData",before_data AS "beforeData",action,status,error_code AS "errorCode",error_message AS "errorMessage",changed_fields AS "changedFields"
       FROM import_job_rows WHERE job_id=$1 AND tenant_id=$2 ORDER BY row_number LIMIT $3 OFFSET $4`,
      [
        id,
        job.tenantId,
        PREVIEW_PAGE_SIZE,
        (Math.max(1, page) - 1) * PREVIEW_PAGE_SIZE,
      ],
    );
    return {
      rows,
      page,
      limit: PREVIEW_PAGE_SIZE,
      total: job.totalRows,
      previewVersion: job.previewVersion,
    };
  }

  async confirmJob(id: string, previewVersion: number, user: RequestUser) {
    const tenantId = this.tenantId(user);
    if (!Number.isInteger(previewVersion))
      throw new BadRequestException('Preview version is required');
    const changed = await this.db.query(
      `UPDATE jobs SET status='QUEUED',next_action='EXECUTE',queue_generation=queue_generation+1,stage='execution_queued',updated_at=now()
       WHERE id=$1 AND tenant_id=$2 AND status='AWAITING_CONFIRMATION' AND preview_version=$3 RETURNING id`,
      [id, tenantId, previewVersion],
    );
    if (!changed[0])
      throw new ConflictException(
        'Job is no longer awaiting confirmation or its preview changed',
      );
    await this.logEvent(
      tenantId,
      id,
      'QUEUED',
      'execution_queued',
      'Execution confirmed',
    );
    void this.schedule(id, 'execute');
    return this.get(id, user);
  }

  async updateFilePreview(
    id: string,
    fileId: string,
    user: RequestUser,
    sheetIndex: number,
    cells: Array<{ r: number; c: number; value: string }>,
  ) {
    const job = await this.get(id, user);
    const [file] = await this.db.query(
      'SELECT * FROM job_files WHERE id=$1 AND job_id=$2 AND tenant_id=$3',
      [fileId, id, job.tenantId],
    );
    if (!file) throw new NotFoundException('Import file not found');
    if (file.file_type !== 'ORIGINAL')
      throw new BadRequestException(
        'Only the uploaded original file can be edited',
      );
    const buffer = await this.storage.get(file.storage_key);
    if (this.storage.checksum(buffer) !== file.checksum)
      throw new ConflictException(
        'Stored import file failed its integrity check',
      );
    const workbook = new ExcelJS.Workbook();
    try {
      await workbook.xlsx.load(toExcelBuffer(buffer));
    } catch {
      throw new BadRequestException(
        'Workbook could not be parsed as a valid Excel file',
      );
    }
    const sheets = workbook.worksheets;
    if (!sheets.length)
      throw new BadRequestException('Workbook has no worksheet');
    const activeIndex = Math.min(
      Math.max(0, Number.isFinite(sheetIndex) ? sheetIndex : 0),
      sheets.length - 1,
    );
    const sheet = sheets[activeIndex];
    for (const cell of cells) {
      if (
        !Number.isInteger(cell.r) ||
        !Number.isInteger(cell.c) ||
        cell.r < 0 ||
        cell.c < 0 ||
        cell.r > 10000 ||
        cell.c > 31
      )
        throw new BadRequestException(
          'Invalid cell coordinates in preview save',
        );
      sheet.getCell(cell.r + 1, cell.c + 1).value =
        cell.value === '' ? null : cell.value;
    }
    const updated = Buffer.from(await workbook.xlsx.writeBuffer());
    const checksum = this.storage.checksum(updated);
    await this.storage.put(file.storage_key, updated, XLSX_MIME);
    await this.db.transaction(async (manager) => {
      await manager.query(
        'UPDATE job_files SET file_size=$2,checksum=$3 WHERE id=$1',
        [fileId, updated.length, checksum],
      );
      const staleRows = await manager.query(
        `SELECT storage_key FROM job_files
         WHERE job_id=$1 AND file_type<>'ORIGINAL'`,
        [id],
      );
      await manager.query(
        `DELETE FROM job_files
         WHERE job_id=$1 AND file_type<>'ORIGINAL'`,
        [id],
      );
      await manager.query('DELETE FROM import_job_rows WHERE job_id=$1', [id]);
      await manager.query(
        `UPDATE jobs SET status='QUEUED',stage='upload_received',next_action='VALIDATE',
         queue_generation=queue_generation+1,preview_version=preview_version+1,progress=0,total_rows=0,
         processed_rows=0,inserted_rows=0,updated_rows=0,skipped_rows=0,failed_rows=0,
         error_code=NULL,error_message=NULL,started_at=NULL,completed_at=NULL,updated_at=now()
         WHERE id=$1`,
        [id],
      );
      await manager.query(
        `INSERT INTO job_events (tenant_id,job_id,status,stage,message)
         VALUES ($1,$2,'QUEUED','upload_received','File edited in preview; validation will rerun')`,
        [job.tenantId, id],
      );
      for (const row of staleRows) {
        if (row?.storage_key)
          await this.storage.delete(row.storage_key).catch(() => undefined);
      }
    });
    await this.schedule(id, 'validate');
    return this.previewFile(id, fileId, user, activeIndex);
  }

  /**
   * Generic import validation pipeline: load + parse the original workbook,
   * map each row through the entity hook, persist preview rows, delegate
   * artifact building to the hook, then move the job to
   * AWAITING_CONFIRMATION. Entity rules live in the hook's mapRow.
   */
  async validateImportJob(
    jobId: string,
    tenantId: string,
    hooks: ValidateImportHooks,
  ) {
    const [job] = await this.db.query(
      `UPDATE jobs SET status='VALIDATING',stage='parsing',started_at=COALESCE(started_at,now()),updated_at=now()
      WHERE id=$1 AND tenant_id=$2 AND status IN ('QUEUED','RETRYING') AND next_action='VALIDATE' RETURNING *`,
      [jobId, tenantId],
    );
    if (!job) return;
    const [file] = await this.db.query(
      "SELECT storage_key,checksum FROM job_files WHERE job_id=$1 AND file_type='ORIGINAL'",
      [jobId],
    );
    const workbook = new ExcelJS.Workbook();
    const original = await this.storage.get(file.storage_key);
    if (this.storage.checksum(original) !== file.checksum)
      throw new BadRequestException(
        'Workbook checksum does not match the uploaded file',
      );
    try {
      await workbook.xlsx.load(toExcelBuffer(original));
    } catch {
      throw new BadRequestException(
        'Workbook could not be parsed as a valid Excel file',
      );
    }
    const sheet = workbook.worksheets[0];
    if (!sheet) throw new BadRequestException('Workbook has no worksheet');
    if (sheet.columnCount > 32)
      throw new BadRequestException('Workbook has too many columns');
    const headers: string[] = Array.from(
      { length: sheet.columnCount },
      (_, index) =>
        sheet
          .getRow(1)
          .getCell(index + 1)
          .text.trim(),
    );
    if (
      headers.some((header) => !header) ||
      new Set(headers).size !== headers.length
    )
      throw new BadRequestException(
        'Workbook headers must be non-empty and unique',
      );
    const dataHeaders = headers.filter((header) => !SYSTEM_COLUMNS.has(header));
    if (hooks.requiredColumns.some((header) => !dataHeaders.includes(header)))
      throw new BadRequestException(
        `Required columns: ${hooks.requiredColumns.join(', ')}`,
      );
    const input = [] as Array<{
      rowNumber: number;
      raw: Record<string, string>;
      hasFormula: boolean;
    }>;
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const raw: Record<string, string> = {};
      let hasFormula = false;
      dataHeaders.forEach((header) => {
        const index = headers.indexOf(header);
        const cell = row.getCell(index + 1);
        if (cell.type === ExcelJS.ValueType.Formula) hasFormula = true;
        if (header) raw[header] = cell.text.trim();
      });
      if (Object.values(raw).some((value) => value !== ''))
        input.push({ rowNumber, raw, hasFormula });
    });
    const maxRows = hooks.maxRows ?? MAX_IMPORT_ROWS;
    if (!input.length || input.length > maxRows)
      throw new BadRequestException(
        `Workbook must contain 1-${maxRows} data rows`,
      );
    await this.db.query(
      "UPDATE jobs SET total_rows=$2,stage='validating_rows',updated_at=now() WHERE id=$1 AND status='VALIDATING'",
      [jobId, input.length],
    );
    const keys = input
      .map(({ raw }) => hooks.businessKey(raw))
      .filter((key): key is string => Boolean(key));
    const existingByKey = await hooks.fetchExisting(tenantId, keys);
    const records: ImportPreviewRecord[] = [];
    for (const [rowIndex, { rowNumber, raw, hasFormula }] of input.entries()) {
      const record = await hooks.mapRow({
        rowNumber,
        raw,
        hasFormula,
        existing: existingByKey.get(hooks.businessKey(raw)),
      });
      records.push(record);
      if ((rowIndex + 1) % 100 === 0 || rowIndex + 1 === input.length) {
        await this.db.query(
          "UPDATE jobs SET processed_rows=$2,progress=$3,updated_at=now() WHERE id=$1 AND status='VALIDATING'",
          [
            jobId,
            rowIndex + 1,
            Math.floor(((rowIndex + 1) * 100) / input.length),
          ],
        );
      }
    }
    await this.db.transaction(async (manager) => {
      await manager.query('DELETE FROM import_job_rows WHERE job_id=$1', [
        jobId,
      ]);
      await manager.query(
        `INSERT INTO import_job_rows (tenant_id,job_id,row_number,source_data,planned_data,before_data,action,status,error_code,error_message,changed_fields,before_updated_at)
         SELECT $1,$2,row_number,source_data,planned_data,before_data,action,status,error_code,error_message,changed_fields,before_updated_at
         FROM jsonb_to_recordset($3::jsonb) AS rows(
           row_number integer,source_data jsonb,planned_data jsonb,before_data jsonb,action text,status text,
           error_code text,error_message text,changed_fields jsonb,before_updated_at timestamptz
         )`,
        [
          tenantId,
          jobId,
          JSON.stringify(
            records.map((row) => ({
              row_number: row.rowNumber,
              source_data: row.raw,
              planned_data: row.planned,
              before_data: row.before,
              action: row.action,
              status: row.error ? 'ERROR' : 'PREVIEW',
              error_code: row.errorCode,
              error_message: row.error,
              changed_fields: row.changedFields,
              before_updated_at: row.beforeUpdatedAt,
            })),
          ),
        ],
      );
    });
    await hooks.createArtifacts(jobId, tenantId, dataHeaders, records);
    const [awaiting] = await this.db.query(
      `UPDATE jobs SET status='AWAITING_CONFIRMATION',stage='preview_ready',progress=100,total_rows=$2,processed_rows=$2,inserted_rows=0,updated_rows=0,skipped_rows=$3,failed_rows=$4,preview_version=preview_version+1,updated_at=now() WHERE id=$1 AND status='VALIDATING' RETURNING id`,
      [
        jobId,
        records.length,
        records.filter((r) => r.action === 'SKIP').length,
        records.filter((r) => r.action === 'ERROR').length,
      ],
    );
    if (awaiting)
      await this.logEvent(
        tenantId,
        jobId,
        'AWAITING_CONFIRMATION',
        'preview_ready',
        'Validation complete',
      );
    const [finished] = await this.db.query(
      'SELECT status FROM jobs WHERE id=$1',
      [jobId],
    );
    if (finished?.status === 'AWAITING_CONFIRMATION')
      await this.notifyJob(
        jobId,
        tenantId,
        `${job.job_type}.awaiting_confirmation`,
        'Import preview is ready',
        hooks.notifyRoute,
      );
  }

  /** Builds RESULT/ERROR workbooks from the original sheet + import rows. */
  async generateImportArtifacts(jobId: string, tenantId: string) {
    const [original] = await this.db.query(
      "SELECT storage_key,file_size FROM job_files WHERE job_id=$1 AND file_type='ORIGINAL'",
      [jobId],
    );
    const originalBuffer = await this.storage.get(original.storage_key);
    const source = new ExcelJS.Workbook();
    await source.xlsx.load(toExcelBuffer(originalBuffer));
    const sheet = source.worksheets[0];
    const headers: string[] = Array.from(
      { length: sheet.columnCount },
      (_, index) =>
        sheet
          .getRow(1)
          .getCell(index + 1)
          .text.trim(),
    ).filter((header) => !SYSTEM_COLUMNS.has(header));
    const result = new ExcelJS.Workbook();
    const resultSheet = result.addWorksheet('Import Result');
    resultSheet.addRow([
      ...headers,
      'Excel Row Number',
      'Action',
      'Processing Status',
      'Error Code',
      'Error Message',
      'Changed Fields',
      'Processed At',
    ]);
    resultSheet.getRow(1).font = { bold: true };
    const records = await this.db.query(
      'SELECT * FROM import_job_rows WHERE job_id=$1 ORDER BY row_number',
      [jobId],
    );
    for (const row of records) {
      const sourceData = row.source_data as Record<string, unknown>;
      const values = headers
        .map((header) => sourceData[header] ?? '')
        .map((value) => safeExcelValue(value));
      resultSheet.addRow([
        ...values,
        row.row_number,
        row.action,
        row.status,
        row.error_code ?? '',
        row.error_message ?? '',
        (row.changed_fields ?? []).join(', '),
        row.processed_at?.toISOString?.() ?? '',
      ]);
    }
    const resultBytes = Buffer.from(await result.xlsx.writeBuffer());
    await this.saveArtifact(
      jobId,
      tenantId,
      'RESULT',
      `result-${jobId}.xlsx`,
      resultBytes,
    );
    const errors = records.filter((row: any) => row.status === 'ERROR');
    if (errors.length) {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet('Errors');
      const instructions = wb.addWorksheet('Instructions');
      instructions.addRow([
        'Fix the errors below, then upload this workbook again.',
      ]);
      instructions.addRow(['System columns are ignored during re-import.']);
      ws.addRow([
        ...headers,
        'Excel Row Number',
        'Error Code',
        'Error Message',
      ]);
      for (const row of errors) {
        const values = headers.map((header) =>
          safeExcelValue(
            (row.source_data as Record<string, unknown>)[header] ?? '',
          ),
        );
        ws.addRow([
          ...values,
          row.row_number,
          row.error_code ?? '',
          row.error_message ?? '',
        ]);
      }
      const bytes = Buffer.from(await wb.xlsx.writeBuffer());
      await this.saveArtifact(
        jobId,
        tenantId,
        'ERROR',
        `errors-${jobId}.xlsx`,
        bytes,
      );
    }
    void originalBuffer;
  }

  /**
   * Builds the PREVIEW and VALIDATION artifact workbooks from validated
   * rows. Shared by every import type; `businessKeyOf` extracts the
   * entity's business key from a planned row.
   */
  async createPreviewArtifacts(
    jobId: string,
    tenantId: string,
    headers: string[],
    rows: ImportPreviewRecord[],
    businessKeyOf: (planned: Record<string, unknown>) => string,
  ) {
    const preview = new ExcelJS.Workbook();
    const previewSheet = preview.addWorksheet('Preview');
    previewSheet.addRow([
      'Excel Row Number',
      'Action',
      'Business Key',
      'Before',
      'After',
      'Changed Fields',
      'Error',
    ]);
    for (const row of rows)
      previewSheet.addRow([
        row.rowNumber,
        row.action,
        businessKeyOf(row.planned),
        JSON.stringify(row.before ?? {}),
        JSON.stringify(row.planned),
        row.changedFields.join(', '),
        row.error ?? '',
      ]);
    const previewBytes = Buffer.from(await preview.xlsx.writeBuffer());
    await this.saveArtifact(
      jobId,
      tenantId,
      'PREVIEW',
      `preview-${jobId}.xlsx`,
      previewBytes,
    );

    const validation = new ExcelJS.Workbook();
    const validationSheet = validation.addWorksheet('Validation');
    validationSheet.addRow([
      ...headers,
      'Excel Row Number',
      'Action',
      'Error Code',
      'Error Message',
    ]);
    for (const row of rows)
      validationSheet.addRow([
        ...headers.map((header) => safeExcelValue(row.raw[header] ?? '')),
        row.rowNumber,
        row.action,
        row.error ? 'VALIDATION_ERROR' : '',
        row.error ?? '',
      ]);
    const validationBytes = Buffer.from(await validation.xlsx.writeBuffer());
    await this.saveArtifact(
      jobId,
      tenantId,
      'VALIDATION',
      `validation-${jobId}.xlsx`,
      validationBytes,
    );
  }

  async list(user: RequestUser, query: Record<string, string>) {
    const tenantId = this.tenantId(user);
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const filters: unknown[] = [tenantId];
    let where = 'j.tenant_id=$1';
    for (const [field, value] of [
      ['entity_type', query.entityType],
      ['status', query.status],
      ['import_mode', query.importMode],
      ['created_by', query.userId],
      ['job_type', query.jobType],
    ] as const) {
      if (value) {
        filters.push(value);
        where += ` AND j.${field}=$${filters.length}`;
      }
    }
    if (query.search) {
      filters.push(`%${query.search}%`);
      where += ` AND j.file_name ILIKE $${filters.length}`;
    }
    if (query.from) {
      filters.push(query.from);
      where += ` AND j.created_at >= $${filters.length}::date`;
    }
    if (query.to) {
      filters.push(query.to);
      where += ` AND j.created_at < ($${filters.length}::date + interval '1 day')`;
    }
    const [count] = await this.db.query(
      `SELECT count(*)::int AS total FROM jobs j WHERE ${where}`,
      filters,
    );
    filters.push(limit, (page - 1) * limit);
    const data = await this.db.query(
      `SELECT j.*,u.email AS created_by_email FROM jobs j LEFT JOIN users u ON u.id=j.created_by WHERE ${where} ORDER BY j.created_at DESC LIMIT $${filters.length - 1} OFFSET $${filters.length}`,
      filters,
    );
    return {
      data: data.map((row: any) => this.mapJob(row)),
      total: count.total,
      page,
      limit,
      totalPages: Math.ceil(count.total / limit),
    };
  }

  async get(id: string, user: RequestUser): Promise<BackgroundJob> {
    const [row] = await this.db.query(
      'SELECT * FROM jobs WHERE id=$1 AND tenant_id=$2',
      [id, this.tenantId(user)],
    );
    if (!row) throw new NotFoundException('Import job not found');
    return this.mapJob(row);
  }

  private mapJob(row: any): BackgroundJob {
    return {
      id: row.id,
      tenantId: row.tenant_id,
      jobType: row.job_type,
      entityType: row.entity_type,
      importMode: row.import_mode,
      fileName: row.file_name,
      status: row.status,
      stage: row.stage,
      progress: row.progress,
      totalRows: row.total_rows,
      processedRows: row.processed_rows,
      insertedRows: row.inserted_rows,
      updatedRows: row.updated_rows,
      skippedRows: row.skipped_rows,
      failedRows: row.failed_rows,
      createdBy: row.created_by,
      createdByName: row.created_by_email ?? null,
      createdAt: row.created_at,
      startedAt: row.started_at,
      completedAt: row.completed_at,
      errorCode: row.error_code,
      errorMessage: row.error_message,
      previewVersion: row.preview_version,
    };
  }

  async events(id: string, user: RequestUser) {
    const job = await this.get(id, user);
    return this.db.query(
      `SELECT id,status,stage,message,metadata,created_at AS "createdAt"
      FROM job_events WHERE job_id=$1 AND tenant_id=$2 ORDER BY created_at,id`,
      [id, job.tenantId],
    );
  }

  async cancel(id: string, user: RequestUser) {
    const tenantId = this.tenantId(user);
    const rows = await this.db.query(
      `UPDATE jobs SET status='CANCELLED',stage='cancelled',completed_at=now(),updated_at=now()
       WHERE id=$1 AND tenant_id=$2 AND status IN ('QUEUED','AWAITING_CONFIRMATION','VALIDATING') RETURNING id`,
      [id, tenantId],
    );
    if (!rows[0])
      throw new ConflictException('Job can no longer be cancelled safely');
    await this.db.query(
      `INSERT INTO job_events (tenant_id,job_id,status,stage,message) VALUES ($1,$2,'CANCELLED','cancelled','Cancelled before execution')`,
      [tenantId, id],
    );
    return this.get(id, user);
  }

  async retry(id: string, user: RequestUser) {
    const tenantId = this.tenantId(user);
    const rows = await this.db.query(
      `UPDATE jobs SET status='RETRYING',queue_generation=queue_generation+1,stage='retry_queued',error_code=NULL,error_message=NULL,updated_at=now()
       WHERE id=$1 AND tenant_id=$2 AND status='FAILED' AND COALESCE(error_code,'') <> 'VALIDATION_FAILED' RETURNING id,next_action`,
      [id, tenantId],
    );
    if (!rows[0])
      throw new ConflictException(
        'Only failed jobs with retryable errors can be retried',
      );
    void this.schedule(
      id,
      rows[0].next_action === 'VALIDATE' ? 'validate' : 'execute',
    );
    return this.get(id, user);
  }

  async files(id: string, user: RequestUser) {
    const job = await this.get(id, user);
    return this.db.query(
      `SELECT id,file_type AS "fileType",original_file_name AS "originalFileName",mime_type AS "mimeType",file_size AS "fileSize",created_at AS "createdAt",expires_at AS "expiresAt"
       FROM job_files WHERE job_id=$1 AND tenant_id=$2 ORDER BY created_at`,
      [id, job.tenantId],
    );
  }

  async download(id: string, fileId: string, user: RequestUser) {
    const job = await this.get(id, user);
    const [file] = await this.db.query(
      'SELECT * FROM job_files WHERE id=$1 AND job_id=$2 AND tenant_id=$3',
      [fileId, id, job.tenantId],
    );
    if (!file) throw new NotFoundException('Import file not found');
    const buffer = await this.storage.get(file.storage_key);
    if (this.storage.checksum(buffer) !== file.checksum)
      throw new ConflictException(
        'Stored import file failed its integrity check',
      );
    return { name: file.original_file_name, mimeType: file.mime_type, buffer };
  }

  async previewFile(
    id: string,
    fileId: string,
    user: RequestUser,
    sheetIndex = 0,
  ): Promise<BackgroundJobFilePreview> {
    const { buffer, name } = await this.download(id, fileId, user);
    const workbook = new ExcelJS.Workbook();
    try {
      await workbook.xlsx.load(toExcelBuffer(buffer));
    } catch {
      throw new BadRequestException(
        'Workbook could not be parsed as a valid Excel file',
      );
    }
    const sheets = workbook.worksheets;
    if (!sheets.length)
      throw new BadRequestException('Workbook has no worksheet');
    const activeIndex = Math.min(
      Math.max(0, Number.isFinite(sheetIndex) ? sheetIndex : 0),
      sheets.length - 1,
    );
    const sheet = sheets[activeIndex];
    const columnCount = Math.min(sheet.columnCount || 0, 32);
    const headers: string[] = [];
    for (let c = 1; c <= columnCount; c++)
      headers.push(sheet.getRow(1).getCell(c).text.trim());
    const rows: string[][] = [];
    let totalRows = 0;
    let truncated = false;
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      totalRows++;
      if (rows.length >= 100) {
        truncated = true;
        return;
      }
      const values: string[] = [];
      for (let c = 1; c <= columnCount; c++)
        values.push(row.getCell(c).text.trim().slice(0, 200));
      if (values.some((value) => value !== '')) rows.push(values);
    });
    return {
      fileName: name,
      sheetName: sheet.name,
      sheets: sheets.map((s) => s.name),
      headers,
      rows,
      totalRows,
      truncated,
    };
  }
}

function toExcelBuffer(data: Buffer): ArrayBuffer {
  return data.buffer.slice(
    data.byteOffset,
    data.byteOffset + data.byteLength,
  ) as ArrayBuffer;
}
