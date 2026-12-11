import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import ExcelJS from 'exceljs';
import type { RequestUser } from '../../auth/jwt.strategy';
import { MASTER_DATA_IMPORT_JOB_TYPE } from '../master-data-import.types';
import type {
  CostCenterImportRow,
  ExistingCostCenter,
} from '../../cost-centers/cost-center-import.types';
import { CostCenterImportWriterService } from '../../cost-centers/cost-center-import-writer.service';
import { JobsService } from '../../background-jobs/jobs.service';

/**
 * Cost-center import orchestration. Generic queue/pipeline logic lives in
 * JobsService; DB writes live in CostCenterImportWriterService
 * (cost-centers module). Parent cost centers are referenced by code and
 * resolved at write time, so files must list parents before children.
 */
@Injectable()
export class CostCenterImportService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly jobs: JobsService,
    private readonly costCenterWriter: CostCenterImportWriterService,
  ) {}

  async create(
    entity: string,
    file: Express.Multer.File,
    key: string | undefined,
    user: RequestUser,
  ) {
    if (entity !== 'cost-centers')
      throw new BadRequestException(
        'Excel import is currently supported for cost-centers',
      );
    return this.jobs.createJob({
      user,
      entityType: 'cost-centers',
      jobType: MASTER_DATA_IMPORT_JOB_TYPE,
      file,
      idempotencyKey: key,
      storageKeyPrefix: 'cost-centers',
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
    if (entity !== 'cost-centers')
      throw new BadRequestException(
        'Excel import is currently supported for cost-centers',
      );
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Cost centers');
    sheet.columns = [
      { header: 'code', width: 18 },
      { header: 'name', width: 30 },
      { header: 'parentCode', width: 18 },
    ];
    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFD9E2F3' },
    };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    sheet.addRow(['CC-HQ', 'Headquarters', '']);
    sheet.addRow(['CC-HQ-01', 'Head office', 'CC-HQ']);
    return Buffer.from(await workbook.xlsx.writeBuffer());
  }

  async validate(jobId: string, tenantId: string) {
    const seenCodes = new Set<string>();
    return this.jobs.withJobLock(jobId, () =>
      this.jobs.validateImportJob(jobId, tenantId, {
        requiredColumns: ['code', 'name'],
        businessKey: (raw) => raw.code?.trim() ?? '',
        fetchExisting: async (tenantId, keys) => {
          const rows = await this.db.query<ExistingCostCenter[]>(
            `SELECT cc.id,cc.code,cc.name,cc.parent_id,p.code AS parent_code,cc.updated_at
             FROM cost_centers cc
             LEFT JOIN cost_centers p ON p.id = cc.parent_id
             WHERE cc.tenant_id=$1 AND cc.code=ANY($2::text[])`,
            [tenantId, keys],
          );
          return new Map<string, unknown>(
            rows.map((center) => [center.code, center] as const),
          );
        },
        mapRow: ({ rowNumber, raw, hasFormula, existing: existingValue }) => {
          const existing = existingValue as ExistingCostCenter | undefined;
          let error: string | null = hasFormula
            ? 'Formula cells are not allowed'
            : null;
          const allowed = new Set(['code', 'name', 'parentCode']);
          if (Object.keys(raw).some((key) => !allowed.has(key)))
            error = 'Unsupported column in workbook';
          const code = String(raw.code ?? '').trim();
          const name = String(raw.name ?? '').trim();
          const parentCode = String(raw.parentCode ?? '').trim();
          if (!error && (!code || code.length > 64))
            error = 'Code is required and must be at most 64 characters';
          if (!error && seenCodes.has(code))
            error = 'Duplicate code in workbook';
          if (code) seenCodes.add(code);
          if (!error && (!name || name.length > 255))
            error = 'Name is required and must be at most 255 characters';
          if (!error && parentCode.length > 64)
            error = 'Parent code must be at most 64 characters';
          if (!error && parentCode === code)
            error = 'Cost center cannot be its own parent';
          const planned: CostCenterImportRow = {
            code,
            name,
            ...(parentCode ? { parentCode } : {}),
          };
          const before = existing
            ? { name: existing.name, parentCode: existing.parent_code }
            : null;
          const changedFields = before
            ? Object.keys(planned).filter(
                (key) =>
                  key !== 'code' &&
                  planned[key as keyof CostCenterImportRow] !==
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
        notifyRoute: '/buyer/master/cost-centers',
      }),
    );
  }

  async execute(jobId: string, tenantId: string) {
    return this.jobs.withJobLock(jobId, () =>
      this.jobs.executeImportJob(jobId, tenantId, {
        applyRow: (row) =>
          this.costCenterWriter.applyRow(row.id, tenantId, jobId),
        generateArtifacts: (jobId, tenantId) =>
          this.jobs.generateImportArtifacts(jobId, tenantId),
        notifyRoute: '/buyer/master/cost-centers',
      }),
    );
  }
}
