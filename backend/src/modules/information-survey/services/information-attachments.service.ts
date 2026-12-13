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
  createReadStream,
  existsSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { InformationRequest } from '../../../database/entities/information-request.entity';
import { InformationRequestTarget } from '../../../database/entities/information-request-target.entity';
import { InformationResponse } from '../../../database/entities/information-response.entity';
import { InformationResponseAttachment } from '../../../database/entities/information-response-attachment.entity';
import { InformationTemplateVersion } from '../../../database/entities/information-template-version.entity';
import type { AppConfiguration } from '../../../config/configuration';
import type { RequestUser } from '../../auth/jwt.strategy';
import { flattenFields } from '../dynamic-form.engine';
import type { InformationFormSchema } from '../information-survey.types';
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
    private readonly access: InformationAccessService,
    config: ConfigService<AppConfiguration, true>,
  ) {
    this.uploadRoot =
      config.get<string>('storage.uploadDir', { infer: true }) ??
      join(process.cwd(), 'uploads');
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
    const dir = join(
      this.uploadRoot,
      'information',
      request.tenantId,
      response.id,
    );
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(this.uploadRoot, storageKey), file.buffer);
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
    const path = join(this.uploadRoot, attachment.storageKey);
    if (!existsSync(path)) throw new NotFoundException('File missing on disk');
    return {
      stream: new StreamableFile(createReadStream(path)),
      mimeType: attachment.mimeType,
      filename: attachment.originalName,
    };
  }

  async remove(attachmentId: string, user: RequestUser) {
    const { attachment, target } = await this.loadAccessible(
      attachmentId,
      user,
    );
    await this.assertRespondentCanEdit(target, user);
    if (attachment.responseVersionId !== null) {
      throw new BadRequestException(
        'Submitted attachments are immutable; remove is only available while the response is a draft',
      );
    }
    await this.attachments.delete({ id: attachment.id });
    const path = join(this.uploadRoot, attachment.storageKey);
    if (existsSync(path)) {
      try {
        unlinkSync(path);
      } catch {
        /* row deletion is authoritative */
      }
    }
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

  fileBuffer(attachment: InformationResponseAttachment): Buffer {
    const path = join(this.uploadRoot, attachment.storageKey);
    if (!existsSync(path)) throw new NotFoundException('File missing on disk');
    return readFileSync(path);
  }
}
