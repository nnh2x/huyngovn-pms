import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import ExcelJS from 'exceljs';
import type { RequestUser } from '../../auth/jwt.strategy';
import { MASTER_DATA_IMPORT_JOB_TYPE } from '../master-data-import.types';
import type {
  ExistingItem,
  ItemImportRow,
} from '../../items/item-import.types';
import { safeExcelValue } from '../shared/excel-safety';
import { ItemImportWriterService } from '../../items/item-import-writer.service';
import { JobsService } from '../../background-jobs/jobs.service';

type PreviewArtifactRow = {
  rowNumber: number;
  raw: Record<string, string>;
  planned: ItemImportRow;
  before: Record<string, unknown> | null;
  action: string;
  error: string | null;
  changedFields: string[];
};

@Injectable()
export class ItemImportService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly jobs: JobsService,
    private readonly itemWriter: ItemImportWriterService,
  ) {}

  async create(
    entity: string,
    file: Express.Multer.File,
    key: string | undefined,
    user: RequestUser,
  ) {
    if (entity !== 'items')
      throw new BadRequestException(
        'Excel import is currently supported for items',
      );
    return this.jobs.createJob({
      user,
      entityType: 'items',
      jobType: MASTER_DATA_IMPORT_JOB_TYPE,
      file,
      idempotencyKey: key,
      storageKeyPrefix: 'items',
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

  async validate(jobId: string, tenantId: string) {
    const seenCodes = new Set<string>();
    return this.jobs.withJobLock(jobId, () =>
      this.jobs.validateImportJob(jobId, tenantId, {
        requiredColumns: ['itemCode', 'name'],
        businessKey: (raw) => raw.itemCode?.trim() ?? '',
        fetchExisting: async (tenantId, keys) => {
          const rows = await this.db.query<ExistingItem[]>(
            `SELECT id,item_code,name,item_type,default_uom_code,default_tax_rate,non_catalog_request,updated_at
             FROM item_masters WHERE tenant_id=$1 AND item_code=ANY($2::text[])`,
            [tenantId, keys],
          );
          return new Map<string, unknown>(
            rows.map((item) => [item.item_code, item] as const),
          );
        },
        mapRow: ({ rowNumber, raw, hasFormula, existing: existingValue }) => {
          const existing = existingValue as ExistingItem | undefined;
          let error: string | null = hasFormula
            ? 'Formula cells are not allowed'
            : null;
          const allowed = new Set([
            'itemCode',
            'name',
            'itemType',
            'defaultUomCode',
            'defaultTaxRate',
            'nonCatalogRequest',
          ]);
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
          this.createPreviewArtifacts(
            jobId,
            tenantId,
            headers,
            records as unknown as PreviewArtifactRow[],
          ),
        notifyRoute: '/buyer/master/items',
      }),
    );
  }

  private async createPreviewArtifacts(
    jobId: string,
    tenantId: string,
    headers: string[],
    rows: PreviewArtifactRow[],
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
    await this.jobs.saveArtifact(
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
    await this.jobs.saveArtifact(
      jobId,
      tenantId,
      'VALIDATION',
      `validation-${jobId}.xlsx`,
      validationBytes,
    );
  }

  async execute(jobId: string, tenantId: string) {
    return this.jobs.withJobLock(jobId, () =>
      this.jobs.executeImportJob(jobId, tenantId, {
        applyRow: (row) => this.itemWriter.applyRow(row.id, tenantId, jobId),
        generateArtifacts: (jobId, tenantId) =>
          this.jobs.generateImportArtifacts(jobId, tenantId),
        notifyRoute: '/buyer/master/items',
      }),
    );
  }
}
