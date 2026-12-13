import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { InformationRequest } from '../../../database/entities/information-request.entity';
import { InformationTemplate } from '../../../database/entities/information-template.entity';
import { InformationFieldGuideAttachment } from '../../../database/entities/information-field-guide-attachment.entity';
import { InformationTemplateField } from '../../../database/entities/information-template-field.entity';
import { InformationTemplateSection } from '../../../database/entities/information-template-section.entity';
import { InformationTemplateVersion } from '../../../database/entities/information-template-version.entity';
import { User } from '../../../database/entities/user.entity';
import {
  paginationSkipTake,
  toPaginatedResult,
  type PaginatedResult,
} from '../../../common/dto/pagination-query.dto';
import type { RequestUser } from '../../auth/jwt.strategy';
import { assertTenantAccess } from '../../tenants/tenant-access';
import {
  flattenFields,
  sortSchema,
  validateSchema,
} from '../dynamic-form.engine';
import type {
  CloneTemplateDto,
  CreateNewVersionDto,
  CreateTemplateDto,
  ListTemplatesQueryDto,
  UpdateTemplateVersionDto,
} from '../dto/information-survey.dto';
import type { InformationFormSchema } from '../information-survey.types';
import { InformationAccessService } from './information-access.service';

@Injectable()
export class InformationTemplatesService {
  constructor(
    @InjectRepository(InformationTemplate)
    private readonly templates: Repository<InformationTemplate>,
    @InjectRepository(InformationTemplateVersion)
    private readonly versions: Repository<InformationTemplateVersion>,
    @InjectRepository(InformationTemplateSection)
    private readonly sections: Repository<InformationTemplateSection>,
    @InjectRepository(InformationTemplateField)
    private readonly fields: Repository<InformationTemplateField>,
    @InjectRepository(InformationRequest)
    private readonly requests: Repository<InformationRequest>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectDataSource() private readonly db: DataSource,
    private readonly access: InformationAccessService,
  ) {}

  private async syncSectionsFields(
    tenantId: string,
    version: InformationTemplateVersion,
    schema: InformationFormSchema,
  ): Promise<void> {
    await this.db.transaction(async (manager) => {
      await manager.delete(InformationFieldGuideAttachment, {
        versionId: version.id,
      });
      await manager.delete(InformationTemplateField, { versionId: version.id });
      await manager.delete(InformationTemplateSection, {
        versionId: version.id,
      });
      for (const section of schema.sections) {
        const saved = await manager.save(
          manager.create(InformationTemplateSection, {
            tenantId,
            versionId: version.id,
            sectionKey: section.key,
            title: section.title,
            description: section.description ?? null,
            sortOrder: section.sortOrder ?? 0,
            repeatable: Boolean(section.repeatable),
            minRows: section.minRows ?? null,
            maxRows: section.maxRows ?? null,
            visibility: (section.visibility ?? null) as Record<
              string,
              unknown
            > | null,
          }),
        );
        for (const field of section.fields ?? []) {
          await manager.save(
            manager.create(InformationTemplateField, {
              tenantId,
              versionId: version.id,
              sectionId: saved.id,
              sectionKey: section.key,
              fieldKey: field.key,
              label: field.label,
              fieldType: field.type,
              required: Boolean(field.required),
              sortOrder: field.sortOrder ?? 0,
              options: field.options ?? null,
              guideText: field.guideText ?? null,
              semanticRole: field.semanticRole ?? null,
              masterDataRef: field.masterDataRef ?? null,
              config: field as unknown as Record<string, unknown>,
            }),
          );
          // Relational projection of per-question guide files (one row per
          // file) so they stay queryable/reusable outside the schema JSON.
          for (const [gi, g] of (field.guideAttachments ?? []).entries()) {
            if (!g.storageKey) continue;
            await manager.save(
              manager.create(InformationFieldGuideAttachment, {
                tenantId,
                versionId: version.id,
                fieldKey: field.key,
                storageKey: g.storageKey,
                originalName: g.originalName,
                mimeType: g.mimeType ?? null,
                sizeBytes: g.sizeBytes ?? null,
                sortOrder: gi,
              }),
            );
          }
        }
      }
    });
  }

  private prepareSchema(raw: Record<string, unknown>): InformationFormSchema {
    const schema = sortSchema(raw as unknown as InformationFormSchema);
    const problems = validateSchema(schema);
    if (problems.length) {
      throw new BadRequestException(
        `Invalid template schema: ${problems.join('; ')}`,
      );
    }
    return schema;
  }

  async create(dto: CreateTemplateDto, user: RequestUser) {
    const tenantId = this.access.tenantId(user);
    const code = dto.code.trim().toUpperCase();
    const dup = await this.templates.findOne({ where: { tenantId, code } });
    if (dup)
      throw new ConflictException('Template code already exists in tenant');
    let ownerId = user.sub;
    if (dto.ownerId) {
      const owner = await this.users.findOne({
        where: { id: dto.ownerId, tenantId },
      });
      if (!owner)
        throw new BadRequestException(
          'Template owner does not belong to this tenant',
        );
      ownerId = dto.ownerId;
    }
    const schema = this.prepareSchema(dto.schema);
    const template = await this.templates.save(
      this.templates.create({
        tenantId,
        code,
        name: dto.name.trim(),
        description: dto.description?.trim() ?? null,
        templateType: dto.templateType,
        category: dto.category?.trim() ?? null,
        targetType: (dto.targetType ??
          'multiple') as InformationTemplate['targetType'],
        ownerId,
        status: 'draft',
        createdBy: user.sub,
        updatedBy: user.sub,
      }),
    );
    const version = await this.versions.save(
      this.versions.create({
        tenantId,
        templateId: template.id,
        versionNumber: 1,
        status: 'draft',
        schema: schema as unknown as Record<string, unknown>,
        fieldCount: flattenFields(schema).length,
        createdBy: user.sub,
        updatedBy: user.sub,
      }),
    );
    template.currentVersionId = version.id;
    await this.templates.save(template);
    await this.syncSectionsFields(tenantId, version, schema);
    await this.access.logActivity({
      tenantId,
      entityType: 'information_template',
      entityId: template.id,
      action: 'created',
      actorId: user.sub,
      metadata: { code },
    });
    return { ...template, currentVersion: version };
  }

  async list(
    user: RequestUser,
    query: ListTemplatesQueryDto,
  ): Promise<PaginatedResult<unknown>> {
    const tenantId = this.access.tenantId(user);
    const { skip, take, page, limit } = paginationSkipTake(query);
    const qb = this.templates
      .createQueryBuilder('t')
      .where('t.tenant_id = :tenantId', { tenantId })
      .orderBy('t.updatedAt', 'DESC');
    if (query.status)
      qb.andWhere('t.status = :status', { status: query.status });
    if (query.templateType)
      qb.andWhere('t.template_type = :type', {
        type: query.templateType,
      });
    if (query.ownerId)
      qb.andWhere('t.owner_id = :ownerId', { ownerId: query.ownerId });
    const search = query.search?.trim();
    if (search) {
      qb.andWhere('(t.code ILIKE :s OR t.name ILIKE :s)', { s: `%${search}%` });
    }
    const [rows, total] = await qb.skip(skip).take(take).getManyAndCount();
    const enriched = await this.enrich(rows);
    return toPaginatedResult(enriched, total, page, limit);
  }

  private async enrich(rows: InformationTemplate[]) {
    if (!rows.length) return [];
    const ids = rows.map((r) => r.id);
    const versionIds = rows
      .map((r) => r.currentVersionId)
      .filter(Boolean) as string[];
    const [counts, versions] = await Promise.all([
      this.requests
        .createQueryBuilder('r')
        .select('r.template_id', 'templateId')
        .addSelect('COUNT(*)', 'count')
        .where('r.template_id IN (:...ids)', { ids })
        .groupBy('r.template_id')
        .getRawMany<{ templateId: string; count: string }>(),
      this.versions.find({ where: versionIds.map((id) => ({ id })) }),
    ]);
    const countBy = new Map(counts.map((c) => [c.templateId, Number(c.count)]));
    const verBy = new Map(versions.map((v) => [v.id, v]));
    return rows.map((t) => {
      const v = t.currentVersionId ? verBy.get(t.currentVersionId) : undefined;
      return {
        ...t,
        versionNumber: v?.versionNumber ?? null,
        fieldCount: v?.fieldCount ?? 0,
        requestCount: countBy.get(t.id) ?? 0,
        currentVersionStatus: v?.status ?? null,
      };
    });
  }

  async requireTemplate(
    id: string,
    user: RequestUser,
  ): Promise<InformationTemplate> {
    const template = await this.templates.findOne({ where: { id } });
    if (!template)
      throw new NotFoundException('Information template not found');
    assertTenantAccess(template.tenantId, user);
    return template;
  }

  async requireVersion(
    templateId: string,
    versionId: string,
    user: RequestUser,
  ): Promise<InformationTemplateVersion> {
    await this.requireTemplate(templateId, user);
    const version = await this.versions.findOne({
      where: { id: versionId, templateId },
    });
    if (!version) throw new NotFoundException('Template version not found');
    assertTenantAccess(version.tenantId, user);
    return version;
  }

  async getOne(id: string, user: RequestUser) {
    const template = await this.requireTemplate(id, user);
    const versions = await this.versions.find({
      where: { templateId: id },
      order: { versionNumber: 'DESC' },
    });
    const [enriched] = await this.enrich([template]);
    return { ...enriched, versions };
  }

  async getVersion(templateId: string, versionId: string, user: RequestUser) {
    return this.requireVersion(templateId, versionId, user);
  }

  async updateVersion(
    templateId: string,
    versionId: string,
    dto: UpdateTemplateVersionDto,
    user: RequestUser,
  ) {
    const template = await this.requireTemplate(templateId, user);
    const version = await this.requireVersion(templateId, versionId, user);
    this.access.assertTemplateManageable({
      tenantId: template.tenantId,
      ownerId: template.ownerId,
      user,
    });
    if (version.status !== 'draft') {
      throw new ConflictException(
        'Published versions are immutable — create a new version to edit',
      );
    }
    const schema = this.prepareSchema(dto.schema);
    version.schema = schema;
    version.fieldCount = flattenFields(schema).length;
    version.updatedBy = user.sub;
    const saved = await this.versions.save(version);
    await this.syncSectionsFields(template.tenantId, version, schema);
    template.currentVersionId = version.id;
    template.updatedBy = user.sub;
    await this.templates.save(template);
    await this.access.logActivity({
      tenantId: template.tenantId,
      entityType: 'information_template',
      entityId: template.id,
      action: 'version_updated',
      actorId: user.sub,
      metadata: { versionId, versionNumber: version.versionNumber },
    });
    return saved;
  }

  async publish(templateId: string, versionId: string, user: RequestUser) {
    const template = await this.requireTemplate(templateId, user);
    const version = await this.requireVersion(templateId, versionId, user);
    this.access.assertTemplateManageable({
      tenantId: template.tenantId,
      ownerId: template.ownerId,
      user,
    });
    if (version.status === 'published') return version;
    if (version.status !== 'draft')
      throw new ConflictException('Only draft versions can be published');
    this.prepareSchema(version.schema);
    version.status = 'published';
    version.publishedBy = user.sub;
    version.publishedAt = new Date();
    version.updatedBy = user.sub;
    const saved = await this.versions.save(version);
    template.status = 'published';
    template.currentVersionId = version.id;
    template.publishedBy = user.sub;
    template.publishedAt = version.publishedAt;
    template.updatedBy = user.sub;
    await this.templates.save(template);
    await this.access.logActivity({
      tenantId: template.tenantId,
      entityType: 'information_template',
      entityId: template.id,
      action: 'published',
      actorId: user.sub,
      metadata: { versionId, versionNumber: version.versionNumber },
    });
    return saved;
  }

  async archive(templateId: string, user: RequestUser) {
    const template = await this.requireTemplate(templateId, user);
    this.access.assertTemplateManageable({
      tenantId: template.tenantId,
      ownerId: template.ownerId,
      user,
    });
    template.status = 'archived';
    template.updatedBy = user.sub;
    const saved = await this.templates.save(template);
    await this.access.logActivity({
      tenantId: template.tenantId,
      entityType: 'information_template',
      entityId: template.id,
      action: 'archived',
      actorId: user.sub,
    });
    return saved;
  }

  async createNewVersion(
    templateId: string,
    dto: CreateNewVersionDto,
    user: RequestUser,
  ) {
    const template = await this.requireTemplate(templateId, user);
    this.access.assertTemplateManageable({
      tenantId: template.tenantId,
      ownerId: template.ownerId,
      user,
    });
    const versions = await this.versions.find({
      where: { templateId },
      order: { versionNumber: 'DESC' },
    });
    const existingDraft = versions.find((v) => v.status === 'draft');
    if (!dto.fromVersionId && existingDraft) {
      template.currentVersionId = existingDraft.id;
      await this.templates.save(template);
      return existingDraft;
    }
    const source = dto.fromVersionId
      ? await this.requireVersion(templateId, dto.fromVersionId, user)
      : (versions.find((v) => v.id === template.currentVersionId) ??
        versions[0]);
    if (!source)
      throw new BadRequestException('Template has no version to clone');
    const nextNumber = Math.max(0, ...versions.map((v) => v.versionNumber)) + 1;
    const version = await this.versions.save(
      this.versions.create({
        tenantId: template.tenantId,
        templateId,
        versionNumber: nextNumber,
        status: 'draft',
        schema: structuredClone(source.schema),
        fieldCount: source.fieldCount,
        createdBy: user.sub,
        updatedBy: user.sub,
      }),
    );
    template.currentVersionId = version.id;
    template.updatedBy = user.sub;
    await this.templates.save(template);
    await this.syncSectionsFields(
      template.tenantId,
      version,
      source.schema as unknown as InformationFormSchema,
    );
    await this.access.logActivity({
      tenantId: template.tenantId,
      entityType: 'information_template',
      entityId: template.id,
      action: 'new_version_created',
      actorId: user.sub,
      metadata: {
        versionId: version.id,
        versionNumber: nextNumber,
        fromVersionId: source.id,
      },
    });
    return version;
  }

  async clone(templateId: string, dto: CloneTemplateDto, user: RequestUser) {
    const source = await this.requireTemplate(templateId, user);
    const versions = await this.versions.find({
      where: { templateId },
      order: { versionNumber: 'DESC' },
    });
    const sourceVersion = dto.fromVersionId
      ? await this.requireVersion(templateId, dto.fromVersionId, user)
      : (versions.find((v) => v.status === 'published') ??
        versions.find((v) => v.id === source.currentVersionId) ??
        versions[0]);
    if (!sourceVersion)
      throw new BadRequestException('Template has no version to clone');
    const manageable =
      source.ownerId === user.sub || this.access.isPlatform(user);
    if (!manageable && sourceVersion.status !== 'published') {
      throw new ConflictException(
        'Only the owner can clone a draft template; published templates can be cloned by any buyer user in the tenant',
      );
    }
    const code = (dto.code?.trim() || `${source.code}-COPY`).toUpperCase();
    const dup = await this.templates.findOne({
      where: { tenantId: source.tenantId, code },
    });
    if (dup)
      throw new ConflictException('Template code already exists in tenant');
    const schema = sortSchema(
      structuredClone(sourceVersion.schema) as unknown as InformationFormSchema,
    );
    const template = await this.templates.save(
      this.templates.create({
        tenantId: source.tenantId,
        code,
        name: dto.name?.trim() || `${source.name} (copy)`,
        description: source.description,
        templateType: source.templateType,
        category: source.category,
        targetType: source.targetType,
        ownerId: user.sub,
        status: 'draft',
        createdBy: user.sub,
        updatedBy: user.sub,
      }),
    );
    const version = await this.versions.save(
      this.versions.create({
        tenantId: source.tenantId,
        templateId: template.id,
        versionNumber: 1,
        status: 'draft',
        schema: schema as unknown as Record<string, unknown>,
        fieldCount: flattenFields(schema).length,
        createdBy: user.sub,
        updatedBy: user.sub,
      }),
    );
    template.currentVersionId = version.id;
    await this.templates.save(template);
    await this.syncSectionsFields(source.tenantId, version, schema);
    await this.access.logActivity({
      tenantId: source.tenantId,
      entityType: 'information_template',
      entityId: template.id,
      action: 'cloned',
      actorId: user.sub,
      metadata: { sourceTemplateId: templateId },
    });
    return { ...template, currentVersion: version };
  }

  async versionHistory(templateId: string, user: RequestUser) {
    await this.requireTemplate(templateId, user);
    const versions = await this.versions.find({
      where: { templateId },
      order: { versionNumber: 'DESC' },
    });
    const counts = await this.requests
      .createQueryBuilder('r')
      .select('r.template_version_id', 'versionId')
      .addSelect('COUNT(*)', 'count')
      .where('r.template_id = :templateId', { templateId })
      .groupBy('r.template_version_id')
      .getRawMany<{ versionId: string; count: string }>();
    const by = new Map(counts.map((c) => [c.versionId, Number(c.count)]));
    return versions.map((v) => ({ ...v, requestCount: by.get(v.id) ?? 0 }));
  }

  /** Used by requests service to validate a publishable template version. */
  async findVersionForRequest(versionId: string, user: RequestUser) {
    const version = await this.versions.findOne({ where: { id: versionId } });
    if (!version) throw new NotFoundException('Template version not found');
    assertTenantAccess(version.tenantId, user);
    const template = await this.requireTemplate(version.templateId, user);
    return { template, version };
  }
}
