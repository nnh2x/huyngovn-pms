import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import ExcelJS from 'exceljs';
import type { RequestUser } from '../../auth/jwt.strategy';
import { MASTER_DATA_IMPORT_JOB_TYPE } from '../master-data-import.types';
import type {
  ExistingLocation,
  LocationImportRow,
} from '../../delivery-locations/location-import.types';
import { LocationImportWriterService } from '../../delivery-locations/location-import-writer.service';
import { JobsService } from '../../background-jobs/jobs.service';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Delivery-location import orchestration. Generic queue/pipeline logic
 * lives in JobsService; DB writes live in LocationImportWriterService
 * (delivery-locations module). This service only maps Excel rows.
 */
@Injectable()
export class LocationImportService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly jobs: JobsService,
    private readonly locationWriter: LocationImportWriterService,
  ) {}

  async create(
    entity: string,
    file: Express.Multer.File,
    key: string | undefined,
    user: RequestUser,
  ) {
    if (entity !== 'locations')
      throw new BadRequestException(
        'Excel import is currently supported for locations',
      );
    return this.jobs.createJob({
      user,
      entityType: 'locations',
      jobType: MASTER_DATA_IMPORT_JOB_TYPE,
      file,
      idempotencyKey: key,
      storageKeyPrefix: 'locations',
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
    if (entity !== 'locations')
      throw new BadRequestException(
        'Excel import is currently supported for locations',
      );
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Locations');
    sheet.columns = [
      { header: 'code', width: 16 },
      { header: 'name', width: 30 },
      { header: 'addressLine1', width: 34 },
      { header: 'addressLine2', width: 24 },
      { header: 'city', width: 18 },
      { header: 'postalCode', width: 12 },
      { header: 'country', width: 10 },
      { header: 'receivingContactName', width: 20 },
      { header: 'receivingContactPhone', width: 19 },
      { header: 'receivingContactEmail', width: 26 },
    ];
    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFD9E2F3' },
    };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    sheet.addRow([
      'LOC-001',
      'Example Warehouse',
      '123 Example Street',
      '',
      'Hanoi',
      '100000',
      'VN',
      'Nguyen Van A',
      '0900000000',
      'contact@example.com',
    ]);
    sheet.addRow([
      'LOC-002',
      'Example Store',
      '456 Sample Road',
      '',
      'Ho Chi Minh City',
      '700000',
      'VN',
      '',
      '',
      '',
    ]);
    return Buffer.from(await workbook.xlsx.writeBuffer());
  }

  async validate(jobId: string, tenantId: string) {
    const seenCodes = new Set<string>();
    return this.jobs.withJobLock(jobId, () =>
      this.jobs.validateImportJob(jobId, tenantId, {
        requiredColumns: ['code', 'name', 'addressLine1', 'city'],
        businessKey: (raw) => raw.code?.trim().toUpperCase() ?? '',
        fetchExisting: async (tenantId, keys) => {
          const rows = await this.db.query<ExistingLocation[]>(
            `SELECT id,code,name,address_line1,address_line2,city,postal_code,country,receiving_contact_name,receiving_contact_phone,receiving_contact_email,updated_at
             FROM delivery_locations WHERE tenant_id=$1 AND code=ANY($2::text[])`,
            [tenantId, keys],
          );
          return new Map<string, unknown>(
            rows.map((loc) => [loc.code, loc] as const),
          );
        },
        mapRow: ({ rowNumber, raw, hasFormula, existing: existingValue }) => {
          const existing = existingValue as ExistingLocation | undefined;
          let error: string | null = hasFormula
            ? 'Formula cells are not allowed'
            : null;
          const allowed = new Set([
            'code',
            'name',
            'addressLine1',
            'addressLine2',
            'city',
            'postalCode',
            'country',
            'receivingContactName',
            'receivingContactPhone',
            'receivingContactEmail',
          ]);
          if (Object.keys(raw).some((key) => !allowed.has(key)))
            error = 'Unsupported column in workbook';
          const code = String(raw.code ?? '')
            .trim()
            .toUpperCase();
          const name = String(raw.name ?? '').trim();
          const addressLine1 = String(raw.addressLine1 ?? '').trim();
          const addressLine2 = String(raw.addressLine2 ?? '').trim();
          const city = String(raw.city ?? '').trim();
          const postalCode = String(raw.postalCode ?? '').trim();
          const country = String(raw.country ?? '')
            .trim()
            .toUpperCase();
          const receivingContactName = String(
            raw.receivingContactName ?? '',
          ).trim();
          const receivingContactPhone = String(
            raw.receivingContactPhone ?? '',
          ).trim();
          const receivingContactEmail = String(
            raw.receivingContactEmail ?? '',
          ).trim();
          if (!error && (!code || code.length > 64))
            error = 'Code is required and must be at most 64 characters';
          if (!error && seenCodes.has(code))
            error = 'Duplicate code in workbook';
          if (code) seenCodes.add(code);
          if (!error && (!name || name.length > 255))
            error = 'Name is required and must be at most 255 characters';
          if (!error && (!addressLine1 || addressLine1.length > 255))
            error =
              'Address line 1 is required and must be at most 255 characters';
          if (!error && addressLine2.length > 255)
            error = 'Address line 2 must be at most 255 characters';
          if (!error && (!city || city.length > 128))
            error = 'City is required and must be at most 128 characters';
          if (!error && postalCode.length > 32)
            error = 'Postal code must be at most 32 characters';
          if (!error && country && country.length !== 2)
            error = 'Country must be a 2-letter code';
          if (!error && receivingContactName.length > 255)
            error = 'Receiving contact name must be at most 255 characters';
          if (!error && receivingContactPhone.length > 64)
            error = 'Receiving contact phone must be at most 64 characters';
          if (
            !error &&
            receivingContactEmail &&
            !EMAIL_PATTERN.test(receivingContactEmail)
          )
            error = 'Receiving contact email is invalid';
          const planned: LocationImportRow = {
            code,
            name,
            addressLine1,
            city,
            ...(addressLine2 ? { addressLine2 } : {}),
            ...(postalCode ? { postalCode } : {}),
            ...(country ? { country } : {}),
            ...(receivingContactName ? { receivingContactName } : {}),
            ...(receivingContactPhone ? { receivingContactPhone } : {}),
            ...(receivingContactEmail ? { receivingContactEmail } : {}),
          };
          const before = existing
            ? {
                name: existing.name,
                addressLine1: existing.address_line1,
                addressLine2: existing.address_line2,
                city: existing.city,
                postalCode: existing.postal_code,
                country: existing.country,
                receivingContactName: existing.receiving_contact_name,
                receivingContactPhone: existing.receiving_contact_phone,
                receivingContactEmail: existing.receiving_contact_email,
              }
            : null;
          const changedFields = before
            ? Object.keys(planned).filter(
                (key) =>
                  key !== 'code' &&
                  planned[key as keyof LocationImportRow] !==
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
        notifyRoute: '/buyer/master/locations',
      }),
    );
  }

  async execute(jobId: string, tenantId: string) {
    return this.jobs.withJobLock(jobId, () =>
      this.jobs.executeImportJob(jobId, tenantId, {
        applyRow: (row) =>
          this.locationWriter.applyRow(row.id, tenantId, jobId),
        generateArtifacts: (jobId, tenantId) =>
          this.jobs.generateImportArtifacts(jobId, tenantId),
        notifyRoute: '/buyer/master/locations',
      }),
    );
  }
}
