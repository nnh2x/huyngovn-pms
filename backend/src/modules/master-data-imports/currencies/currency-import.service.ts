import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import ExcelJS from 'exceljs';
import type { RequestUser } from '../../auth/jwt.strategy';
import { MASTER_DATA_IMPORT_JOB_TYPE } from '../master-data-import.types';
import type {
  CurrencyImportRow,
  ExistingCurrency,
} from '../../currencies/currency-import.types';
import { CurrencyImportWriterService } from '../../currencies/currency-import-writer.service';
import { JobsService } from '../../background-jobs/jobs.service';

/**
 * Currency import orchestration. Generic queue/pipeline logic lives in
 * JobsService; DB writes live in CurrencyImportWriterService (currencies
 * module). This service only maps Excel rows.
 */
@Injectable()
export class CurrencyImportService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly jobs: JobsService,
    private readonly currencyWriter: CurrencyImportWriterService,
  ) {}

  async create(
    entity: string,
    file: Express.Multer.File,
    key: string | undefined,
    user: RequestUser,
  ) {
    if (entity !== 'currencies')
      throw new BadRequestException(
        'Excel import is currently supported for currencies',
      );
    return this.jobs.createJob({
      user,
      entityType: 'currencies',
      jobType: MASTER_DATA_IMPORT_JOB_TYPE,
      file,
      idempotencyKey: key,
      storageKeyPrefix: 'currencies',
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
    if (entity !== 'currencies')
      throw new BadRequestException(
        'Excel import is currently supported for currencies',
      );
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Currencies');
    sheet.columns = [
      { header: 'code', width: 10 },
      { header: 'name', width: 24 },
      { header: 'symbol', width: 12 },
      { header: 'decimalPlaces', width: 16 },
    ];
    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFD9E2F3' },
    };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    sheet.addRow(['USD', 'US Dollar', '$', 2]);
    sheet.addRow(['VND', 'Vietnamese Dong', '₫', 0]);
    return Buffer.from(await workbook.xlsx.writeBuffer());
  }

  async validate(jobId: string, tenantId: string) {
    const seenCodes = new Set<string>();
    return this.jobs.withJobLock(jobId, () =>
      this.jobs.validateImportJob(jobId, tenantId, {
        requiredColumns: ['code', 'name'],
        businessKey: (raw) => raw.code?.trim().toUpperCase() ?? '',
        fetchExisting: async (tenantId, keys) => {
          const rows = await this.db.query<ExistingCurrency[]>(
            `SELECT id,code,name,symbol,decimal_places,updated_at
             FROM currencies WHERE tenant_id=$1 AND code=ANY($2::text[])`,
            [tenantId, keys],
          );
          return new Map<string, unknown>(
            rows.map((currency) => [currency.code, currency] as const),
          );
        },
        mapRow: ({ rowNumber, raw, hasFormula, existing: existingValue }) => {
          const existing = existingValue as ExistingCurrency | undefined;
          let error: string | null = hasFormula
            ? 'Formula cells are not allowed'
            : null;
          const allowed = new Set(['code', 'name', 'symbol', 'decimalPlaces']);
          if (Object.keys(raw).some((key) => !allowed.has(key)))
            error = 'Unsupported column in workbook';
          const code = String(raw.code ?? '')
            .trim()
            .toUpperCase();
          const name = String(raw.name ?? '').trim();
          const symbol = String(raw.symbol ?? '').trim();
          const decimalPlacesRaw = String(raw.decimalPlaces ?? '').trim();
          if (!error && code.length !== 3)
            error = 'Code must be exactly 3 characters';
          if (!error && seenCodes.has(code))
            error = 'Duplicate code in workbook';
          if (code) seenCodes.add(code);
          if (!error && (!name || name.length > 100))
            error = 'Name is required and must be at most 100 characters';
          if (!error && symbol.length > 8)
            error = 'Symbol must be at most 8 characters';
          let decimalPlaces: number | undefined;
          if (decimalPlacesRaw !== '') {
            decimalPlaces = Number(decimalPlacesRaw);
            if (
              !error &&
              (!Number.isInteger(decimalPlaces) ||
                decimalPlaces < 0 ||
                decimalPlaces > 6)
            )
              error = 'Decimal places must be an integer between 0 and 6';
          }
          const planned: CurrencyImportRow = {
            code,
            name,
            ...(symbol ? { symbol } : {}),
            ...(decimalPlaces !== undefined ? { decimalPlaces } : {}),
          };
          const before = existing
            ? {
                name: existing.name,
                symbol: existing.symbol,
                decimalPlaces: existing.decimal_places,
              }
            : null;
          const changedFields = before
            ? Object.keys(planned).filter(
                (key) =>
                  key !== 'code' &&
                  planned[key as keyof CurrencyImportRow] !==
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
        notifyRoute: '/buyer/master/currencies',
      }),
    );
  }

  async execute(jobId: string, tenantId: string) {
    return this.jobs.withJobLock(jobId, () =>
      this.jobs.executeImportJob(jobId, tenantId, {
        applyRow: (row) =>
          this.currencyWriter.applyRow(row.id, tenantId, jobId),
        generateArtifacts: (jobId, tenantId) =>
          this.jobs.generateImportArtifacts(jobId, tenantId),
        notifyRoute: '/buyer/master/currencies',
      }),
    );
  }
}
