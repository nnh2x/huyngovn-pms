import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  StreamableFile,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import type { Queue } from 'bullmq';
import ExcelJS from 'exceljs';
import {
  createReadStream,
  existsSync,
  mkdirSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { In, Repository } from 'typeorm';
import type { AppConfiguration } from '../../../config/configuration';
import {
  InformationExportJob,
  type InformationExportKind,
} from '../../../database/entities/information-export-job.entity';
import { InformationRequest } from '../../../database/entities/information-request.entity';
import { InformationRequestTarget } from '../../../database/entities/information-request-target.entity';
import { InformationResponse } from '../../../database/entities/information-response.entity';
import { InformationResponseAttachment } from '../../../database/entities/information-response-attachment.entity';
import { InformationResponseComment } from '../../../database/entities/information-response-comment.entity';
import { InformationResponseVersion } from '../../../database/entities/information-response-version.entity';
import { QUEUE_NAMES } from '../../../infrastructure/queue/queue-names';
import { safeExcelValue } from '../../master-data-imports/shared/excel-safety';
import type { RequestUser } from '../../auth/jwt.strategy';
import { assertTenantAccess } from '../../tenants/tenant-access';
import { flattenFields } from '../dynamic-form.engine';
import { InformationAccessService } from './information-access.service';
import {
  InformationAnalyticsService,
  formatAnswerValue,
  snapshotLabel,
} from './information-analytics.service';
import { InformationAttachmentsService } from './information-attachments.service';

const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// Minimal stored-method ZIP writer (no extra dependency) for bulk attachments.
const CRC_TABLE = (() => {
  const table: number[] = [];
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table.push(c >>> 0);
  }
  return table;
})();
function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buf) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
export function createZip(
  files: Array<{ name: string; data: Buffer }>,
): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const f of files) {
    const nameBuf = Buffer.from(f.name.replaceAll('\\', '/'), 'utf8');
    const crc = crc32(f.data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x800, 6); // UTF-8 flag
    local.writeUInt16LE(0, 8); // stored
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(f.data.length, 18);
    local.writeUInt32LE(f.data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    locals.push(local, nameBuf, f.data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(f.data.length, 20);
    central.writeUInt32LE(f.data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBuf);
    offset += local.length + nameBuf.length + f.data.length;
  }
  const centralStart = offset;
  const centralSize = centrals.reduce((s, b) => s + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(centralStart, 16);
  return Buffer.concat([...locals, ...centrals, end]);
}

@Injectable()
export class InformationExportsService {
  private readonly uploadRoot: string;

  constructor(
    @InjectRepository(InformationExportJob)
    private readonly jobs: Repository<InformationExportJob>,
    @InjectRepository(InformationRequest)
    private readonly requests: Repository<InformationRequest>,
    @InjectRepository(InformationRequestTarget)
    private readonly targets: Repository<InformationRequestTarget>,
    @InjectRepository(InformationResponse)
    private readonly responses: Repository<InformationResponse>,
    @InjectRepository(InformationResponseVersion)
    private readonly versions: Repository<InformationResponseVersion>,
    @InjectRepository(InformationResponseAttachment)
    private readonly attachments: Repository<InformationResponseAttachment>,
    @InjectRepository(InformationResponseComment)
    private readonly comments: Repository<InformationResponseComment>,
    private readonly access: InformationAccessService,
    private readonly analytics: InformationAnalyticsService,
    private readonly attachmentsService: InformationAttachmentsService,
    @InjectQueue(QUEUE_NAMES.informationExports) private readonly queue: Queue,
    config: ConfigService<AppConfiguration, true>,
  ) {
    this.uploadRoot =
      config.get<string>('storage.uploadDir', { infer: true }) ??
      join(process.cwd(), 'uploads');
  }

  private async loadRequest(requestId: string, user: RequestUser) {
    const request = await this.requests.findOne({ where: { id: requestId } });
    if (!request) throw new NotFoundException('Information request not found');
    if (user.tenantId !== request.tenantId && !this.access.isPlatform(user)) {
      const mine = await this.access.respondentTargets(requestId, user);
      if (!mine.length) {
        throw new ForbiddenException('Cross-tenant access denied');
      }
      return request;
    }
    assertTenantAccess(request.tenantId, user);
    return request;
  }

  private async assertCanExport(
    request: InformationRequest,
    user: RequestUser,
    responseId?: string,
  ) {
    if (this.access.requestRole(request, user) !== 'none') return 'manager';
    if (responseId) {
      const response = await this.responses.findOne({
        where: { id: responseId, requestId: request.id },
      });
      if (response?.assignmentId) {
        const target = await this.targets.findOne({
          where: { id: response.assignmentId },
        });
        const supplierId = await this.access.supplierProfileIdForUser(user);
        if (
          target &&
          (await this.access.isRespondent(target, user, supplierId))
        )
          return 'respondent';
      }
    }
    throw new ForbiddenException(
      'Only the owner, a reviewer, or the responding user can export this data',
    );
  }

  private async answersOf(
    response: InformationResponse,
  ): Promise<Record<string, unknown>> {
    if (response.currentVersionId) {
      const v = await this.versions.findOne({
        where: { id: response.currentVersionId },
      });
      if (v) return v.answers;
    }
    return response.answers ?? {};
  }

  async generate(
    requestId: string,
    kind: InformationExportKind,
    params: Record<string, unknown> | undefined,
    user: RequestUser,
  ) {
    const request = await this.loadRequest(requestId, user);
    const scope = await this.assertCanExport(
      request,
      user,
      typeof params?.responseId === 'string' ? params.responseId : undefined,
    );
    const schema = await this.attachmentsService.schemaForRequest(request);
    const fields = flattenFields(schema).filter(
      ({ field }) =>
        !['section_header', 'instruction_text'].includes(field.type),
    );
    const targets = await this.targets.find({ where: { requestId } });
    const responses = targets.length
      ? await this.responses.find({
          where: { assignmentId: In(targets.map((t) => t.id)) },
        })
      : [];
    const responseByAssignment = new Map(
      responses.map((r) => [r.assignmentId, r]),
    );

    if (kind === 'attachments') {
      const atts = responses.length
        ? await this.attachments.find({
            where: {
              responseId: In(responses.map((r) => r.id)),
              tenantId: request.tenantId,
            },
          })
        : [];
      const files: Array<{ name: string; data: Buffer }> = [];
      for (const [i, a] of atts.entries()) {
        try {
          files.push({
            name: `${request.requestCode}/${a.responseId.slice(0, 8)}-${i + 1}-${a.originalName}`,
            data: await this.attachmentsService.fileBuffer(a),
          });
        } catch {
          /* missing file skipped; job counters reflect included files */
        }
      }
      return {
        buffer: createZip(files),
        filename: `${request.requestCode}-attachments.zip`,
        mimeType: 'application/zip',
        records: files.length,
      };
    }

    const wb = new ExcelJS.Workbook();
    wb.creator = 'PMS Information & Survey';
    const addAnswersSheet = async (
      ws: ExcelJS.Worksheet,
      response: InformationResponse,
    ) => {
      const answers = await this.answersOf(response);
      ws.addRow([
        'Section',
        'Field',
        'Field Key',
        'Type',
        'Answer',
        'Required',
      ]);
      ws.getRow(1).font = { bold: true };
      for (const { section, field } of fields) {
        let value: unknown;
        if (section.repeatable) {
          const rows = Array.isArray(answers[section.key])
            ? (answers[section.key] as Array<Record<string, unknown>>)
            : [];
          value = rows
            .map((r, i) => `${i + 1}. ${formatAnswerValue(r[field.key])}`)
            .join(' | ');
        } else {
          value = answers[field.key];
        }
        ws.addRow([
          section.title,
          field.label,
          field.key,
          field.type,
          safeExcelValue(formatAnswerValue(value)),
          field.required ? 'Yes' : 'No',
        ]);
      }
    };

    if (kind === 'response') {
      const responseId =
        typeof params?.responseId === 'string'
          ? params.responseId
          : responses[0]?.id;
      const response = responses.find((r) => r.id === responseId);
      if (!response)
        throw new BadRequestException('No response available to export');
      const target = targets.find((t) => t.id === response.assignmentId);
      const meta = wb.addWorksheet('Response');
      meta.addRow(['Request', `${request.requestCode} — ${request.title}`]);
      meta.addRow([
        'Respondent',
        snapshotLabel(
          target?.snapshot,
          target?.respondentUserId ?? target?.supplierId ?? '',
        ),
      ]);
      meta.addRow(['Status', response.status]);
      meta.addRow(['Version', response.currentVersionNumber]);
      meta.addRow(['Submitted At', response.submittedAt?.toISOString() ?? '']);
      if (scope === 'manager') {
        meta.addRow(['Total Score', response.totalScore ?? '']);
      }
      await addAnswersSheet(wb.addWorksheet('Answers'), response);
      if (scope === 'manager') {
        const commentRows = await this.comments.find({
          where: { responseId: response.id },
          order: { createdAt: 'ASC' },
        });
        const cs = wb.addWorksheet('Comments');
        cs.addRow([
          'Field Key',
          'Visibility',
          'Author',
          'Comment',
          'Created At',
        ]);
        for (const c of commentRows)
          cs.addRow([
            c.fieldKey ?? '',
            c.visibility,
            c.authorId,
            safeExcelValue(c.body),
            c.createdAt.toISOString(),
          ]);
      }
      const buffer = Buffer.from(await wb.xlsx.writeBuffer());
      return {
        buffer,
        filename: `${request.requestCode}-response.xlsx`,
        mimeType: XLSX_MIME,
        records: fields.length,
      };
    }

    if (kind === 'comparison') {
      const comparison = await this.analytics.comparison(
        requestId,
        user,
        Array.isArray(params?.supplierIds)
          ? (params.supplierIds as string[])
          : undefined,
      );
      const ws = wb.addWorksheet('Comparison');
      ws.addRow([
        'Section',
        'Field',
        ...comparison.columns.map((c) => c.label),
      ]);
      ws.getRow(1).font = { bold: true };
      for (const row of comparison.rows) {
        const field = fields.find(({ field }) => field.key === row.fieldKey);
        ws.addRow([
          field?.section.title ?? row.sectionKey,
          field?.field.label ?? row.fieldKey,
          ...row.cells.map((c) => safeExcelValue(c)),
        ]);
      }
      const buffer = Buffer.from(await wb.xlsx.writeBuffer());
      return {
        buffer,
        filename: `${request.requestCode}-comparison.xlsx`,
        mimeType: XLSX_MIME,
        records: comparison.rows.length,
      };
    }

    if (kind === 'demand') {
      const demand = await this.analytics.demandConsolidation(
        requestId,
        user,
        typeof params?.groupBy === 'string' ? params.groupBy : 'item',
      );
      const ws = wb.addWorksheet('Consolidation');
      ws.addRow([
        'Group Label',
        'Item',
        'Category',
        'Department',
        'Currency',
        'UOM',
        'Quantity',
        'Estimated Total',
        'Expected From',
        'Expected To',
        'Needs Mapping',
        'Responses',
      ]);
      ws.getRow(1).font = { bold: true };
      for (const r of demand.rows) {
        ws.addRow([
          r.label ?? '',
          r.itemName ?? '',
          r.category ?? '',
          r.department ?? '',
          r.currency ?? '',
          r.uom ?? '',
          r.quantity ?? '',
          r.estimatedTotalAmount ?? '',
          r.expectedFrom ?? '',
          r.expectedTo ?? '',
          r.needsMapping ? 'Yes' : 'No',
          r.responseIds.join(', '),
        ]);
      }
      const ls = wb.addWorksheet('Demand Lines');
      ls.addRow([
        'Response ID',
        'Department',
        'Item ID',
        'Item Name',
        'Quantity',
        'UOM',
        'Currency',
        'Unit Price',
        'Expected Date',
        'Priority',
      ]);
      for (const l of demand.lines) {
        ls.addRow([
          l.responseId,
          l.department,
          l.itemId ?? '',
          safeExcelValue(l.itemName ?? ''),
          l.quantity ?? '',
          l.uom ?? '',
          l.currency ?? '',
          l.estimatedUnitPrice ?? '',
          l.expectedDate ?? '',
          l.priority ?? '',
        ]);
      }
      const buffer = Buffer.from(await wb.xlsx.writeBuffer());
      return {
        buffer,
        filename: `${request.requestCode}-demand.xlsx`,
        mimeType: XLSX_MIME,
        records: demand.lines.length,
      };
    }

    if (kind === 'summary') {
      const meta = wb.addWorksheet('Summary');
      for (const [k, v] of [
        ['Request Code', request.requestCode],
        ['Title', request.title],
        ['Type', request.requestType],
        ['Status', request.status],
        ['Owner', request.ownerId],
        ['Due Date', request.dueDate?.toISOString() ?? ''],
        ['Assignments', targets.length],
        [
          'Submitted',
          targets.filter((t) =>
            ['submitted', 'accepted', 'rejected'].includes(t.status),
          ).length,
        ],
        ['Accepted', targets.filter((t) => t.status === 'accepted').length],
        ['Rejected', targets.filter((t) => t.status === 'rejected').length],
        [
          'Revision Required',
          targets.filter((t) => t.status === 'revision_required').length,
        ],
      ] as Array<[string, unknown]>)
        meta.addRow([k, safeExcelValue(v ?? '')]);
      const as = wb.addWorksheet('Assignments');
      as.addRow([
        'Respondent',
        'Kind',
        'Status',
        'Progress',
        'Due Date',
        'Response ID',
        'Version',
        'Submitted At',
      ]);
      for (const t of targets) {
        const r = responseByAssignment.get(t.id);
        as.addRow([
          snapshotLabel(t.snapshot, t.scopeKey),
          t.targetKind,
          t.status,
          t.progress,
          t.dueDate?.toISOString() ?? '',
          r?.id ?? '',
          r?.currentVersionNumber ?? '',
          r?.submittedAt?.toISOString() ?? '',
        ]);
      }
      const buffer = Buffer.from(await wb.xlsx.writeBuffer());
      return {
        buffer,
        filename: `${request.requestCode}-summary.xlsx`,
        mimeType: XLSX_MIME,
        records: targets.length,
      };
    }

    // all_responses (dynamic columns from template fields)
    const ws = wb.addWorksheet('Responses');
    ws.addRow([
      'Respondent',
      'Kind',
      'Status',
      'Version',
      'Submitted At',
      ...fields.map(({ field }) => field.label),
    ]);
    ws.getRow(1).font = { bold: true };
    let records = 0;
    for (const t of targets) {
      const r = responseByAssignment.get(t.id);
      const answers = r ? await this.answersOf(r) : {};
      const values = fields.map(({ section, field }) => {
        let v: unknown;
        if (section.repeatable) {
          const rows = Array.isArray(answers[section.key])
            ? (answers[section.key] as Array<Record<string, unknown>>)
            : [];
          v = rows.map((row) => formatAnswerValue(row[field.key])).join(' | ');
        } else v = answers[field.key];
        return safeExcelValue(formatAnswerValue(v));
      });
      ws.addRow([
        snapshotLabel(t.snapshot, t.scopeKey),
        t.targetKind,
        t.status,
        r?.currentVersionNumber ?? '',
        r?.submittedAt?.toISOString() ?? '',
        ...values,
      ]);
      records += 1;
    }
    const buffer = Buffer.from(await wb.xlsx.writeBuffer());
    return {
      buffer,
      filename: `${request.requestCode}-responses.xlsx`,
      mimeType: XLSX_MIME,
      records,
    };
  }

  async createJob(
    requestId: string,
    kind: InformationExportKind,
    params: Record<string, unknown> | undefined,
    user: RequestUser,
  ) {
    const request = await this.loadRequest(requestId, user);
    await this.assertCanExport(
      request,
      user,
      typeof params?.responseId === 'string' ? params.responseId : undefined,
    );
    const job = await this.jobs.save(
      this.jobs.create({
        tenantId: request.tenantId,
        requestId,
        jobType: kind,
        status: 'queued',
        progress: 0,
        totalRecords: 0,
        processedRecords: 0,
        successCount: 0,
        failedCount: 0,
        params: params ?? null,
        requestedBy: user.sub,
      }),
    );
    await this.access.logActivity({
      tenantId: request.tenantId,
      entityType: 'information_request',
      entityId: requestId,
      action: 'export_requested',
      actorId: user.sub,
      metadata: { kind, jobId: job.id },
    });
    await this.schedule(job.id, request.tenantId);
    return job;
  }

  async schedule(jobId: string, tenantId: string): Promise<void> {
    try {
      await Promise.race([
        this.queue.add(
          'export',
          { jobId, tenantId },
          {
            jobId: `info-export-${jobId}`,
            attempts: 2,
            backoff: { type: 'exponential', delay: 1000 },
            removeOnComplete: { age: 3600 },
            removeOnFail: false,
          },
        ),
        new Promise((_resolve, reject) =>
          setTimeout(() => reject(new Error('queue timeout')), 2500),
        ),
      ]);
      // Single-process dev runs have Redis but no worker: if the job is
      // still queued after a grace period, claim and process it inline.
      // The status claim in processJob makes this race-safe with a worker.
      const timer = setTimeout(() => {
        void (async () => {
          const job = await this.jobs.findOne({ where: { id: jobId } });
          if (job?.status === 'queued') await this.processJob(jobId, tenantId);
        })();
      }, 8000);
      timer.unref?.();
    } catch {
      // Redis/worker unavailable: process in-process so the UI job still completes.
      void this.processJob(jobId, tenantId);
    }
  }

  async processJob(jobId: string, tenantId: string): Promise<void> {
    const claim = await this.jobs
      .createQueryBuilder()
      .update(InformationExportJob)
      .set({
        status: 'processing',
        progress: 5,
        startedAt: new Date(),
        errorMessage: null,
      })
      .where('id = :id AND tenant_id = :tenantId AND status IN (:...open)', {
        id: jobId,
        tenantId,
        open: ['queued', 'failed'],
      })
      .execute();
    if (!claim.affected) return;
    const job = await this.jobs.findOne({ where: { id: jobId, tenantId } });
    if (!job || !job.requestId) return;
    try {
      const request = await this.requests.findOne({
        where: { id: job.requestId },
      });
      if (!request) throw new Error('Request no longer exists');
      if (['cancelled', 'closed'].includes(request.status)) {
        throw new Error(`Request is ${request.status}; export aborted`);
      }
      // Authorization was checked at job creation; re-check as the requester.
      if (
        request.ownerId !== job.requestedBy &&
        !(request.reviewerIds ?? []).includes(job.requestedBy)
      ) {
        throw new Error('Requester is no longer authorized for this export');
      }
      const generated = await this.generate(
        job.requestId,
        job.jobType,
        job.params ?? undefined,
        {
          sub: job.requestedBy,
          email: '',
          role: 'buyer',
          tenantId,
          supplierPortalRole: null,
        } as never,
      );
      const dir = join(this.uploadRoot, 'information-exports', tenantId, jobId);
      mkdirSync(dir, { recursive: true });
      const storageKey = join(
        'information-exports',
        tenantId,
        jobId,
        generated.filename,
      );
      writeFileSync(join(this.uploadRoot, storageKey), generated.buffer);
      job.status = 'completed';
      job.progress = 100;
      job.totalRecords = generated.records;
      job.processedRecords = generated.records;
      job.successCount = generated.records;
      job.failedCount = 0;
      job.resultFileName = generated.filename;
      job.resultStorageKey = storageKey;
      job.resultMimeType = generated.mimeType;
      job.completedAt = new Date();
      await this.jobs.save(job);
      await this.access.logActivity({
        tenantId,
        entityType: 'information_request',
        entityId: job.requestId,
        action: 'export_completed',
        actorId: job.requestedBy,
        metadata: { kind: job.jobType, jobId },
      });
    } catch (err) {
      job.status = 'failed';
      job.failedCount += 1;
      job.errorMessage =
        err instanceof Error ? err.message.slice(0, 500) : 'Export failed';
      job.completedAt = new Date();
      await this.jobs.save(job).catch(() => undefined);
    }
  }

  private async loadJob(jobId: string, user: RequestUser) {
    const job = await this.jobs.findOne({ where: { id: jobId } });
    if (!job) throw new NotFoundException('Export job not found');
    assertTenantAccess(job.tenantId, user);
    if (!this.access.isPlatform(user) && job.requestedBy !== user.sub) {
      if (job.requestId) {
        const request = await this.requests.findOne({
          where: { id: job.requestId },
        });
        if (!request || this.access.requestRole(request, user) === 'none') {
          throw new ForbiddenException(
            'You do not have access to this export job',
          );
        }
      } else {
        throw new ForbiddenException(
          'You do not have access to this export job',
        );
      }
    }
    return job;
  }

  async listJobs(
    user: RequestUser,
    query: {
      requestId?: string;
      status?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const tenantId = this.access.tenantId(user);
    const qb = this.jobs
      .createQueryBuilder('j')
      .where('j.tenant_id = :tenantId', { tenantId });
    if (!this.access.isPlatform(user))
      qb.andWhere('j.requested_by = :uid', { uid: user.sub });
    if (query.requestId)
      qb.andWhere('j.request_id = :requestId', { requestId: query.requestId });
    if (query.status)
      qb.andWhere('j.status = :status', { status: query.status });
    qb.orderBy('j.createdAt', 'DESC');
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const [data, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return {
      data: data.map((j) => {
        const dto = { ...j };
        delete (dto as Partial<InformationExportJob>).resultStorageKey;
        return dto;
      }),
      total,
      page,
      limit,
    };
  }

  async getJob(jobId: string, user: RequestUser) {
    const job = await this.loadJob(jobId, user);
    const rest = { ...job };
    delete (rest as Partial<InformationExportJob>).resultStorageKey;
    return rest as Omit<InformationExportJob, 'resultStorageKey'>;
  }

  async downloadJob(jobId: string, user: RequestUser) {
    const job = await this.loadJob(jobId, user);
    if (job.status !== 'completed' || !job.resultStorageKey) {
      throw new BadRequestException('Export is not completed yet');
    }
    const path = join(this.uploadRoot, job.resultStorageKey);
    if (!existsSync(path)) throw new NotFoundException('Export file missing');
    return {
      stream: new StreamableFile(createReadStream(path)),
      mimeType: job.resultMimeType ?? XLSX_MIME,
      filename: job.resultFileName ?? 'export.xlsx',
    };
  }

  async retryJob(jobId: string, user: RequestUser) {
    const job = await this.loadJob(jobId, user);
    if (job.status !== 'failed') {
      throw new BadRequestException('Only failed export jobs can be retried');
    }
    job.status = 'queued';
    job.errorMessage = null;
    job.progress = 0;
    job.completedAt = null;
    const saved = await this.jobs.save(job);
    await this.schedule(saved.id, saved.tenantId);
    const rest = { ...saved };
    delete (rest as Partial<InformationExportJob>).resultStorageKey;
    return rest as Omit<InformationExportJob, 'resultStorageKey'>;
  }
}
