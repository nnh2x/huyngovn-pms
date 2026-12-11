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
import type { RequestUser } from '../auth/jwt.strategy';
import { assertTenantAccess } from '../tenants/tenant-access';
import { QUEUE_NAMES } from '../../infrastructure/queue/queue-names';
import { S3ObjectStorage } from '../../infrastructure/storage/s3-object-storage.service';
import type {
  ImportFileType,
  ImportJob,
  ItemImportRow,
} from './master-data-import.types';
import { safeExcelValue } from './excel-safety';

const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const MAX_ROWS = 20_000;
const PAGE_SIZE = 50;
const SYSTEM_COLUMNS = new Set([
  'Excel Row Number',
  'Action',
  'Processing Status',
  'Error Code',
  'Error Message',
  'Changed Fields',
  'Processed At',
]);
type ExistingItem = {
  id: string;
  item_code: string;
  name: string;
  item_type: string;
  default_uom_code: string | null;
  default_tax_rate: string | null;
  non_catalog_request: boolean;
  updated_at: Date;
};

@Injectable()
export class MasterDataImportsService implements OnModuleInit, OnModuleDestroy {
  private reconcileTimer?: NodeJS.Timeout;
  private nextCleanupAt = 0;

  constructor(
    @InjectDataSource() private readonly db: DataSource,
    @InjectQueue(QUEUE_NAMES.masterDataImport) private readonly queue: Queue,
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

  private tenant(user: RequestUser): string {
    if (!user.tenantId) throw new ForbiddenException('Tenant context required');
    assertTenantAccess(user.tenantId, user);
    return user.tenantId;
  }

  async create(
    entity: string,
    file: Express.Multer.File,
    key: string | undefined,
    user: RequestUser,
  ) {
    const tenantId = this.tenant(user);
    if (!process.env.REDIS_URL)
      throw new ServiceUnavailableException('Import queue is not configured');
    if (entity !== 'items')
      throw new BadRequestException(
        'Excel import is currently supported for items',
      );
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
    const idempotencyKey = (key ?? randomUUID()).slice(0, 128);
    const checksum = this.storage.checksum(file.buffer);
    const existing = await this.db.query(
      'SELECT * FROM master_data_import_jobs WHERE tenant_id=$1 AND idempotency_key=$2',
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
    const storageKey = `${tenantId}/items/${id}/ORIGINAL.xlsx`;
    const expiresAt = new Date(
      Date.now() +
        Math.max(
          1,
          Number(process.env.MASTER_DATA_IMPORT_RETENTION_DAYS ?? 90),
        ) *
          86_400_000,
    );
    await this.storage.put(storageKey, file.buffer, XLSX_MIME);
    try {
      await this.db.transaction(async (manager) => {
        await manager.query(
          'SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))',
          ['master-data-import-tenant', tenantId],
        );
        const [active] = await manager.query(
          `SELECT count(*)::int AS count FROM master_data_import_jobs
           WHERE tenant_id=$1 AND status IN ('QUEUED','VALIDATING','AWAITING_CONFIRMATION','PROCESSING','GENERATING_RESULT','RETRYING')`,
          [tenantId],
        );
        if (
          Number(active.count) >=
          Math.max(
            1,
            Number(process.env.MASTER_DATA_IMPORT_MAX_ACTIVE_PER_TENANT ?? 3),
          )
        ) {
          throw new HttpException(
            'Tenant has reached its active import job limit',
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }
        await manager.query(
          `INSERT INTO master_data_import_jobs (id,tenant_id,entity_type,file_name,checksum,status,stage,created_by,idempotency_key,expires_at)
           VALUES ($1,$2,'items',$3,$4,'QUEUED','upload_received',$5,$6,$7)`,
          [
            id,
            tenantId,
            safeName,
            checksum,
            user.sub,
            idempotencyKey,
            expiresAt,
          ],
        );
        await manager.query(
          `INSERT INTO master_data_import_job_files (tenant_id,import_job_id,file_type,original_file_name,storage_key,mime_type,file_size,checksum,expires_at)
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
          `INSERT INTO master_data_import_job_events (tenant_id,import_job_id,status,stage,message)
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

  async template(entity: string): Promise<Buffer> {
    if (entity !== 'items')
      throw new BadRequestException(
        'Excel import is currently supported for items',
      );
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Items');
    sheet.columns = [
      { header: 'itemCode', width: 16 },
      { header: 'name', width: 32 },
      { header: 'itemType', width: 12 },
      { header: 'defaultUomCode', width: 16 },
      { header: 'defaultTaxRate', width: 15 },
      { header: 'nonCatalogRequest', width: 19 },
    ];
    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFD9E2F3' },
    };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    sheet.addRow(['ITEM-001', 'Example Item', 'goods', 'EA', 10, 'false']);
    sheet.addRow(['ITEM-002', 'Example Service', 'service', 'EA', 10, 'false']);
    return Buffer.from(await workbook.xlsx.writeBuffer());
  }

  private async schedule(jobId: string, name?: 'validate' | 'execute') {
    try {
      const [row] = await this.db.query(
        'SELECT tenant_id,next_action,queue_generation FROM master_data_import_jobs WHERE id=$1',
        [jobId],
      );
      if (!row) return;
      const action =
        name ?? (row.next_action === 'EXECUTE' ? 'execute' : 'validate');
      await this.queue.add(
        action,
        { jobId, tenantId: row.tenant_id },
        {
          jobId: `${jobId}_${action}_${row.queue_generation}`,
          attempts: Math.max(
            1,
            Number(process.env.MASTER_DATA_IMPORT_ATTEMPTS ?? 3),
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
        SELECT id,status FROM master_data_import_jobs
        WHERE status IN ('VALIDATING','PROCESSING','GENERATING_RESULT') AND updated_at < now() - interval '5 minutes'
        FOR UPDATE SKIP LOCKED
      ) UPDATE master_data_import_jobs j SET status='RETRYING',next_action=CASE WHEN stuck.status='VALIDATING' THEN 'VALIDATE' ELSE 'EXECUTE' END,
        queue_generation=queue_generation+1,stage='worker_recovery',updated_at=now()
        FROM stuck WHERE j.id=stuck.id RETURNING j.tenant_id,j.id,j.next_action`);
      for (const row of stale)
        await this.db.query(
          `INSERT INTO master_data_import_job_events (tenant_id,import_job_id,status,stage,message)
        VALUES ($1,$2,'RETRYING','worker_recovery','Recovered after worker interruption')`,
          [row.tenant_id, row.id],
        );
      const rows = await this.db.query<
        Array<{ id: string; status: string; next_action: string }>
      >(
        `SELECT id,status,next_action FROM master_data_import_jobs
         WHERE status IN ('QUEUED','RETRYING') ORDER BY created_at LIMIT 50`,
      );
      for (const row of rows)
        await this.schedule(
          row.id,
          row.next_action === 'EXECUTE' ? 'execute' : 'validate',
        );
      if (Date.now() >= this.nextCleanupAt) {
        this.nextCleanupAt = Date.now() + 60_000;
        await this.cleanupExpiredFiles();
      }
    } catch {
      // Database/Redis outages are retried on the next reconciliation tick.
    }
  }

  private async cleanupExpiredFiles() {
    const expired = await this.db.query(
      `UPDATE master_data_import_jobs SET status='EXPIRED',stage='expired',completed_at=now(),updated_at=now()
       WHERE status='AWAITING_CONFIRMATION' AND expires_at < now() RETURNING tenant_id,id`,
    );
    for (const job of expired)
      await this.db.query(
        `INSERT INTO master_data_import_job_events (tenant_id,import_job_id,status,stage,message)
         VALUES ($1,$2,'EXPIRED','expired','Import preview expired before confirmation')`,
        [job.tenant_id, job.id],
      );
    const jobs = await this.db
      .query(`SELECT id FROM master_data_import_jobs WHERE expires_at < now()
      AND status IN ('COMPLETED','PARTIALLY_COMPLETED','FAILED','CANCELLED','EXPIRED') LIMIT 25`);
    for (const job of jobs) {
      const files = await this.db.query(
        'SELECT id,storage_key FROM master_data_import_job_files WHERE import_job_id=$1',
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
          await this.db.query(
            'DELETE FROM master_data_import_job_files WHERE id=$1',
            [file.id],
          );
      }
      if (complete)
        await this.db.query(
          "UPDATE master_data_import_jobs SET status='EXPIRED',stage='expired',updated_at=now() WHERE id=$1",
          [job.id],
        );
    }
  }

  async list(user: RequestUser, query: Record<string, string>) {
    const tenantId = this.tenant(user);
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const filters: unknown[] = [tenantId];
    let where = 'tenant_id=$1';
    for (const [field, value] of [
      ['entity_type', query.entityType],
      ['status', query.status],
      ['import_mode', query.importMode],
      ['created_by', query.userId],
    ] as const) {
      if (value) {
        filters.push(value);
        where += ` AND ${field}=$${filters.length}`;
      }
    }
    if (query.search) {
      filters.push(`%${query.search}%`);
      where += ` AND file_name ILIKE $${filters.length}`;
    }
    if (query.from) {
      filters.push(query.from);
      where += ` AND created_at >= $${filters.length}::date`;
    }
    if (query.to) {
      filters.push(query.to);
      where += ` AND created_at < ($${filters.length}::date + interval '1 day')`;
    }
    const [count] = await this.db.query(
      `SELECT count(*)::int AS total FROM master_data_import_jobs WHERE ${where}`,
      filters,
    );
    filters.push(limit, (page - 1) * limit);
    const data = await this.db.query(
      `SELECT * FROM master_data_import_jobs WHERE ${where} ORDER BY created_at DESC LIMIT $${filters.length - 1} OFFSET $${filters.length}`,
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

  async get(id: string, user: RequestUser): Promise<ImportJob> {
    const [row] = await this.db.query(
      'SELECT * FROM master_data_import_jobs WHERE id=$1 AND tenant_id=$2',
      [id, this.tenant(user)],
    );
    if (!row) throw new NotFoundException('Import job not found');
    return this.mapJob(row);
  }

  private mapJob(row: any): ImportJob & { previewVersion: number } {
    return {
      id: row.id,
      tenantId: row.tenant_id,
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
      createdAt: row.created_at,
      startedAt: row.started_at,
      completedAt: row.completed_at,
      errorCode: row.error_code,
      errorMessage: row.error_message,
      previewVersion: row.preview_version,
    };
  }

  async preview(id: string, user: RequestUser, page = 1) {
    const job = await this.get(id, user);
    const rows = await this.db.query(
      `SELECT row_number AS "rowNumber",source_data AS "sourceData",planned_data AS "plannedData",before_data AS "beforeData",action,status,error_code AS "errorCode",error_message AS "errorMessage",changed_fields AS "changedFields"
       FROM master_data_import_job_rows WHERE import_job_id=$1 AND tenant_id=$2 ORDER BY row_number LIMIT $3 OFFSET $4`,
      [id, job.tenantId, PAGE_SIZE, (Math.max(1, page) - 1) * PAGE_SIZE],
    );
    return {
      rows,
      page,
      limit: PAGE_SIZE,
      total: job.totalRows,
      previewVersion: (job as any).previewVersion,
    };
  }

  async events(id: string, user: RequestUser) {
    const job = await this.get(id, user);
    return this.db.query(
      `SELECT id,status,stage,message,metadata,created_at AS "createdAt"
      FROM master_data_import_job_events WHERE import_job_id=$1 AND tenant_id=$2 ORDER BY created_at,id`,
      [id, job.tenantId],
    );
  }

  async confirm(id: string, previewVersion: number, user: RequestUser) {
    const tenantId = this.tenant(user);
    if (!Number.isInteger(previewVersion))
      throw new BadRequestException('Preview version is required');
    const changed = await this.db.query(
      `UPDATE master_data_import_jobs SET status='QUEUED',next_action='EXECUTE',queue_generation=queue_generation+1,stage='execution_queued',updated_at=now()
       WHERE id=$1 AND tenant_id=$2 AND status='AWAITING_CONFIRMATION' AND preview_version=$3 RETURNING id`,
      [id, tenantId, previewVersion],
    );
    if (!changed[0])
      throw new ConflictException(
        'Job is no longer awaiting confirmation or its preview changed',
      );
    await this.db.query(
      `INSERT INTO master_data_import_job_events (tenant_id,import_job_id,status,stage,message) VALUES ($1,$2,'QUEUED','execution_queued','Execution confirmed')`,
      [tenantId, id],
    );
    void this.schedule(id, 'execute');
    return this.get(id, user);
  }

  async cancel(id: string, user: RequestUser) {
    const tenantId = this.tenant(user);
    const rows = await this.db.query(
      `UPDATE master_data_import_jobs SET status='CANCELLED',stage='cancelled',completed_at=now(),updated_at=now()
       WHERE id=$1 AND tenant_id=$2 AND status IN ('QUEUED','AWAITING_CONFIRMATION','VALIDATING') RETURNING id`,
      [id, tenantId],
    );
    if (!rows[0])
      throw new ConflictException('Job can no longer be cancelled safely');
    await this.db.query(
      `INSERT INTO master_data_import_job_events (tenant_id,import_job_id,status,stage,message) VALUES ($1,$2,'CANCELLED','cancelled','Cancelled before execution')`,
      [tenantId, id],
    );
    return this.get(id, user);
  }

  async retry(id: string, user: RequestUser) {
    const tenantId = this.tenant(user);
    const rows = await this.db.query(
      `UPDATE master_data_import_jobs SET status='RETRYING',queue_generation=queue_generation+1,stage='retry_queued',error_code=NULL,error_message=NULL,updated_at=now()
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
       FROM master_data_import_job_files WHERE import_job_id=$1 AND tenant_id=$2 ORDER BY created_at`,
      [id, job.tenantId],
    );
  }

  async download(id: string, fileId: string, user: RequestUser) {
    const job = await this.get(id, user);
    const [file] = await this.db.query(
      'SELECT * FROM master_data_import_job_files WHERE id=$1 AND import_job_id=$2 AND tenant_id=$3',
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
  ) {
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

  async updateFilePreview(
    id: string,
    fileId: string,
    user: RequestUser,
    sheetIndex: number,
    cells: Array<{ r: number; c: number; value: string }>,
  ) {
    const job = await this.get(id, user);
    const [file] = await this.db.query(
      'SELECT * FROM master_data_import_job_files WHERE id=$1 AND import_job_id=$2 AND tenant_id=$3',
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
        'UPDATE master_data_import_job_files SET file_size=$2,checksum=$3 WHERE id=$1',
        [fileId, updated.length, checksum],
      );
      const staleRows = await manager.query(
        `SELECT storage_key FROM master_data_import_job_files
         WHERE import_job_id=$1 AND file_type<>'ORIGINAL'`,
        [id],
      );
      await manager.query(
        `DELETE FROM master_data_import_job_files
         WHERE import_job_id=$1 AND file_type<>'ORIGINAL'`,
        [id],
      );
      await manager.query(
        'DELETE FROM master_data_import_job_rows WHERE import_job_id=$1',
        [id],
      );
      await manager.query(
        `UPDATE master_data_import_jobs SET status='QUEUED',stage='upload_received',next_action='VALIDATE',
         queue_generation=queue_generation+1,preview_version=preview_version+1,progress=0,total_rows=0,
         processed_rows=0,inserted_rows=0,updated_rows=0,skipped_rows=0,failed_rows=0,
         error_code=NULL,error_message=NULL,started_at=NULL,completed_at=NULL,updated_at=now()
         WHERE id=$1`,
        [id],
      );
      await manager.query(
        `INSERT INTO master_data_import_job_events (tenant_id,import_job_id,status,stage,message)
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

  async validate(jobId: string, tenantId: string) {
    return this.withJobLock(jobId, () => this.validateLocked(jobId, tenantId));
  }

  private async validateLocked(jobId: string, tenantId: string) {
    const [job] = await this.db.query(
      `UPDATE master_data_import_jobs SET status='VALIDATING',stage='parsing',started_at=COALESCE(started_at,now()),updated_at=now()
      WHERE id=$1 AND tenant_id=$2 AND status IN ('QUEUED','RETRYING') AND next_action='VALIDATE' RETURNING *`,
      [jobId, tenantId],
    );
    if (!job) return;
    const [file] = await this.db.query(
      "SELECT storage_key,checksum FROM master_data_import_job_files WHERE import_job_id=$1 AND file_type='ORIGINAL'",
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
    const required = ['itemCode', 'name'];
    if (required.some((header) => !dataHeaders.includes(header)))
      throw new BadRequestException('Required columns: itemCode, name');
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
    if (!input.length || input.length > MAX_ROWS)
      throw new BadRequestException(
        `Workbook must contain 1-${MAX_ROWS} data rows`,
      );
    await this.db.query(
      "UPDATE master_data_import_jobs SET total_rows=$2,stage='validating_rows',updated_at=now() WHERE id=$1 AND status='VALIDATING'",
      [jobId, input.length],
    );
    const allowed = new Set([
      'itemCode',
      'name',
      'itemType',
      'defaultUomCode',
      'defaultTaxRate',
      'nonCatalogRequest',
    ]);
    const codes = input
      .map(({ raw }) => raw.itemCode?.trim())
      .filter((code): code is string => Boolean(code));
    const existingItems = await this.db.query<ExistingItem[]>(
      `SELECT id,item_code,name,item_type,default_uom_code,default_tax_rate,non_catalog_request,updated_at
       FROM item_masters WHERE tenant_id=$1 AND item_code=ANY($2::text[])`,
      [tenantId, codes],
    );
    const existingByCode = new Map<string, ExistingItem>(
      existingItems.map((item) => [item.item_code, item] as const),
    );
    const records: Array<{
      rowNumber: number;
      raw: Record<string, string>;
      planned: ItemImportRow;
      before: Record<string, unknown> | null;
      beforeUpdatedAt: Date | null;
      action: string;
      error: string | null;
      errorCode: string | null;
      changedFields: string[];
    }> = [];
    const seenCodes = new Set<string>();
    for (const [rowIndex, { rowNumber, raw, hasFormula }] of input.entries()) {
      let error: string | null = hasFormula
        ? 'Formula cells are not allowed'
        : null;
      if (Object.keys(raw).some((key) => !allowed.has(key)))
        error = 'Unsupported column in workbook';
      const itemCode = String(raw.itemCode ?? '').trim();
      const name = String(raw.name ?? '').trim();
      if (!error && (!itemCode || itemCode.length > 64))
        error = 'Item code is required and must be at most 64 characters';
      if (!error && seenCodes.has(itemCode))
        error = 'Duplicate item code in workbook';
      if (itemCode) seenCodes.add(itemCode);
      if (!error && (!name || name.length > 255))
        error = 'Name is required and must be at most 255 characters';
      const itemType = String(raw.itemType ?? '').trim();
      if (!error && itemType && !['goods', 'service'].includes(itemType))
        error = 'Item type must be goods or service';
      const uom = String(raw.defaultUomCode ?? '').trim();
      if (!error && uom.length > 32)
        error = 'Default UOM code must be at most 32 characters';
      const nonCatalog = String(raw.nonCatalogRequest ?? '')
        .trim()
        .toLowerCase();
      if (
        !error &&
        nonCatalog &&
        !['true', 'false', '1', '0', 'yes', 'no'].includes(nonCatalog)
      )
        error = 'Non-catalog request must be true or false';
      let tax: number | undefined;
      if (raw.defaultTaxRate !== undefined && raw.defaultTaxRate !== '') {
        tax = Number(raw.defaultTaxRate);
        if (!Number.isFinite(tax) || tax < 0 || tax > 100)
          error ??= 'Tax rate must be between 0 and 100';
      }
      const existing = error ? undefined : existingByCode.get(itemCode);
      const planned: ItemImportRow = {
        itemCode,
        name,
        ...(itemType
          ? { itemType: itemType as ItemImportRow['itemType'] }
          : {}),
        ...(uom ? { defaultUomCode: uom } : {}),
        ...(tax !== undefined ? { defaultTaxRate: tax } : {}),
        ...(nonCatalog
          ? { nonCatalogRequest: ['true', '1', 'yes'].includes(nonCatalog) }
          : {}),
      };
      const before = existing
        ? {
            name: existing.name,
            itemType: existing.item_type,
            defaultUomCode: existing.default_uom_code,
            defaultTaxRate:
              existing.default_tax_rate == null
                ? null
                : Number(existing.default_tax_rate),
            nonCatalogRequest: existing.non_catalog_request,
          }
        : null;
      const changedFields = before
        ? Object.keys(planned).filter(
            (key) =>
              key !== 'itemCode' &&
              planned[key as keyof ItemImportRow] !==
                before[key as keyof typeof before],
          )
        : Object.keys(planned);
      records.push({
        rowNumber,
        raw,
        planned,
        before,
        beforeUpdatedAt: existing?.updated_at ?? null,
        action: error
          ? 'ERROR'
          : existing
            ? changedFields.length
              ? 'UPDATE'
              : 'SKIP'
            : 'INSERT',
        error,
        errorCode: error ? 'VALIDATION_ERROR' : null,
        changedFields,
      });
      if ((rowIndex + 1) % 100 === 0 || rowIndex + 1 === input.length) {
        await this.db.query(
          "UPDATE master_data_import_jobs SET processed_rows=$2,progress=$3,updated_at=now() WHERE id=$1 AND status='VALIDATING'",
          [
            jobId,
            rowIndex + 1,
            Math.floor(((rowIndex + 1) * 100) / input.length),
          ],
        );
      }
    }
    await this.db.transaction(async (manager) => {
      await manager.query(
        'DELETE FROM master_data_import_job_rows WHERE import_job_id=$1',
        [jobId],
      );
      await manager.query(
        `INSERT INTO master_data_import_job_rows (tenant_id,import_job_id,row_number,source_data,planned_data,before_data,action,status,error_code,error_message,changed_fields,before_updated_at)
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
    await this.createPreviewArtifacts(jobId, tenantId, dataHeaders, records);
    const [awaiting] = await this.db.query(
      `UPDATE master_data_import_jobs SET status='AWAITING_CONFIRMATION',stage='preview_ready',progress=100,total_rows=$2,processed_rows=$2,inserted_rows=0,updated_rows=0,skipped_rows=$3,failed_rows=$4,preview_version=preview_version+1,updated_at=now() WHERE id=$1 AND status='VALIDATING' RETURNING id`,
      [
        jobId,
        records.length,
        records.filter((r) => r.action === 'SKIP').length,
        records.filter((r) => r.action === 'ERROR').length,
      ],
    );
    if (awaiting)
      await this.db.query(
        `INSERT INTO master_data_import_job_events (tenant_id,import_job_id,status,stage,message) VALUES ($1,$2,'AWAITING_CONFIRMATION','preview_ready','Validation complete')`,
        [tenantId, jobId],
      );
    const [finished] = await this.db.query(
      'SELECT status FROM master_data_import_jobs WHERE id=$1',
      [jobId],
    );
    if (finished?.status === 'AWAITING_CONFIRMATION')
      await this.notify(
        jobId,
        tenantId,
        'master_data_import.awaiting_confirmation',
        'Import preview is ready',
      );
  }

  private async createPreviewArtifacts(
    jobId: string,
    tenantId: string,
    headers: string[],
    rows: Array<{
      rowNumber: number;
      raw: Record<string, string>;
      planned: ItemImportRow;
      before: Record<string, unknown> | null;
      action: string;
      error: string | null;
      changedFields: string[];
    }>,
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
        row.planned.itemCode,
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

  private async saveArtifact(
    jobId: string,
    tenantId: string,
    fileType: ImportFileType,
    fileName: string,
    bytes: Buffer,
  ) {
    const key = `${tenantId}/items/${jobId}/${fileType}.xlsx`;
    await this.storage.put(key, bytes, XLSX_MIME);
    const [job] = await this.db.query(
      'SELECT expires_at FROM master_data_import_jobs WHERE id=$1',
      [jobId],
    );
    await this.db.query(
      `INSERT INTO master_data_import_job_files (tenant_id,import_job_id,file_type,original_file_name,storage_key,mime_type,file_size,checksum,expires_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (import_job_id,file_type) DO UPDATE
      SET original_file_name=EXCLUDED.original_file_name,storage_key=EXCLUDED.storage_key,file_size=EXCLUDED.file_size,checksum=EXCLUDED.checksum,expires_at=EXCLUDED.expires_at,created_at=now()`,
      [
        tenantId,
        jobId,
        fileType,
        fileName,
        key,
        XLSX_MIME,
        bytes.length,
        this.storage.checksum(bytes),
        job.expires_at,
      ],
    );
  }

  async execute(jobId: string, tenantId: string) {
    return this.withJobLock(jobId, () => this.executeLocked(jobId, tenantId));
  }

  private async executeLocked(jobId: string, tenantId: string) {
    const [job] = await this.db.query(
      `UPDATE master_data_import_jobs SET status='PROCESSING',stage='upserting',progress=0,processed_rows=0,started_at=COALESCE(started_at,now()),updated_at=now()
      WHERE id=$1 AND tenant_id=$2 AND status IN ('QUEUED','RETRYING','PROCESSING','GENERATING_RESULT') AND next_action='EXECUTE' RETURNING *`,
      [jobId, tenantId],
    );
    if (!job) return;
    const rows = await this.db.query(
      "SELECT * FROM master_data_import_job_rows WHERE import_job_id=$1 AND status='PREVIEW' ORDER BY row_number",
      [jobId],
    );
    const batchSize = Math.max(
      1,
      Math.min(500, Number(process.env.MASTER_DATA_IMPORT_BATCH_SIZE ?? 100)),
    );
    for (let i = 0; i < rows.length; i += batchSize) {
      const batch = rows.slice(i, i + batchSize);
      for (const row of batch) await this.applyRow(row, tenantId, jobId);
      await this.syncJobCounters(jobId);
    }
    // Recompute counters from rows even when a retry found no PREVIEW rows
    // left (a previous attempt already applied them).
    await this.syncJobCounters(jobId);
    await this.db.query(
      "UPDATE master_data_import_jobs SET status='GENERATING_RESULT',stage='generating_result',updated_at=now() WHERE id=$1",
      [jobId],
    );
    await this.db.query(
      "INSERT INTO master_data_import_job_events (tenant_id,import_job_id,status,stage,message) VALUES ($1,$2,'GENERATING_RESULT','generating_result','Generating result file')",
      [tenantId, jobId],
    );
    await this.generateArtifacts(jobId, tenantId);
    const [summary] = await this.db.query(
      'SELECT failed_rows,processed_rows,inserted_rows,updated_rows,skipped_rows,total_rows FROM master_data_import_jobs WHERE id=$1',
      [jobId],
    );
    const terminal = Number(summary.failed_rows)
      ? Number(summary.processed_rows)
        ? 'PARTIALLY_COMPLETED'
        : 'FAILED'
      : 'COMPLETED';
    await this.db.query(
      'UPDATE master_data_import_jobs SET status=$2,stage=$2,progress=100,completed_at=now(),updated_at=now() WHERE id=$1',
      [jobId, terminal],
    );
    await this.db.query(
      'INSERT INTO master_data_import_job_events (tenant_id,import_job_id,status,stage,message) VALUES ($1,$2,$3,$3,$4)',
      [tenantId, jobId, terminal, 'Import finished'],
    );
    await this.notify(
      jobId,
      tenantId,
      terminal === 'COMPLETED'
        ? 'master_data_import.completed'
        : 'master_data_import.failed',
      `Import ${terminal.toLowerCase().replace('_', ' ')}`,
    );
  }

  private async syncJobCounters(jobId: string): Promise<void> {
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

  async failJob(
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
      await this.notify(
        jobId,
        tenantId,
        'master_data_import.failed',
        'Import failed',
      );
  }

  private async withJobLock<T>(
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

  private async applyRow(row: any, tenantId: string, jobId: string) {
    try {
      await this.db.transaction(async (manager) => {
        const [locked] = await manager.query(
          'SELECT * FROM master_data_import_job_rows WHERE id=$1 FOR UPDATE',
          [row.id],
        );
        if (!locked || locked.status !== 'PREVIEW') return;
        if (locked.action === 'SKIP') {
          await manager.query(
            "UPDATE master_data_import_job_rows SET status='SKIPPED',processed_at=now() WHERE id=$1",
            [row.id],
          );
          return;
        }
        const data = locked.planned_data as ItemImportRow;
        await manager.query(
          'SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))',
          [tenantId, data.itemCode],
        );
        const [current] = await manager.query(
          'SELECT id,updated_at FROM item_masters WHERE tenant_id=$1 AND item_code=$2 FOR UPDATE',
          [tenantId, data.itemCode],
        );
        if (
          (locked.before_updated_at &&
            (!current ||
              new Date(current.updated_at).getTime() !==
                new Date(locked.before_updated_at).getTime())) ||
          (!locked.before_updated_at && current)
        ) {
          await manager.query(
            "UPDATE master_data_import_job_rows SET status='ERROR',error_code='PREVIEW_STALE',error_message='Record changed after preview; validate the file again',processed_at=now() WHERE id=$1",
            [row.id],
          );
          return;
        }
        let itemId: string;
        let action: string;
        if (!current) {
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
          itemId = saved.id;
          action = 'item_master.created';
        } else {
          await manager.query(
            `UPDATE item_masters SET name=$2,item_type=COALESCE($3,item_type),default_uom_code=COALESCE($4,default_uom_code),
            default_tax_rate=COALESCE($5,default_tax_rate),non_catalog_request=COALESCE($6,non_catalog_request),updated_at=now() WHERE id=$1`,
            [
              current.id,
              data.name,
              data.itemType ?? null,
              data.defaultUomCode ?? null,
              data.defaultTaxRate?.toFixed(2) ?? null,
              data.nonCatalogRequest ?? null,
            ],
          );
          itemId = current.id;
          action = 'item_master.updated';
        }
        const [job] = await manager.query(
          'SELECT created_by FROM master_data_import_jobs WHERE id=$1',
          [jobId],
        );
        await manager.query(
          "UPDATE master_data_import_job_rows SET status='COMPLETED',processed_at=now() WHERE id=$1",
          [row.id],
        );
        await manager.query(
          `INSERT INTO audit_events (tenant_id,actor_user_id,action,resource_type,resource_id,metadata)
          VALUES ($1,$2,$3,'item_master',$4,$5::jsonb)`,
          [
            tenantId,
            job.created_by,
            action,
            itemId,
            JSON.stringify({ importJobId: jobId, itemCode: data.itemCode }),
          ],
        );
      });
    } catch (error) {
      const code = (error as { driverError?: { code?: string } })?.driverError
        ?.code;
      if (['23503', '23505', '23514', '22P02', '22001'].includes(code ?? '')) {
        await this.db.query(
          "UPDATE master_data_import_job_rows SET status='ERROR',error_code='BUSINESS_RULE',error_message='The row violates a master data rule',processed_at=now() WHERE id=$1 AND status='PREVIEW'",
          [row.id],
        );
        return;
      }
      throw error;
    }
  }

  private async generateArtifacts(jobId: string, tenantId: string) {
    const [original] = await this.db.query(
      "SELECT storage_key,file_size FROM master_data_import_job_files WHERE import_job_id=$1 AND file_type='ORIGINAL'",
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
      'SELECT * FROM master_data_import_job_rows WHERE import_job_id=$1 ORDER BY row_number',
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

  private async notify(
    jobId: string,
    tenantId: string,
    eventType: string,
    message: string,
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
          JSON.stringify({ jobId, route: '/buyer/master/items' }),
          outbox.id,
        ],
      );
    });
  }
}

function toExcelBuffer(data: Buffer): ArrayBuffer {
  return data.buffer.slice(
    data.byteOffset,
    data.byteOffset + data.byteLength,
  ) as ArrayBuffer;
}
