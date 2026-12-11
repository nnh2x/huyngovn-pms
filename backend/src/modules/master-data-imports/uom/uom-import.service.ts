import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import ExcelJS from 'exceljs';
import type { RequestUser } from '../../auth/jwt.strategy';
import { MASTER_DATA_IMPORT_JOB_TYPE } from '../master-data-import.types';
import type {
  ExistingUnitOfMeasure,
  UomImportRow,
} from '../../units-of-measure/uom-import.types';
import { UomImportWriterService } from '../../units-of-measure/uom-import-writer.service';
import { JobsService } from '../../background-jobs/jobs.service';

/**
 * Unit-of-measure import orchestration. Generic queue/pipeline logic
 * lives in JobsService; DB writes live in UomImportWriterService
 * (units-of-measure module). This service only maps Excel rows.
 */
@Injectable()
export class UomImportService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly jobs: JobsService,
    private readonly uomWriter: UomImportWriterService,
  ) {}

  async create(
    entity: string,
    file: Express.Multer.File,
    key: string | undefined,
    user: RequestUser,
  ) {
    if (entity !== 'uom')
      throw new BadRequestException(
        'Excel import is currently supported for uom',
      );
    return this.jobs.createJob({
      user,
      entityType: 'uom',
      jobType: MASTER_DATA_IMPORT_JOB_TYPE,
      file,
      idempotencyKey: key,
      storageKeyPrefix: 'uom',
      maxActivePerTenant: Math.max(
        1,
        Number(process.env.MASTER_DATA_IMPORT_MAX_ACTIVE_PER_TENANT ?? 3),
      ),
      retentionDays: Math.max(
        1,
        Number(process.env.MASTER_DATA_IMPORT_RETENTION_DAYS ?? 90),
      ),
      lockKey: 'master-data-import-tenant',
    });
  }

  async template(entity: string): Promise<Buffer> {
    if (entity !== 'uom')
      throw new BadRequestException(
        'Excel import is currently supported for uom',
      );
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Units of measure');
    sheet.columns = [
      { header: 'code', width: 14 },
      { header: 'name', width: 24 },
      { header: 'decimalPrecision', width: 18 },
      { header: 'roundingPolicy', width: 16 },
    ];
    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFD9E2F3' },
    };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    sheet.addRow(['EA', 'Each', 4, 'half_up']);
    sheet.addRow(['BOX', 'Box', 2, 'down']);
    return Buffer.from(await workbook.xlsx.writeBuffer());
  }

  async validate(jobId: string, tenantId: string) {
    const seenCodes = new Set<string>();
    return this.jobs.withJobLock(jobId, () =>
      this.jobs.validateImportJob(jobId, tenantId, {
        requiredColumns: ['code', 'name'],
        businessKey: (raw) => raw.code?.trim().toUpperCase() ?? '',
        fetchExisting: async (tenantId, keys) => {
          const rows = await this.db.query<ExistingUnitOfMeasure[]>(
            `SELECT id,code,name,decimal_precision,rounding_policy,updated_at
             FROM units_of_measure WHERE tenant_id=$1 AND code=ANY($2::text[])`,
            [tenantId, keys],
          );
          return new Map<string, unknown>(
            rows.map((unit) => [unit.code, unit] as const),
          );
        },
        mapRow: ({ rowNumber, raw, hasFormula, existing: existingValue }) => {
          const existing = existingValue as ExistingUnitOfMeasure | undefined;
          let error: string | null = hasFormula
            ? 'Formula cells are not allowed'
            : null;
          const allowed = new Set([
            'code',
            'name',
            'decimalPrecision',
            'roundingPolicy',
          ]);
          if (Object.keys(raw).some((key) => !allowed.has(key)))
            error = 'Unsupported column in workbook';
          const code = String(raw.code ?? '')
            .trim()
            .toUpperCase();
          const name = String(raw.name ?? '').trim();
          const decimalPrecisionRaw = String(raw.decimalPrecision ?? '').trim();
          const roundingPolicy = String(raw.roundingPolicy ?? '').trim();
          if (!error && (!code || code.length > 32))
            error = 'Code is required and must be at most 32 characters';
          if (!error && seenCodes.has(code))
            error = 'Duplicate code in workbook';
          if (code) seenCodes.add(code);
          if (!error && (!name || name.length > 255))
            error = 'Name is required and must be at most 255 characters';
          let decimalPrecision: number | undefined;
          if (decimalPrecisionRaw !== '') {
            decimalPrecision = Number(decimalPrecisionRaw);
            if (
              !error &&
              (!Number.isInteger(decimalPrecision) ||
                decimalPrecision < 0 ||
                decimalPrecision > 10)
            )
              error = 'Decimal precision must be an integer between 0 and 10';
          }
          if (
            !error &&
            roundingPolicy &&
            !['half_up', 'down', 'up'].includes(roundingPolicy)
          )
            error = 'Rounding policy must be half_up, down or up';
          const planned: UomImportRow = {
            code,
            name,
            ...(decimalPrecision !== undefined ? { decimalPrecision } : {}),
            ...(roundingPolicy
              ? {
                  roundingPolicy:
                    roundingPolicy as UomImportRow['roundingPolicy'],
                }
              : {}),
          };
          const before = existing
            ? {
                name: existing.name,
                decimalPrecision: existing.decimal_precision,
                roundingPolicy: existing.rounding_policy,
              }
            : null;
          const changedFields = before
            ? Object.keys(planned).filter(
                (key) =>
                  key !== 'code' &&
                  planned[key as keyof UomImportRow] !==
                    before[key as keyof typeof before],
              )
            : Object.keys(planned);
          return {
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
          };
        },
        createArtifacts: (jobId, tenantId, headers, records) =>
          this.jobs.createPreviewArtifacts(
            jobId,
            tenantId,
            headers,
            records,
            (planned) => (typeof planned.code === 'string' ? planned.code : ''),
          ),
        notifyRoute: '/buyer/master/uom',
      }),
    );
  }

  async execute(jobId: string, tenantId: string) {
    return this.jobs.withJobLock(jobId, () =>
      this.jobs.executeImportJob(jobId, tenantId, {
        applyRow: (row) => this.uomWriter.applyRow(row.id, tenantId, jobId),
        generateArtifacts: (jobId, tenantId) =>
          this.jobs.generateImportArtifacts(jobId, tenantId),
        notifyRoute: '/buyer/master/uom',
      }),
    );
  }
}
