import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  StreamableFile,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { InformationRequest } from '../../../database/entities/information-request.entity';
import { InformationRequestTarget } from '../../../database/entities/information-request-target.entity';
import { InformationResponse } from '../../../database/entities/information-response.entity';
import { InformationResponseAttachment } from '../../../database/entities/information-response-attachment.entity';
import { InformationFieldGuideAttachment } from '../../../database/entities/information-field-guide-attachment.entity';
import { QuotationLineRequirementResponse } from '../../../database/entities/quotation-line-requirement-response.entity';
import { RfqLineRequirement } from '../../../database/entities/rfq-line-requirement.entity';
import { SupplierQuotation } from '../../../database/entities/supplier-quotation.entity';
import { SupplierQuotationLine } from '../../../database/entities/supplier-quotation-line.entity';
import { InformationTemplateVersion } from '../../../database/entities/information-template-version.entity';
import type { AppConfiguration } from '../../../config/configuration';
import type { RequestUser } from '../../auth/jwt.strategy';
import { flattenFields } from '../dynamic-form.engine';
import type { InformationFormSchema } from '../information-survey.types';
import { S3ObjectStorage } from '../../../infrastructure/storage/s3-object-storage.service';
import { InformationAccessService } from './information-access.service';

const DEFAULT_FILE_EXTENSIONS = [
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'csv',
  'txt',
  'png',
  'jpg',
  'jpeg',
  'zip',
];
const DEFAULT_IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'gif', 'webp'];
const SUPPORTING_EXTENSIONS = [
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'csv',
  'txt',
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'zip',
];
const HARD_MAX_BYTES = 25 * 1024 * 1024;
const EDITABLE_ASSIGNMENT_STATUSES = ['pending', 'draft', 'revision_required'];

@Injectable()
export class InformationAttachmentsService {
  private readonly uploadRoot: string;

  constructor(
    @InjectRepository(InformationResponseAttachment)
    private readonly attachments: Repository<InformationResponseAttachment>,
    @InjectRepository(InformationResponse)
    private readonly responses: Repository<InformationResponse>,
    @InjectRepository(InformationRequestTarget)
    private readonly targets: Repository<InformationRequestTarget>,
    @InjectRepository(InformationRequest)
    private readonly requests: Repository<InformationRequest>,
    @InjectRepository(InformationTemplateVersion)
    private readonly versions: Repository<InformationTemplateVersion>,
    @InjectRepository(InformationFieldGuideAttachment)
    private readonly fieldGuides: Repository<InformationFieldGuideAttachment>,
    @InjectRepository(QuotationLineRequirementResponse)
    private readonly quotationLinks: Repository<QuotationLineRequirementResponse>,
    @InjectRepository(SupplierQuotation)
    private readonly quotations: Repository<SupplierQuotation>,
    @InjectRepository(SupplierQuotationLine)
    private readonly quotationLines: Repository<SupplierQuotationLine>,
    private readonly access: InformationAccessService,
    private readonly s3: S3ObjectStorage,
    config: ConfigService<AppConfiguration, true>,
  ) {
    this.uploadRoot =
      config.get<string>('storage.uploadDir', { infer: true }) ??
      join(process.cwd(), 'uploads');
  }

  /**
   * Object storage for uploaded files: S3 when configured (S3_ENDPOINT or
   * credentials present, outside tests), otherwise the legacy local disk
   * under `storage.uploadDir`. Reads fall back to local disk so files
   * uploaded before the S3 switch remain downloadable; writes fall back
   * to local disk only if S3 is unreachable.
   */
  private get useS3(): boolean {
    return (
      process.env.NODE_ENV !== 'test' &&
      Boolean(process.env.S3_ENDPOINT || process.env.S3_ACCESS_KEY_ID)
    );
  }

  async storeStoredFile(
    storageKey: string,
    data: Buffer,
    mimeType: string,
  ): Promise<void> {
    if (this.useS3) {
      try {
        await this.s3.put(storageKey, data, mimeType);
        return;
      } catch {
        // fall through to local disk below
      }
    }
    const path = join(this.uploadRoot, storageKey);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data);
  }

  private async readStoredFile(storageKey: string): Promise<Buffer> {
    if (this.useS3) {
      try {
        return await this.s3.get(storageKey);
      } catch {
        // fall through to legacy local file
      }
    }
    const path = join(this.uploadRoot, storageKey);
    if (!existsSync(path)) throw new NotFoundException('File missing on disk');
    return readFileSync(path);
  }

  private async existsStoredFile(storageKey: string): Promise<boolean> {
    if (this.useS3) {
      try {
        await this.s3.get(storageKey);
        return true;
      } catch {
        // fall through to local check
      }
    }
    return existsSync(join(this.uploadRoot, storageKey));
  }

  async deleteStoredFile(storageKey: string): Promise<void> {
    if (this.useS3) {
      try {
        await this.s3.delete(storageKey);
      } catch {
        // local cleanup below still runs; row deletion is authoritative
      }
    }
    const path = join(this.uploadRoot, storageKey);
    if (existsSync(path)) {
      try {
        unlinkSync(path);
      } catch {
        // ignore — row deletion is authoritative
      }
    }
  }

  /** Copies a stored object to a new key (used for revision working copies). */
  async duplicateStoredFile(
    sourceKey: string,
    newKey: string,
    mimeType: string,
  ): Promise<void> {
    const bytes = await this.readStoredFile(sourceKey);
    await this.storeStoredFile(newKey, bytes, mimeType);
  }

  async schemaForRequest(
    request: InformationRequest,
  ): Promise<InformationFormSchema> {
    const version = await this.versions.findOne({
      where: { id: request.templateVersionId },
    });
    if (!version) throw new NotFoundException('Template version not found');
    return version.schema as unknown as InformationFormSchema;
  }

  async assertRespondentCanEdit(
    target: InformationRequestTarget,
    user: RequestUser,
  ): Promise<InformationRequest> {
    const request = await this.requests.findOne({
      where: { id: target.requestId },
    });
    if (!request) throw new NotFoundException('Information request not found');
    const supplierProfileId = await this.access.supplierProfileIdForUser(user);
    await this.access.assertTenantOrSupplierParty(
      request.tenantId,
      user,
      target.supplierId,
    );
    if (!(await this.access.isRespondent(target, user, supplierProfileId))) {
      throw new ForbiddenException(
        'You are not a respondent for this assignment',
      );
    }
    if (!EDITABLE_ASSIGNMENT_STATUSES.includes(target.status)) {
      throw new BadRequestException(
        `Assignment in status "${target.status}" cannot be edited`,
      );
    }
    if (['draft', 'closed', 'cancelled'].includes(request.status)) {
      throw new BadRequestException(
        `Request is ${request.status} and no longer accepts responses`,
      );
    }
    return request;
  }

  async uploadForAssignment(
    assignmentId: string,
    fieldKey: string,
    file: Express.Multer.File,
    user: RequestUser,
  ): Promise<Omit<InformationResponseAttachment, 'storageKey'>> {
    if (!file?.buffer?.length) throw new BadRequestException('Empty file');
    const target = await this.targets.findOne({ where: { id: assignmentId } });
    if (!target) throw new NotFoundException('Assignment not found');
    const request = await this.assertRespondentCanEdit(target, user);
    const schema = await this.schemaForRequest(request);
    const flat = flattenFields(schema).find(
      ({ field }) => field.key === fieldKey,
    );
    if (!flat || !['file_upload', 'image_upload'].includes(flat.field.type)) {
      throw new BadRequestException(
        `Field "${fieldKey}" does not accept file uploads`,
      );
    }
    const field = flat.field;
    const ext = (file.originalname.split('.').pop() ?? '').toLowerCase();
    const allowed = (
      field.validation?.allowedExtensions?.length
        ? field.validation.allowedExtensions
        : field.type === 'image_upload'
          ? DEFAULT_IMAGE_EXTENSIONS
          : DEFAULT_FILE_EXTENSIONS
    ).map((e) => e.replace('.', '').toLowerCase());
    if (!ext || !allowed.includes(ext)) {
      throw new BadRequestException(
        `File type ".${ext}" is not allowed for "${field.label}". Allowed: ${allowed.join(', ')}`,
      );
    }
    if (field.type === 'image_upload' && !file.mimetype.startsWith('image/')) {
      throw new BadRequestException('Image upload must be an image file');
    }
    const maxBytes = Math.min(
      HARD_MAX_BYTES,
      (field.validation?.maxFileSizeMb ?? 25) * 1024 * 1024,
    );
    if (file.size > maxBytes) {
      throw new BadRequestException(
        `File exceeds the ${Math.round(maxBytes / 1024 / 1024)} MB limit for "${field.label}"`,
      );
    }
    let response = await this.responses.findOne({ where: { assignmentId } });
    if (!response) {
      response = await this.responses.save(
        this.responses.create({
          tenantId: request.tenantId,
          assignmentId,
          requestId: request.id,
          templateVersionId: request.templateVersionId,
          status: 'draft',
          answers: {},
          currentVersionNumber: 0,
          rowVersion: 1,
        }),
      );
      target.responseId = response.id;
      target.status = 'draft';
      await this.targets.save(target);
    }
    const existing = await this.attachments.find({
      where: {
        responseId: response.id,
        fieldKey,
        responseVersionId: undefined as never,
      },
    });
    const working = existing.filter((a) => a.responseVersionId === null);
    const maxFiles = field.validation?.maxFiles ?? 10;
    if (working.length >= maxFiles) {
      throw new BadRequestException(
        `"${field.label}" allows at most ${maxFiles} file(s)`,
      );
    }
    const safeName = file.originalname
      .replace(/[\\/\r\n\0]/g, '_')
      .slice(0, 200);
    const storageKey = join(
      'information',
      request.tenantId,
      response.id,
      `${randomUUID()}-${safeName}`,
    );
    await this.storeStoredFile(storageKey, file.buffer, file.mimetype);
    const saved = await this.attachments.save(
      this.attachments.create({
        tenantId: request.tenantId,
        responseId: response.id,
        responseVersionId: null,
        fieldKey,
        originalName: safeName,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        storageKey,
        version: working.length + 1,
        uploadedBy: user.sub,
      }),
    );
    const dto = { ...saved };
    delete (dto as Partial<typeof saved>).storageKey;
    return dto;
  }

  private async loadAccessible(attachmentId: string, user: RequestUser) {
    const attachment = await this.attachments.findOne({
      where: { id: attachmentId },
    });
    if (!attachment) throw new NotFoundException('Attachment not found');
    const response = await this.responses.findOne({
      where: { id: attachment.responseId },
    });
    if (!response) throw new NotFoundException('Response not found');
    // Quotation requirement responses have no assignment/request: access is
    // governed by the linked supplier quotation instead.
    if (!response.assignmentId || !response.requestId) {
      const link = await this.quotationLinks.findOne({
        where: { responseId: response.id },
      });
      if (!link) throw new NotFoundException('Assignment not found');
      const qLine = await this.quotationLines.findOne({
        where: { id: link.quotationLineId },
      });
      const quotation = qLine
        ? await this.quotations.findOne({
            where: { id: qLine.supplierQuotationId },
          })
        : null;
      if (!quotation) throw new NotFoundException('Quotation not found');
      const isSupplierOwner =
        user.role === 'supplier' &&
        quotation.supplierTenantId === user.tenantId;
      const isBuyerOwner =
        (user.role === 'buyer' || user.role === 'platform_admin') &&
        (user.role === 'platform_admin' ||
          quotation.buyerTenantId === user.tenantId);
      if (!isSupplierOwner && !isBuyerOwner) {
        throw new ForbiddenException(
          'You do not have access to this attachment',
        );
      }
      return {
        attachment,
        response,
        target: null,
        request: null,
        quotation,
        quotationLink: link,
      };
    }
    const target = await this.targets.findOne({
      where: { id: response.assignmentId },
    });
    const request = await this.requests.findOne({
      where: { id: response.requestId },
    });
    if (!target || !request)
      throw new NotFoundException('Assignment not found');
    await this.access.assertTenantOrSupplierParty(
      attachment.tenantId,
      user,
      target.supplierId,
    );
    const role = this.access.requestRole(request, user);
    const supplierProfileId = await this.access.supplierProfileIdForUser(user);
    const isRespondent = await this.access.isRespondent(
      target,
      user,
      supplierProfileId,
    );
    if (role === 'none' && !isRespondent) {
      throw new ForbiddenException('You do not have access to this attachment');
    }
    return { attachment, response, target, request };
  }

  async download(attachmentId: string, user: RequestUser) {
    const { attachment } = await this.loadAccessible(attachmentId, user);
    const bytes = await this.readStoredFile(attachment.storageKey);
    return {
      stream: new StreamableFile(bytes),
      mimeType: attachment.mimeType,
      filename: attachment.originalName,
    };
  }

  async remove(attachmentId: string, user: RequestUser) {
    const { attachment, target, quotation } = await this.loadAccessible(
      attachmentId,
      user,
    );
    if (target) {
      await this.assertRespondentCanEdit(target, user);
    } else if (quotation) {
      if (
        quotation.supplierTenantId !== user.tenantId ||
        quotation.status !== 'draft'
      ) {
        throw new ForbiddenException(
          'Only the supplier who owns a draft quotation can remove its attachments',
        );
      }
    }
    if (attachment.responseVersionId !== null) {
      throw new BadRequestException(
        'Submitted attachments are immutable; remove is only available while the response is a draft',
      );
    }
    await this.attachments.delete({ id: attachment.id });
    await this.deleteStoredFile(attachment.storageKey);
    return { id: attachment.id, deleted: true };
  }

  async listForResponse(
    responseId: string,
  ): Promise<Array<Omit<InformationResponseAttachment, 'storageKey'>>> {
    const rows = await this.attachments.find({
      where: { responseId },
      order: { createdAt: 'ASC' },
    });
    return rows.map((r) => {
      const dto = { ...r };
      delete (dto as Partial<InformationResponseAttachment>).storageKey;
      return dto;
    });
  }

  /**
   * Request-level supporting files (uploaded while creating a request,
   * before any response exists). Files land under
   * uploads/information-requests/<tenantId>/… and the returned storageKey
   * is the only reference persisted (inside request.supportingAttachments
   * metadata); downloads resolve the key server-side by index so clients
   * never supply a storage path directly.
   */
  async uploadSupportingFile(
    file: Express.Multer.File,
    user: RequestUser,
  ): Promise<{
    storageKey: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
  }> {
    const tenantId = this.access.tenantId(user);
    if (!file?.buffer?.length) throw new BadRequestException('Empty file');
    const ext = (file.originalname.split('.').pop() ?? '').toLowerCase();
    if (!ext || !SUPPORTING_EXTENSIONS.includes(ext)) {
      throw new BadRequestException(
        `File type ".${ext}" is not allowed. Allowed: ${SUPPORTING_EXTENSIONS.join(', ')}`,
      );
    }
    if (file.size > HARD_MAX_BYTES) {
      throw new BadRequestException('File exceeds the 25 MB limit');
    }
    const safeName = file.originalname
      .replace(/[\\/\r\n\0]/g, '_')
      .slice(0, 200);
    const storageKey = join(
      'information-requests',
      tenantId,
      `${randomUUID()}-${safeName}`,
    );
    await this.storeStoredFile(storageKey, file.buffer, file.mimetype);
    return {
      storageKey,
      originalName: safeName,
      mimeType: file.mimetype,
      sizeBytes: file.size,
    };
  }

  /** Validates + sanitizes supporting-attachment metadata supplied at request creation. */
  async validateSupportingAttachments(
    tenantId: string,
    items: Array<Record<string, unknown>>,
  ): Promise<Array<Record<string, unknown>>> {
    const prefix = `information-requests/${tenantId}/`;
    const validated: Array<Record<string, unknown>> = [];
    for (const raw of items) {
      const storageKey =
        typeof raw.storageKey === 'string' ? raw.storageKey : '';
      const originalName =
        typeof raw.originalName === 'string' ? raw.originalName : '';
      if (
        !storageKey.startsWith(prefix) ||
        storageKey.includes('..') ||
        storageKey.includes('\\') ||
        !originalName
      ) {
        throw new BadRequestException(
          'Supporting attachment is invalid — upload the file through the attachment upload first',
        );
      }
      if (!(await this.existsStoredFile(storageKey))) {
        throw new BadRequestException(
          `Supporting attachment "${originalName}" was not found — please upload it again`,
        );
      }
      validated.push({
        storageKey,
        originalName: originalName.slice(0, 255),
        mimeType:
          typeof raw.mimeType === 'string'
            ? raw.mimeType
            : 'application/octet-stream',
        sizeBytes: typeof raw.sizeBytes === 'number' ? raw.sizeBytes : 0,
      });
    }
    return validated;
  }

  async downloadSupportingFile(
    requestId: string,
    index: number,
    user: RequestUser,
  ) {
    const request = await this.requests.findOne({ where: { id: requestId } });
    if (!request) throw new NotFoundException('Information request not found');
    if (user.tenantId !== request.tenantId && !this.access.isPlatform(user)) {
      const mine = await this.access.respondentTargets(requestId, user);
      if (!mine.length)
        throw new ForbiddenException('Cross-tenant access denied');
    }
    const items = request.supportingAttachments ?? [];
    const item = items[index];
    if (!item || typeof item.storageKey !== 'string') {
      throw new NotFoundException('Supporting attachment not found');
    }
    const prefix = `information-requests/${request.tenantId}/`;
    if (!item.storageKey.startsWith(prefix) || item.storageKey.includes('..')) {
      throw new ForbiddenException('Invalid supporting attachment reference');
    }
    const bytes = await this.readStoredFile(item.storageKey);
    return {
      stream: new StreamableFile(bytes),
      mimeType:
        typeof item.mimeType === 'string'
          ? item.mimeType
          : 'application/octet-stream',
      filename:
        typeof item.originalName === 'string'
          ? item.originalName
          : 'attachment',
    };
  }

  /**
   * Downloads one per-question guide file. With a requestId, access is
   * governed by that request (owner/reviewer/respondent, incl. cross-tenant
   * suppliers) and the file is resolved from the pinned template version;
   * without one (builder preview), only the uploading tenant's own keys
   * under information-requests/<tenantId>/ are accepted.
   */
  async downloadFieldGuide(
    input: {
      requestId?: string;
      quotationId?: string;
      rfqLineRequirementId?: string;
      fieldKey?: string;
      index: number;
      storageKey?: string;
    },
    user: RequestUser,
  ) {
    let storageKey = input.storageKey;
    let filename = 'guide-file';
    let mimeType = 'application/octet-stream';
    if (input.quotationId) {
      // Supplier/buyer quotation context: resolve the guide file from the
      // RFQ requirement snapshot after verifying quotation party access.
      const quotation = await this.quotations.findOne({
        where: { id: input.quotationId },
      });
      if (!quotation) throw new NotFoundException('Quotation not found');
      const isSupplierOwner =
        user.role === 'supplier' &&
        quotation.supplierTenantId === user.tenantId;
      const isBuyerOwner =
        (user.role === 'buyer' || user.role === 'platform_admin') &&
        (user.role === 'platform_admin' ||
          quotation.buyerTenantId === user.tenantId);
      if (!isSupplierOwner && !isBuyerOwner) {
        throw new ForbiddenException(
          'You do not have access to this quotation',
        );
      }
      if (!input.rfqLineRequirementId || !input.fieldKey) {
        throw new BadRequestException(
          'rfqLineRequirementId and fieldKey are required with quotationId',
        );
      }
      const req = await this.requests.manager
        .getRepository(RfqLineRequirement)
        .findOne({ where: { id: input.rfqLineRequirementId } });
      if (!req) throw new NotFoundException('RFQ line requirement not found');
      const schema = req.schemaSnapshot as unknown as InformationFormSchema;
      const field = flattenFields(schema).find(
        ({ field: f }) => f.key === input.fieldKey,
      )?.field;
      const item = field?.guideAttachments?.[input.index];
      if (!item?.storageKey) {
        throw new NotFoundException('Guide attachment not found');
      }
      storageKey = item.storageKey;
      filename = item.originalName || filename;
      mimeType = item.mimeType || mimeType;
    } else if (input.requestId) {
      const request = await this.requests.findOne({
        where: { id: input.requestId },
      });
      if (!request)
        throw new NotFoundException('Information request not found');
      if (user.tenantId !== request.tenantId && !this.access.isPlatform(user)) {
        const mine = await this.access.respondentTargets(input.requestId, user);
        if (!mine.length)
          throw new ForbiddenException('Cross-tenant access denied');
      }
      if (!input.fieldKey) {
        throw new BadRequestException('fieldKey is required with requestId');
      }
      const schema = await this.schemaForRequest(request);
      const field = flattenFields(schema).find(
        ({ field: f }) => f.key === input.fieldKey,
      )?.field;
      // Prefer the relational row (queryable/reusable); fall back to the
      // schema JSON for versions published before the guide table existed.
      const row = await this.fieldGuides.findOne({
        where: {
          versionId: request.templateVersionId,
          fieldKey: input.fieldKey,
          sortOrder: input.index,
        },
      });
      const item = row
        ? {
            storageKey: row.storageKey,
            originalName: row.originalName,
            mimeType: row.mimeType ?? undefined,
          }
        : field?.guideAttachments?.[input.index];
      if (!item?.storageKey) {
        throw new NotFoundException('Guide attachment not found');
      }
      storageKey = item.storageKey;
      filename = item.originalName || filename;
      mimeType = item.mimeType || mimeType;
    } else {
      if (!storageKey) {
        throw new BadRequestException(
          'storageKey is required without requestId',
        );
      }
      const tenantId = this.access.tenantId(user);
      const prefix = `information-requests/${tenantId}/`;
      if (!storageKey.startsWith(prefix) || storageKey.includes('..')) {
        throw new ForbiddenException('Cross-tenant access denied');
      }
      const base = storageKey.split('/').pop() ?? storageKey;
      filename = base.replace(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-/,
        '',
      );
    }
    const bytes = await this.readStoredFile(storageKey);
    return { stream: new StreamableFile(bytes), mimeType, filename };
  }

  async fileBuffer(attachment: InformationResponseAttachment): Promise<Buffer> {
    return this.readStoredFile(attachment.storageKey);
  }
}
