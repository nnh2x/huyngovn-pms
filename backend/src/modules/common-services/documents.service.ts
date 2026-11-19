import {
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
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import type { AppConfiguration } from '../../config/configuration';
import { StoredDocument } from '../../database/entities/stored-document.entity';
import type { RequestUser } from '../auth/jwt.strategy';
import { assertTenantAccess } from '../tenants/tenant-access';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Set([
  'application/pdf',
  'text/plain',
  'image/png',
  'image/jpeg',
]);

@Injectable()
export class DocumentsService {
  private readonly uploadRoot: string;

  constructor(
    @InjectRepository(StoredDocument)
    private readonly documents: Repository<StoredDocument>,
    config: ConfigService<AppConfiguration, true>,
  ) {
    this.uploadRoot =
      config.get<string>('storage.uploadDir', { infer: true }) ??
      join(process.cwd(), 'uploads');
    if (!existsSync(this.uploadRoot)) {
      mkdirSync(this.uploadRoot, { recursive: true });
    }
  }

  async saveUpload(
    user: RequestUser,
    file: Express.Multer.File,
  ): Promise<StoredDocument> {
    if (!user.tenantId) {
      throw new ForbiddenException('Tenant context required to upload');
    }
    if (!file?.buffer?.length) {
      throw new ForbiddenException('Empty file');
    }
    if (file.size > MAX_BYTES) {
      throw new ForbiddenException('File too large');
    }
    if (!ALLOWED_MIME.has(file.mimetype)) {
      throw new ForbiddenException('MIME type not allowed');
    }

    const storageKey = join(
      user.tenantId,
      `${randomUUID()}-${file.originalname}`,
    );
    const absolutePath = join(this.uploadRoot, storageKey);
    mkdirSync(join(this.uploadRoot, user.tenantId), { recursive: true });
    writeFileSync(absolutePath, file.buffer);

    const doc = this.documents.create({
      tenantId: user.tenantId,
      uploadedByUserId: user.sub,
      originalName: file.originalname,
      mimeType: file.mimetype,
      sizeBytes: file.size,
      storageKey,
    });
    return this.documents.save(doc);
  }

  async download(
    id: string,
    user: RequestUser,
  ): Promise<{ stream: StreamableFile; mimeType: string; filename: string }> {
    const doc = await this.documents.findOne({ where: { id } });
    if (!doc) {
      throw new NotFoundException('Document not found');
    }
    assertTenantAccess(doc.tenantId, user);

    const path = join(this.uploadRoot, doc.storageKey);
    if (!existsSync(path)) {
      throw new NotFoundException('File missing on disk');
    }

    return {
      stream: new StreamableFile(createReadStream(path)),
      mimeType: doc.mimeType,
      filename: doc.originalName,
    };
  }
}
