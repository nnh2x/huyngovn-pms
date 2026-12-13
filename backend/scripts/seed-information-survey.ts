/**
 * Idempotent seed for Information & Survey demo data.
 *
 * Usage (from backend/):
 *   npm run seed:information-survey -- --tenantId=<uuid>
 * Optional: --ownerEmail=<email> to choose the owning/demo user
 *           (defaults to the first active buyer user in the tenant).
 *
 * Safe to re-run: templates/requests are matched by code and responses by
 * assignment, so no duplicates are created. Refuses to run against a
 * production NODE_ENV unless --allow-production is passed explicitly.
 */
import 'dotenv/config';
import 'reflect-metadata';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Test } from '@nestjs/testing';
import { AppDataSource } from '../src/database/data-source';
import { AppModule } from '../src/app.module';
import { InformationRequest } from '../src/database/entities/information-request.entity';
import { InformationResponseAttachment } from '../src/database/entities/information-response-attachment.entity';
import { InformationTemplate } from '../src/database/entities/information-template.entity';
import { ItemMaster } from '../src/database/entities/item-master.entity';
import { SupplierProfile } from '../src/database/entities/supplier-profile.entity';
import { User } from '../src/database/entities/user.entity';
import type { RequestUser } from '../src/modules/auth/jwt.strategy';
import type { InformationFormSchema } from '../src/modules/information-survey/information-survey.types';
import { InformationRequestsService } from '../src/modules/information-survey/services/information-requests.service';
import { InformationResponsesService } from '../src/modules/information-survey/services/information-responses.service';
import { InformationTemplatesService } from '../src/modules/information-survey/services/information-templates.service';

const INFO_SCHEMA: InformationFormSchema = {
  sections: [
    {
      key: 'profile',
      title: 'Requested information',
      fields: [
        {
          key: 'summary',
          label: 'Summary of required information',
          type: 'long_text',
          required: true,
          sortOrder: 0,
        },
        {
          key: 'has_iso',
          label: 'ISO certification held',
          type: 'yes_no',
          required: true,
          sortOrder: 1,
        },
        {
          key: 'iso_certificate',
          label: 'ISO certificate (PDF)',
          type: 'file_upload',
          sortOrder: 2,
          validation: {
            allowedExtensions: ['pdf'],
            maxFiles: 3,
            maxFileSizeMb: 10,
          },
          visibility: {
            logic: 'AND',
            conditions: [
              { fieldKey: 'has_iso', operator: 'equals', value: true },
            ],
          },
        },
        {
          key: 'years_operating',
          label: 'Years in operation',
          type: 'number',
          validation: { min: 0 },
          sortOrder: 3,
        },
        {
          key: 'supporting_document',
          label: 'Supporting document',
          type: 'file_upload',
          sortOrder: 4,
          validation: {
            allowedExtensions: ['pdf', 'xlsx', 'docx', 'png', 'jpg'],
            maxFiles: 5,
          },
        },
      ],
    },
  ],
};

const DEMAND_SCHEMA: InformationFormSchema = {
  semanticMapping: {
    demand_item: 'itemId',
    demand_item_name: 'itemName',
    demand_quantity: 'quantity',
    demand_uom: 'uom',
    demand_date: 'expectedDate',
    demand_price: 'estimatedUnitPrice',
    demand_currency: 'currency',
    demand_priority: 'priority',
    demand_department: 'departmentId',
    demand_cost_center: 'costCenterId',
  },
  sections: [
    {
      key: 'demand',
      title: 'Planned demand',
      fields: [
        {
          key: 'demand_item',
          label: 'Item (master data)',
          type: 'item_selector',
          masterDataRef: 'item',
          semanticRole: 'itemId',
          sortOrder: 0,
        },
        {
          key: 'demand_item_name',
          label: 'Item description if not in master data',
          type: 'short_text',
          semanticRole: 'itemName',
          sortOrder: 1,
          visibility: {
            logic: 'AND',
            conditions: [{ fieldKey: 'demand_item', operator: 'is_empty' }],
          },
        },
        {
          key: 'demand_quantity',
          label: 'Estimated quantity',
          type: 'number',
          required: true,
          validation: { min: 0 },
          semanticRole: 'quantity',
          sortOrder: 2,
        },
        {
          key: 'demand_uom',
          label: 'Unit of measure',
          type: 'short_text',
          semanticRole: 'uom',
          sortOrder: 3,
        },
        {
          key: 'demand_date',
          label: 'Expected purchase date',
          type: 'date',
          required: true,
          semanticRole: 'expectedDate',
          sortOrder: 4,
        },
        {
          key: 'demand_price',
          label: 'Estimated unit price',
          type: 'currency',
          semanticRole: 'estimatedUnitPrice',
          sortOrder: 5,
        },
        {
          key: 'demand_currency',
          label: 'Currency',
          type: 'short_text',
          semanticRole: 'currency',
          sortOrder: 6,
        },
        {
          key: 'demand_priority',
          label: 'Priority',
          type: 'single_choice',
          semanticRole: 'priority',
          sortOrder: 7,
          options: [
            { value: 'low', label: 'Low' },
            { value: 'normal', label: 'Normal' },
            { value: 'high', label: 'High' },
            { value: 'urgent', label: 'Urgent' },
          ],
        },
        {
          key: 'demand_department',
          label: 'Requesting department',
          type: 'department_selector',
          masterDataRef: 'department',
          semanticRole: 'departmentId',
          sortOrder: 8,
        },
        {
          key: 'demand_cost_center',
          label: 'Cost center',
          type: 'cost_center_selector',
          masterDataRef: 'cost_center',
          semanticRole: 'costCenterId',
          sortOrder: 9,
        },
        {
          key: 'demand_notes',
          label: 'Justification / notes',
          type: 'long_text',
          sortOrder: 10,
        },
      ],
    },
  ],
};

const ASSESS_SCHEMA: InformationFormSchema = {
  sections: [
    {
      key: 'capability',
      title: 'Production capability',
      fields: [
        {
          key: 'monthly_capacity',
          label: 'Monthly production capacity',
          type: 'number',
          required: true,
          validation: { min: 0 },
          scoring: { mode: 'manual', maxPoints: 10 },
          sortOrder: 0,
        },
        {
          key: 'lead_time_days',
          label: 'Standard lead time (days)',
          type: 'number',
          validation: { min: 0 },
          sortOrder: 1,
        },
        {
          key: 'factories',
          label: 'Factory locations',
          type: 'dynamic_table',
          sortOrder: 2,
          columns: [
            {
              key: 'location',
              label: 'Location',
              type: 'short_text',
              required: true,
            },
            { key: 'capacity', label: 'Monthly capacity', type: 'number' },
          ],
        },
      ],
    },
    {
      key: 'certification',
      title: 'Certifications & quality',
      fields: [
        {
          key: 'has_iso',
          label: 'ISO certification held',
          type: 'yes_no',
          required: true,
          sortOrder: 0,
        },
        {
          key: 'iso_certificate',
          label: 'ISO certificate scan',
          type: 'file_upload',
          sortOrder: 1,
          validation: { allowedExtensions: ['pdf'], maxFiles: 3 },
          visibility: {
            logic: 'AND',
            conditions: [
              { fieldKey: 'has_iso', operator: 'equals', value: true },
            ],
          },
        },
        {
          key: 'quality_score',
          label: 'Quality capability (self-rated)',
          type: 'rating',
          validation: { min: 1, max: 5 },
          scoring: { mode: 'manual', maxPoints: 20 },
          sortOrder: 2,
        },
      ],
    },
  ],
};

const GENERAL_SCHEMA: InformationFormSchema = {
  sections: [
    {
      key: 'feedback',
      title: 'Your feedback',
      fields: [
        {
          key: 'detail',
          label: 'Detail',
          type: 'long_text',
          required: true,
          sortOrder: 0,
        },
        {
          key: 'satisfaction',
          label: 'Satisfaction',
          type: 'rating',
          validation: { min: 1, max: 5 },
          sortOrder: 1,
        },
        {
          key: 'attachment',
          label: 'Attachment (optional)',
          type: 'file_upload',
          validation: { maxFiles: 3 },
          sortOrder: 2,
        },
      ],
    },
  ],
};

const RFQ_ITEM_REQUIREMENT_SCHEMA: InformationFormSchema = {
  sections: [
    {
      key: 'capability',
      title: 'Production capability & certification',
      fields: [
        {
          key: 'monthly_capacity',
          label: 'Monthly production capacity',
          type: 'number',
          required: true,
          validation: { min: 0 },
          semanticRole: 'quantity',
          sortOrder: 0,
        },
        {
          key: 'has_iso',
          label: 'ISO certification held',
          type: 'yes_no',
          required: true,
          sortOrder: 1,
        },
        {
          key: 'iso_certificate',
          label: 'ISO certificate (PDF, required when ISO is held)',
          type: 'file_upload',
          validation: {
            allowedExtensions: ['pdf'],
            maxFiles: 2,
            maxFileSizeMb: 10,
          },
          requiredWhen: {
            logic: 'AND',
            conditions: [
              { fieldKey: 'has_iso', operator: 'equals', value: true },
            ],
          },
          guideText: 'Tải bản scan chứng nhận ISO còn hiệu lực (PDF).',
          sortOrder: 2,
        },
        {
          key: 'catalogue',
          label: 'Product catalogue (optional)',
          type: 'file_upload',
          validation: { allowedExtensions: ['pdf'], maxFiles: 3 },
          sortOrder: 3,
        },
        {
          key: 'remarks',
          label: 'Additional remarks (optional)',
          type: 'long_text',
          sortOrder: 4,
        },
      ],
    },
  ],
};

const TEMPLATES: Array<{
  code: string;
  name: string;
  templateType: never;
  schema: InformationFormSchema;
}> = [
  {
    code: 'INFO-REQ-PROFILE',
    name: 'Information request — supplier profile & evidence',
    templateType: 'information_request' as never,
    schema: INFO_SCHEMA,
  },
  {
    code: 'DEMAND-PURCHASE-PLAN',
    name: 'Demand survey — planned purchases',
    templateType: 'demand_survey' as never,
    schema: DEMAND_SCHEMA,
  },
  {
    code: 'SUPPLIER-ASSESS',
    name: 'Supplier capability assessment',
    templateType: 'supplier_assessment' as never,
    schema: ASSESS_SCHEMA,
  },
  {
    code: 'GENERAL-FEEDBACK',
    name: 'General feedback survey',
    templateType: 'general_survey' as never,
    schema: GENERAL_SCHEMA,
  },
  {
    // Configured per PR line (PR detail -> RFQ Requirements column) and
    // inherited as a snapshot onto RFQ lines; never used standalone.
    code: 'RFQ-ITEM-REQUIREMENT',
    name: 'RFQ item requirements — capability & ISO',
    templateType: 'rfq_pr_item_requirement' as never,
    schema: RFQ_ITEM_REQUIREMENT_SCHEMA,
  },
];

function arg(name: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit?.slice(name.length + 3);
}

async function main(): Promise<void> {
  const tenantId = arg('tenantId') ?? process.env.SEED_TENANT_ID;
  if (!tenantId) {
    throw new Error(
      'Usage: npm run seed:information-survey -- --tenantId=<uuid> [--ownerEmail=<email>]',
    );
  }
  if (
    process.env.NODE_ENV === 'production' &&
    !arg('allow-production') &&
    !process.argv.includes('--allow-production')
  ) {
    throw new Error(
      'Refusing to seed in production without --allow-production',
    );
  }
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  try {
    await AppDataSource.initialize();
    const db = AppDataSource;
    const templatesService = moduleRef.get(InformationTemplatesService);
    const requestsService = moduleRef.get(InformationRequestsService);
    const responsesService = moduleRef.get(InformationResponsesService);
    const users = db.getRepository(User);
    const suppliers = db.getRepository(SupplierProfile);
    const items = db.getRepository(ItemMaster);

    const ownerEmail = arg('ownerEmail');
    const ownerRow = ownerEmail
      ? await users.findOne({
          where: { email: ownerEmail.toLowerCase(), tenantId },
        })
      : ((await users.findOne({
          where: { tenantId, role: 'buyer' as never, accountStatus: 'active' },
        })) ??
        (await users.findOne({
          where: { tenantId, accountStatus: 'active' },
        })));
    if (!ownerRow)
      throw new Error(
        `No active user found in tenant ${tenantId} to own the seed data`,
      );
    const owner: RequestUser = {
      sub: ownerRow.id,
      email: ownerRow.email,
      role: ownerRow.role,
      tenantId,
      supplierPortalRole: ownerRow.supplierPortalRole ?? null,
    };
    console.log(`[seed] tenant=${tenantId} owner=${ownerRow.email}`);

    const publishedVersionByCode = new Map<string, string>();
    for (const t of TEMPLATES) {
      const existing = await db
        .getRepository(InformationTemplate)
        .findOne({ where: { tenantId, code: t.code } });
      if (existing?.currentVersionId) {
        const version = await templatesService.getVersion(
          existing.id,
          existing.currentVersionId,
          owner,
        );
        if (version.status === 'published') {
          publishedVersionByCode.set(t.code, version.id);
          console.log(
            `[seed] template ${t.code} exists (v${version.versionNumber} published)`,
          );
          continue;
        }
        await templatesService.updateVersion(
          existing.id,
          version.id,
          { schema: t.schema },
          owner,
        );
        await templatesService.publish(existing.id, version.id, owner);
        publishedVersionByCode.set(t.code, version.id);
        console.log(
          `[seed] template ${t.code} published existing draft v${version.versionNumber}`,
        );
        continue;
      }
      const created = await templatesService.create(
        {
          code: t.code,
          name: t.name,
          templateType: t.templateType,
          schema: t.schema,
        },
        owner,
      );
      const createdVersion = (
        created as unknown as { currentVersion: { id: string } }
      ).currentVersion;
      await templatesService.publish(created.id, createdVersion.id, owner);
      publishedVersionByCode.set(t.code, createdVersion.id);
      console.log(`[seed] template ${t.code} created + published`);
    }

    const supplier = await suppliers.findOne({
      where: [{ tenantId }, { buyerTenantId: tenantId }],
    });
    const item = await items.findOne({
      where: { tenantId, status: 'active' as never },
    });
    console.log(
      `[seed] supplier=${supplier?.legalName ?? '(none in tenant)'} item=${item?.itemCode ?? '(none in tenant)'}`,
    );

    const ensureRequest = async (input: {
      code: string;
      title: string;
      requestType: never;
      templateCode: string;
      audience: Array<Record<string, unknown>>;
      relatedItems?: Array<Record<string, unknown>>;
      responseScope?: never;
      semanticMapping?: Record<string, string>;
    }) => {
      const existing = await db
        .getRepository(InformationRequest)
        .findOne({ where: { tenantId, requestCode: input.code } });
      if (existing) {
        console.log(`[seed] request ${input.code} exists (${existing.status})`);
        return existing;
      }
      const created = await requestsService.create(
        {
          code: input.code,
          title: input.title,
          requestType: input.requestType,
          templateVersionId: publishedVersionByCode.get(
            input.templateCode,
          ) as string,
          audience: input.audience,
          relatedItems: input.relatedItems,
          responseScope: input.responseScope,
          semanticMapping: input.semanticMapping,
          priority: 'normal',
          dueDate: new Date(Date.now() + 14 * 86_400_000).toISOString(),
        },
        owner,
      );
      const published = await requestsService.publish(created.id, owner);
      console.log(`[seed] request ${input.code} created + published`);
      return published as unknown as InformationRequest;
    };

    const infoAudience: Array<Record<string, unknown>> = [
      { kind: 'user', id: ownerRow.id },
    ];
    if (supplier) infoAudience.push({ kind: 'supplier', id: supplier.id });
    const infoRequest = await ensureRequest({
      code: 'ISR-DEMO-001',
      title: 'Supplier profile & ISO evidence (demo)',
      requestType: 'information_request' as never,
      templateCode: 'INFO-REQ-PROFILE',
      audience: infoAudience,
      relatedItems: item ? [{ itemId: item.id }] : undefined,
    });

    const demandRequest = await ensureRequest({
      code: 'ISR-DEMO-002',
      title: 'Planned purchases next quarter (demo)',
      requestType: 'demand_survey' as never,
      templateCode: 'DEMAND-PURCHASE-PLAN',
      audience: [{ kind: 'user', id: ownerRow.id }],
      responseScope: 'per_user' as never,
    });

    if (supplier) {
      await ensureRequest({
        code: 'ISR-DEMO-003',
        title: 'Supplier capability assessment (demo)',
        requestType: 'supplier_assessment' as never,
        templateCode: 'SUPPLIER-ASSESS',
        audience: [{ kind: 'supplier', id: supplier.id }],
        responseScope: 'per_supplier' as never,
      });
    } else {
      console.log(
        '[seed] skipped supplier assessment request (no supplier in tenant)',
      );
    }

    const submitForUser = async (
      request: InformationRequest,
      answers: Record<string, unknown>,
    ) => {
      const targets = await db.query(
        'SELECT id, respondent_user_id FROM information_request_targets WHERE request_id = $1 AND respondent_user_id = $2',
        [request.id, ownerRow.id],
      );
      if (!targets.length) {
        console.log(
          `[seed] no owner assignment on ${request.requestCode}, skipping demo response`,
        );
        return null;
      }
      try {
        const res = await responsesService.submit(
          targets[0].id,
          { answers },
          owner,
        );
        console.log(
          `[seed] demo response submitted for ${request.requestCode} v${(res as { versionNumber: number }).versionNumber}`,
        );
        return res as { responseId: string; versionId: string };
      } catch (err) {
        console.log(
          `[seed] demo response for ${request.requestCode} already submitted or not editable: ${err instanceof Error ? err.message : err}`,
        );
        return null;
      }
    };

    const infoSubmit = await submitForUser(infoRequest, {
      summary:
        'Demo response: profile evidence is being collected by the supplier.',
      has_iso: true,
      years_operating: 8,
    });
    if (infoSubmit) {
      const attachmentsRepo = db.getRepository(InformationResponseAttachment);
      const existingAtt = await attachmentsRepo.findOne({
        where: {
          responseId: infoSubmit.responseId,
          originalName: 'seed-evidence-note.txt',
        },
      });
      if (!existingAtt) {
        const uploadRoot = process.env.UPLOAD_DIR ?? 'uploads';
        const relative = join(
          'information',
          tenantId,
          infoSubmit.responseId,
          'seed-evidence-note.txt',
        );
        const dir = join(
          uploadRoot,
          'information',
          tenantId,
          infoSubmit.responseId,
        );
        mkdirSync(dir, { recursive: true });
        const filePath = join(uploadRoot, relative);
        if (!existsSync(filePath))
          writeFileSync(
            filePath,
            'Seed evidence note (Information & Survey demo).\n',
          );
        await attachmentsRepo.save(
          attachmentsRepo.create({
            tenantId,
            responseId: infoSubmit.responseId,
            responseVersionId: infoSubmit.versionId,
            fieldKey: 'supporting_document',
            originalName: 'seed-evidence-note.txt',
            mimeType: 'text/plain',
            sizeBytes: 49,
            storageKey: relative,
            version: 1,
            uploadedBy: ownerRow.id,
          }),
        );
        console.log(
          '[seed] attachment metadata created for ISR-DEMO-001 response',
        );
      }
    }

    await submitForUser(demandRequest, {
      ...(item
        ? {
            demand_item: {
              id: item.id,
              label: `${item.itemCode} — ${item.name}`,
            },
          }
        : { demand_item_name: 'Demo laptop (not yet in master data)' }),
      demand_quantity: 25,
      demand_uom: item?.defaultUomCode ?? 'pcs',
      demand_date: new Date(Date.now() + 45 * 86_400_000)
        .toISOString()
        .slice(0, 10),
      demand_price: 15000000,
      demand_currency: 'VND',
      demand_priority: 'high',
      demand_notes: 'Seed demo demand line for consolidation analytics.',
    });

    console.log(
      '[seed] done. Open Buyer portal → Information & Survey to explore templates, requests and analytics.',
    );
  } finally {
    if (AppDataSource.isInitialized) await AppDataSource.destroy();
    await moduleRef.close();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? (err.stack ?? err.message) : err);
  process.exit(1);
});
