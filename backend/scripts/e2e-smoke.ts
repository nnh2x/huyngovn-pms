/**
 * Full-stack HTTP smoke (no Jest) — auth, tenant isolation, health, meta.
 * Run: npm run e2e:smoke -w backend
 */
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import '../test/setup-e2e-env';
import {
  INestApplication,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { Tenant } from '../src/database/entities/tenant.entity';
import { User } from '../src/database/entities/user.entity';
import { BudgetAccount } from '../src/database/entities/budget-account.entity';
import { OutboxMessage } from '../src/database/entities/outbox-message.entity';
import type { Repository } from 'typeorm';

async function bootstrap(): Promise<{
  app: INestApplication<App>;
  moduleRef: TestingModule;
}> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  return { app, moduleRef };
}

type SeedTenantOptions = {
  /** When false, skip PMS_SEED_TENANT_ID (ephemeral or supplier fixed tenant). */
  usePrimaryFixedTenant?: boolean;
  /** When true (and not primary), bind to PMS_SEED_SUPPLIER_TENANT_ID. */
  useSupplierFixedTenant?: boolean;
};

async function seedTenant(
  moduleRef: TestingModule,
  label = 'E2E Tenant',
  options?: SeedTenantOptions,
): Promise<string> {
  const repo = moduleRef.get<Repository<Tenant>>(getRepositoryToken(Tenant));
  const usePrimary = options?.usePrimaryFixedTenant !== false;
  const useSupplierFixed = Boolean(options?.useSupplierFixedTenant);
  const fixedId = (
    usePrimary
      ? process.env.PMS_SEED_TENANT_ID
      : useSupplierFixed
        ? process.env.PMS_SEED_SUPPLIER_TENANT_ID
        : undefined
  )?.trim();
  if (fixedId) {
    const existing = await repo.findOne({ where: { id: fixedId } });
    if (existing) {
      if (existing.status !== 'active') {
        throw new Error(`tenant ${fixedId} is not active`);
      }
      return existing.id;
    }
    const slugEnv = usePrimary
      ? process.env.PMS_SEED_TENANT_SLUG
      : useSupplierFixed
        ? process.env.PMS_SEED_SUPPLIER_TENANT_SLUG
        : undefined;
    const labelEnv = usePrimary
      ? process.env.PMS_SEED_TENANT_LABEL
      : useSupplierFixed
        ? process.env.PMS_SEED_SUPPLIER_TENANT_LABEL
        : undefined;
    const slug =
      slugEnv?.trim() ?? `e2e-fixed-${fixedId.slice(0, 8)}`;
    const tenant = await repo.save(
      repo.create({
        id: fixedId,
        slug,
        name: labelEnv?.trim() ?? label,
        status: 'active',
      }),
    );
    return tenant.id;
  }
  const tenant = await repo.save(
    repo.create({
      slug: `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: label,
      status: 'active',
    }),
  );
  return tenant.id;
}

async function ensureUnitOfMeasure(
  server: ReturnType<INestApplication<App>['getHttpServer']>,
  token: string,
  payload: { code: string; name: string; decimalPrecision?: number },
) {
  const created = await request(server)
    .post('/api/v1/units-of-measure')
    .set('Authorization', `Bearer ${token}`)
    .send(payload);
  if (created.status === 201) {
    return created;
  }
  if (created.status === 409) {
    const list = await request(server)
      .get('/api/v1/units-of-measure')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const match = (
      list.body as Array<{ id: string; code: string; name: string }>
    ).find((u) => u.code === payload.code);
    if (!match) {
      throw new Error(`UOM ${payload.code} missing after conflict`);
    }
    return { ...created, status: 200, body: match };
  }
  throw new Error(`UOM create ${payload.code} failed with HTTP ${created.status}`);
}

const PMS_E2E_PLATFORM_ADMIN_EMAIL = 'platform-admin-e2e@pms.seed';

async function ensurePlatformAdminToken(
  moduleRef: TestingModule,
  server: ReturnType<INestApplication<App>['getHttpServer']>,
  password: string,
): Promise<string> {
  const users = moduleRef.get<Repository<User>>(getRepositoryToken(User));
  const config = moduleRef.get(ConfigService);
  let user = await users.findOne({
    where: { email: PMS_E2E_PLATFORM_ADMIN_EMAIL },
  });
  if (!user) {
    const rounds = config.get('auth.bcryptRounds', { infer: true }) ?? 12;
    const passwordHash = await bcrypt.hash(password, rounds);
    user = await users.save(
      users.create({
        email: PMS_E2E_PLATFORM_ADMIN_EMAIL,
        passwordHash,
        role: 'platform_admin',
        accountStatus: 'active',
        tenantId: null,
        supplierPortalRole: null,
      }),
    );
  }
  const login = await request(server)
    .post('/api/v1/auth/login')
    .send({ email: PMS_E2E_PLATFORM_ADMIN_EMAIL, password })
    .expect(201);
  const token = login.body.accessToken as string;
  if (!token) throw new Error('missing platform admin accessToken');
  return token;
}

async function ensureSupplierRegister(
  server: ReturnType<INestApplication<App>['getHttpServer']>,
  token: string,
  payload: {
    legalName: string;
    taxId: string;
    legalAddress: string;
    contacts?: Array<{
      name: string;
      email: string;
      isPrimary?: boolean;
    }>;
  },
  fixedTenantSeed: boolean,
) {
  const created = await request(server)
    .post('/api/v1/suppliers/register')
    .set('Authorization', `Bearer ${token}`)
    .send(payload);
  if (created.status === 201) {
    return created;
  }
  if (fixedTenantSeed && created.status === 409) {
    return request(server)
      .get('/api/v1/suppliers/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
  }
  throw new Error(
    `supplier register failed with HTTP ${created.status}: ${JSON.stringify(created.body)}`,
  );
}

async function main(): Promise<void> {
  const { app, moduleRef } = await bootstrap();
  const server = app.getHttpServer();

  try {
    await request(server).get('/api/v1').expect(200);
    await request(server).get('/api/v1/health').expect(200);

    const tenantId = await seedTenant(moduleRef);
    const fixedTenantSeed = Boolean(process.env.PMS_SEED_TENANT_ID?.trim());
    const password = 'SecurePass123!';
    const email = `buyer-e2e-${Date.now()}@test.local`;

    const register = await request(server)
      .post('/api/v1/auth/register')
      .send({ email, password, role: 'buyer', tenantId })
      .expect(201);

    const token = register.body.accessToken as string;
    if (!token) throw new Error('missing accessToken');

    await request(server)
      .get('/api/v1/auth/admin/ping')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);

    await request(server)
      .get('/api/v1/auth/buyer/ping')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    await request(server)
      .get('/api/v1/tenants/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect((res) => {
        if (res.body.id !== tenantId) {
          throw new Error('tenants/me wrong tenant');
        }
      });

    const otherId = '00000000-0000-4000-8000-000000000001';
    await request(server)
      .get(`/api/v1/tenants/${otherId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(403);

    const seq1 = await request(server)
      .post('/api/v1/common/sequences/PR/next')
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(201);
    const seq2 = await request(server)
      .post('/api/v1/common/sequences/PR/next')
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(201);
    if (fixedTenantSeed) {
      if (Number(seq2.body.value) !== Number(seq1.body.value) + 1) {
        throw new Error('sequence increment failed');
      }
    } else if (seq1.body.value !== 1 || seq2.body.value !== 2) {
      throw new Error('sequence increment failed');
    }

    const existingProfile = await request(server)
      .get('/api/v1/company-profile/me')
      .set('Authorization', `Bearer ${token}`);
    const profile =
      existingProfile.status === 200
        ? existingProfile
        : await request(server)
            .post('/api/v1/company-profile')
            .set('Authorization', `Bearer ${token}`)
            .send({
              legalName: 'E2E Co Ltd',
              taxId: `TAX-${Date.now()}`,
              legalAddressLine1: '123 Test St',
              legalCity: 'Hanoi',
            })
            .expect(201);

    await request(server)
      .get('/api/v1/company-profile/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect((res) => {
        if (res.body.id !== profile.body.id) {
          throw new Error('company-profile/me mismatch');
        }
      });

    const auditFiltered = await request(server)
      .get(
        `/api/v1/common/audit-events?resourceType=company_profile&resourceId=${profile.body.id}`,
      )
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      !Array.isArray(auditFiltered.body.data) ||
      auditFiltered.body.data.length < 1
    ) {
      throw new Error('audit filter returned no events');
    }

    const auditHistory = await request(server)
      .get(`/api/v1/common/document-history/company_profile/${profile.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (!Array.isArray(auditHistory.body) || auditHistory.body.length < 1) {
      throw new Error('document history empty');
    }

    const outboxRepo = moduleRef.get<Repository<OutboxMessage>>(
      getRepositoryToken(OutboxMessage),
    );
    await outboxRepo.save(
      outboxRepo.create({
        idempotencyKey: `smoke-notify-${Date.now()}`,
        eventType: 'purchase_order.cancelled',
        payload: { buyerTenantId: tenantId },
        status: 'pending',
        attempts: 0,
      }),
    );
    const notifyProcess = await request(server)
      .post('/api/v1/notifications/process-outbox')
      .set('Authorization', `Bearer ${token}`)
      .expect(201);
    if ((notifyProcess.body.sent as number) < 1) {
      throw new Error('notification outbox process sent=0');
    }
    const notificationInbox = await request(server)
      .get('/api/v1/notifications/inbox')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      !Array.isArray(notificationInbox.body.data) ||
      notificationInbox.body.data.length < 1
    ) {
      throw new Error('notification inbox empty');
    }

    const catRoot = await request(server)
      .post('/api/v1/item-categories')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: `CAT-${Date.now()}`, name: 'Root category' })
      .expect(201);

    await request(server)
      .post('/api/v1/item-categories')
      .set('Authorization', `Bearer ${token}`)
      .send({
        code: `CHILD-${Date.now()}`,
        name: 'Child category',
        parentId: catRoot.body.id,
      })
      .expect(201);

    await request(server)
      .post('/api/v1/item-categories')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: catRoot.body.code, name: 'Duplicate' })
      .expect(409);

    const uomEa = fixedTenantSeed
      ? await ensureUnitOfMeasure(server, token, {
          code: 'EA',
          name: 'Each',
          decimalPrecision: 0,
        })
      : await request(server)
          .post('/api/v1/units-of-measure')
          .set('Authorization', `Bearer ${token}`)
          .send({ code: 'EA', name: 'Each', decimalPrecision: 0 })
          .expect(201);

    const uomBox = fixedTenantSeed
      ? await ensureUnitOfMeasure(server, token, { code: 'BOX', name: 'Box' })
      : await request(server)
          .post('/api/v1/units-of-measure')
          .set('Authorization', `Bearer ${token}`)
          .send({ code: 'BOX', name: 'Box' })
          .expect(201);

    const conversionRes = await request(server)
      .post('/api/v1/units-of-measure/conversions')
      .set('Authorization', `Bearer ${token}`)
      .send({ fromUomId: uomBox.body.id, toUomId: uomEa.body.id, factor: 12 });
    let conversionFactor: number;
    if (fixedTenantSeed && conversionRes.status === 409) {
      const list = await request(server)
        .get('/api/v1/units-of-measure/conversions')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
      const match = (
        list.body as Array<{
          fromUomId: string;
          toUomId: string;
          factor: number;
        }>
      ).find(
        (c) =>
          c.fromUomId === uomBox.body.id && c.toUomId === uomEa.body.id,
      );
      if (!match) {
        throw new Error('UOM conversion missing after conflict');
      }
      conversionFactor = match.factor;
    } else if (conversionRes.status !== 201) {
      throw new Error(`UOM conversion failed with HTTP ${conversionRes.status}`);
    } else {
      conversionFactor = conversionRes.body.factor as number;
    }
    if (Number(conversionFactor) !== 12) {
      throw new Error('uom conversion factor mismatch');
    }

    await request(server)
      .post('/api/v1/units-of-measure')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'EA', name: 'Duplicate EA' })
      .expect(409);

    const item = await request(server)
      .post('/api/v1/items')
      .set('Authorization', `Bearer ${token}`)
      .send({
        itemCode: `ITEM-${Date.now()}`,
        name: 'E2E Catalog Item',
        categoryId: catRoot.body.id,
        defaultUomCode: 'EA',
        defaultTaxRate: 8,
      })
      .expect(201);

    const snap = await request(server)
      .get(`/api/v1/items/${item.body.id}/snapshot`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      snap.body.itemCode !== item.body.itemCode ||
      snap.body.name !== item.body.name
    ) {
      throw new Error('item snapshot mismatch');
    }

    const whCode = `WH-${Date.now()}`;
    const warehouse = await request(server)
      .post('/api/v1/delivery-locations')
      .set('Authorization', `Bearer ${token}`)
      .send({
        code: whCode,
        name: 'E2E Warehouse',
        addressLine1: '789 Receipt Ln',
        city: 'Hanoi',
        receivingContactName: 'Dock Lead',
        receivingContactEmail: 'dock@test.local',
      })
      .expect(201);

    const activeList = await request(server)
      .get('/api/v1/delivery-locations/active')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      !activeList.body.some(
        (loc: { id: string }) => loc.id === warehouse.body.id,
      )
    ) {
      throw new Error('active delivery locations missing warehouse');
    }

    await request(server)
      .patch(`/api/v1/delivery-locations/${warehouse.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'inactive' })
      .expect(200);

    const activeAfter = await request(server)
      .get('/api/v1/delivery-locations/active')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      activeAfter.body.some(
        (loc: { id: string }) => loc.id === warehouse.body.id,
      )
    ) {
      throw new Error('inactive location still in active list');
    }

    await request(server)
      .post('/api/v1/delivery-locations')
      .set('Authorization', `Bearer ${token}`)
      .send({
        code: whCode,
        name: 'Duplicate WH',
        addressLine1: '1 St',
        city: 'Hanoi',
      })
      .expect(409);

    const procCfgGet = await request(server)
      .get('/api/v1/procurement-config')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const procCfgPatch = await request(server)
      .patch('/api/v1/procurement-config')
      .set('Authorization', `Bearer ${token}`)
      .send({
        defaultCurrency: 'USD',
        defaultPaymentTermsDays: 45,
        defaultIncoterm: 'fob',
        defaultTaxRatePercent: 8,
      })
      .expect(200);

    if (procCfgGet.body.id !== procCfgPatch.body.id) {
      throw new Error('procurement config id changed on patch');
    }
    const fy = await request(server)
      .post('/api/v1/fiscal/years')
      .set('Authorization', `Bearer ${token}`)
      .send({
        code: `FY-E2E-${Date.now()}`,
        startsOn: '2025-01-01',
        endsOn: '2025-12-31',
      })
      .expect(201);
    // Fiscal years generate quarterly periods (Q1..Q4).
    if (!Array.isArray(fy.body.periods) || fy.body.periods.length !== 4) {
      throw new Error('expected 4 quarterly fiscal periods');
    }
    const q1 = fy.body.periods[0];
    await request(server)
      .post(`/api/v1/fiscal/periods/${q1.id}/close`)
      .set('Authorization', `Bearer ${token}`)
      .expect(201);
    await request(server)
      .get('/api/v1/fiscal/validate-date')
      .query({ date: '2025-01-15' })
      .set('Authorization', `Bearer ${token}`)
      .expect(400);
    await request(server)
      .get('/api/v1/fiscal/validate-date')
      .query({ date: '2025-04-15' })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const ccRoot = await request(server)
      .post('/api/v1/cost-centers')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: `CC-${Date.now()}`, name: 'Ops' })
      .expect(201);

    await request(server)
      .post('/api/v1/cost-centers')
      .set('Authorization', `Bearer ${token}`)
      .send({
        code: `CC-CHILD-${Date.now()}`,
        name: 'Ops child',
        parentId: ccRoot.body.id,
      })
      .expect(201);

    const dept = await request(server)
      .post('/api/v1/organization/units')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'department',
        code: `DEPT-${Date.now()}`,
        name: 'Finance',
      })
      .expect(201);

    const ccWithOrg = await request(server)
      .put(`/api/v1/cost-centers/${ccRoot.body.id}/org-units`)
      .set('Authorization', `Bearer ${token}`)
      .send({ orgUnitIds: [dept.body.id] })
      .expect(200);
    if (!ccWithOrg.body.orgUnitIds?.includes(dept.body.id)) {
      throw new Error('cost center org unit assignment failed');
    }

    const buyerUserId = JSON.parse(
      Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8'),
    ).sub as string;

    const ccWithMgr = await request(server)
      .put(`/api/v1/cost-centers/${ccRoot.body.id}/budget-managers`)
      .set('Authorization', `Bearer ${token}`)
      .send({ userIds: [buyerUserId] })
      .expect(200);
    if (!ccWithMgr.body.budgetManagerUserIds?.includes(buyerUserId)) {
      throw new Error('cost center budget manager assignment failed');
    }

    const openPeriod = fy.body.periods[1];
    const budgetDefault = await request(server)
      .post('/api/v1/budget-accounts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fiscalPeriodId: openPeriod.id,
        code: `BUD-${Date.now()}`,
        name: 'Tenant default policy',
        approvalThresholdAmount: '1000.00',
        overspendPolicy: 'block',
      })
      .expect(201);

    const budgetScoped = await request(server)
      .post('/api/v1/budget-accounts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fiscalPeriodId: openPeriod.id,
        costCenterId: ccRoot.body.id,
        itemCategoryId: catRoot.body.id,
        code: `BUD-SC-${Date.now()}`,
        name: 'CC+category policy',
        approvalThresholdAmount: '25000.00',
        overspendPolicy: 'warn',
      })
      .expect(201);

    const resolved = await request(server)
      .post('/api/v1/budget-accounts/resolve')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fiscalPeriodId: openPeriod.id,
        costCenterId: ccRoot.body.id,
        itemCategoryId: catRoot.body.id,
      })
      .expect(201);
    if (resolved.body.budgetAccountId !== budgetScoped.body.id) {
      throw new Error('budget policy resolve should pick scoped account');
    }

    await request(server)
      .patch(`/api/v1/budget-accounts/${budgetDefault.body.id}/policy`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        approvalThresholdAmount: '2000.00',
        overspendPolicy: 'allow_with_approval',
      })
      .expect(200);

    const revs = await request(server)
      .get(`/api/v1/budget-accounts/${budgetDefault.body.id}/revisions`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (!Array.isArray(revs.body) || revs.body.length < 2) {
      throw new Error('budget policy revisions missing');
    }

    const allocated = await request(server)
      .post(`/api/v1/budget-accounts/${budgetDefault.body.id}/allocate`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: '10000.00', reason: 'FY seed' })
      .expect(201);
    if (String(allocated.body.allocatedAmount) !== '10000.00') {
      throw new Error('budget allocation amount mismatch');
    }

    const increase = await request(server)
      .post('/api/v1/budget-adjustments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        kind: 'increase',
        targetBudgetAccountId: budgetDefault.body.id,
        amount: '500.00',
        reason: 'Top-up',
      })
      .expect(201);
    await request(server)
      .post(`/api/v1/budget-adjustments/${increase.body.id}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(201);

    const ledger = await request(server)
      .get(`/api/v1/budget-accounts/${budgetDefault.body.id}/ledger`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (!Array.isArray(ledger.body) || ledger.body.length < 2) {
      throw new Error('budget ledger entries missing');
    }

    const avail = await request(server)
      .get(`/api/v1/budget-availability/accounts/${budgetDefault.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (String(avail.body.availableAmount) !== '10500.00') {
      throw new Error('budget availability snapshot mismatch');
    }

    const check = await request(server)
      .post('/api/v1/budget-availability/check')
      .set('Authorization', `Bearer ${token}`)
      .send({
        lines: [{ budgetAccountId: budgetDefault.body.id, amount: '500.00' }],
      })
      .expect(201);
    if (check.body.allSufficient !== true) {
      throw new Error('budget availability check should pass');
    }

    const prWf = await request(server)
      .post('/api/v1/approval-workflows')
      .set('Authorization', `Bearer ${token}`)
      .send({
        documentType: 'purchase_requisition',
        name: 'E2E PR approval',
        steps: [{ stepIndex: 1, approverRole: 'buyer' }],
      })
      .expect(201);
    await request(server)
      .post(`/api/v1/approval-workflows/${prWf.body.id}/activate`)
      .set('Authorization', `Bearer ${token}`)
      .expect(201);

    const pr = await request(server)
      .post('/api/v1/purchase-requisitions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fiscalPeriodId: openPeriod.id,
        requisitionType: 'goods',
        orgUnitId: dept.body.id,
        currency: 'USD',
        title: 'E2E laptop request',
        lines: [
          {
            lineNumber: 1,
                        neededByDate: '2025-06-15',
budgetAccountId: budgetDefault.body.id,
            amount: '1200.00',
            quantity: '1.0000',
            unitPrice: '1200.00',
            description: 'Laptop',
          },
          {
            lineNumber: 2,
                        neededByDate: '2025-06-15',
budgetAccountId: budgetDefault.body.id,
            amount: '300.00',
          },
        ],
      })
      .expect(201);
    if (pr.body.status !== 'draft' || pr.body.lines.length !== 2) {
      throw new Error('PR draft create failed');
    }

    const edited = await request(server)
      .put(`/api/v1/purchase-requisitions/${pr.body.id}/lines`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        lineVersion: pr.body.lineVersion,
        lines: [
          {
            lineNumber: 1,
                        neededByDate: '2025-06-15',
budgetAccountId: budgetDefault.body.id,
            amount: '900.00',
          },
          {
            lineNumber: 2,
                        neededByDate: '2025-06-15',
budgetAccountId: budgetDefault.body.id,
            amount: '400.00',
          },
        ],
      })
      .expect(200);
    if (
      Number(edited.body.lineVersion) !== Number(pr.body.lineVersion) + 1
    ) {
      throw new Error(
        `PR draft line edit failed (before=${pr.body.lineVersion} after=${edited.body.lineVersion})`,
      );
    }

    const submitKey = `pr-submit-${Date.now()}`;
    const submitted = await request(server)
      .post(`/api/v1/purchase-requisitions/${pr.body.id}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: submitKey })
      .expect(201);
    if (
      submitted.body.status !== 'pending_approval' ||
      submitted.body.reservations.length !== 2 ||
      !submitted.body.approvalInstanceId
    ) {
      throw new Error('PR submit reserve failed');
    }

    const availAfterPr = await request(server)
      .get(`/api/v1/budget-availability/accounts/${budgetDefault.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (String(availAfterPr.body.reservedAmount) !== '1300.00') {
      throw new Error('PR reserved amount mismatch');
    }
    if (String(availAfterPr.body.availableAmount) !== '9200.00') {
      throw new Error('PR available amount mismatch');
    }

    const prList = await request(server)
      .get('/api/v1/purchase-requisitions?status=pending_approval&limit=50')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const listRow = prList.body.data.find(
      (row: { id: string }) => row.id === pr.body.id,
    );
    if (
      !listRow ||
      listRow.budgetStatus !== 'reserved' ||
      String(listRow.totalAmount) !== '1300.00'
    ) {
      throw new Error('PR list totals or budget status mismatch');
    }
    const prSearch = await request(server)
      .get(
        `/api/v1/purchase-requisitions?q=${encodeURIComponent(pr.body.documentNumber.slice(0, 5))}`,
      )
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      !prSearch.body.data.some((row: { id: string }) => row.id === pr.body.id)
    ) {
      throw new Error('PR search by document number failed');
    }

    await request(server)
      .post(`/api/v1/purchase-requisitions/${pr.body.id}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: submitKey })
      .expect(201);

    const inboxForPr = await request(server)
      .get('/api/v1/approval-instances/tasks/inbox')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const approveTask = inboxForPr.body.find(
      (t: { instanceId: string }) =>
        t.instanceId === submitted.body.approvalInstanceId,
    );
    if (!approveTask?.id) throw new Error('PR approval inbox task missing');
    await request(server)
      .post(`/api/v1/approval-instances/tasks/${approveTask.id}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: `e2e-pr-approve-${Date.now()}` })
      .expect(201);
    const approvedPr = await request(server)
      .get(`/api/v1/purchase-requisitions/${pr.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (approvedPr.body.status !== 'approved') {
      throw new Error('PR not approved after workflow');
    }

    const eligible = await request(server)
      .get(
        `/api/v1/sourcing-events/eligible-lines?purchaseRequisitionId=${pr.body.id}`,
      )
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      !eligible.body.some(
        (row: { purchaseRequisitionLineId: string }) =>
          row.purchaseRequisitionLineId === approvedPr.body.lines[0].id,
      )
    ) {
      throw new Error('eligible PR lines missing after approval');
    }

    const sourcingKey = `sourcing-rfq-${Date.now()}`;
    const sourcing = await request(server)
      .post('/api/v1/sourcing-events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        eventType: 'rfq',
        title: 'E2E laptop RFQ',
        responseDeadline: new Date(Date.now() + 86_400_000).toISOString(),
        sourcingCriteria: 'Lowest compliant bid',
        lines: [
          {
            purchaseRequisitionLineId: approvedPr.body.lines[0].id,
            amount: '400.00',
          },
          {
            purchaseRequisitionLineId: approvedPr.body.lines[1].id,
            amount: '400.00',
          },
        ],
        idempotencyKey: sourcingKey,
      })
      .expect(201);
    if (
      sourcing.body.eventType !== 'rfq' ||
      sourcing.body.status !== 'draft' ||
      String(sourcing.body.totalAmount) !== '800.00'
    ) {
      throw new Error('RFQ sourcing event create failed');
    }

    // Criteria must be set while the event is still a draft
    // (before suppliers are invited and the event is sent).
    await request(server)
      .put(`/api/v1/sourcing-events/${sourcing.body.id}/evaluation-criteria`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        criteria: [
          {
            criterionKey: 'price',
            label: 'Price competitiveness',
            weightPercent: '60.00',
          },
          {
            criterionKey: 'lead_time',
            label: 'Lead time',
            weightPercent: '40.00',
          },
        ],
      })
      .expect(200);

    const sourcingList = await request(server)
      .get('/api/v1/sourcing-events')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      !sourcingList.body.data?.some(
        (row: { id: string }) => row.id === sourcing.body.id,
      )
    ) {
      throw new Error('sourcing events list missing created RFQ');
    }

    await request(server)
      .post('/api/v1/sourcing-events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        eventType: 'rfq',
        title: 'E2E over-allocate',
        responseDeadline: new Date(Date.now() + 86_400_000).toISOString(),
        lines: [
          {
            purchaseRequisitionLineId: approvedPr.body.lines[0].id,
            amount: '900.00',
          },
        ],
        idempotencyKey: `sourcing-over-${Date.now()}`,
      })
      .expect(400);

    await request(server)
      .post('/api/v1/sourcing-events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        eventType: 'rfq',
        title: 'idempotent',
        responseDeadline: new Date(Date.now() + 86_400_000).toISOString(),
        lines: [
          {
            purchaseRequisitionLineId: approvedPr.body.lines[0].id,
            amount: '100.00',
          },
        ],
        idempotencyKey: sourcingKey,
      })
      .expect(201)
      .expect((res) => {
        if (res.body.id !== sourcing.body.id) {
          throw new Error('sourcing idempotency failed');
        }
      });

    const rejectPr = await request(server)
      .post('/api/v1/purchase-requisitions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fiscalPeriodId: openPeriod.id,
        requisitionType: 'goods',
        orgUnitId: dept.body.id,
        currency: 'USD',
        lines: [
          {
            lineNumber: 1,
                        neededByDate: '2025-06-15',
budgetAccountId: budgetDefault.body.id,
            amount: '200.00',
          },
        ],
      })
      .expect(201);
    const rejectSubmitted = await request(server)
      .post(`/api/v1/purchase-requisitions/${rejectPr.body.id}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: `pr-reject-${Date.now()}` })
      .expect(201);
    const rejectInbox = await request(server)
      .get('/api/v1/approval-instances/tasks/inbox')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const rejectTask = rejectInbox.body.find(
      (t: { instanceId: string }) =>
        t.instanceId === rejectSubmitted.body.approvalInstanceId,
    );
    if (!rejectTask?.id) throw new Error('reject PR approval task missing');
    // Approval "reject" only records a comment (the task stays
    // actionable); the terminal negative decision is "return",
    // which syncs the PR to `returned` and releases its budget.
    await request(server)
      .post(`/api/v1/approval-instances/tasks/${rejectTask.id}/return`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: `e2e-pr-reject-${Date.now()}` })
      .expect(201);
    const rejectedPr = await request(server)
      .get(`/api/v1/purchase-requisitions/${rejectPr.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (rejectedPr.body.status !== 'returned') {
      throw new Error('PR return via approval failed');
    }

    const availAfterRelease = await request(server)
      .get(`/api/v1/budget-availability/accounts/${budgetDefault.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (String(availAfterRelease.body.reservedAmount) !== '1300.00') {
      throw new Error('PR reject should release only rejected PR budget');
    }

    const commitPr = await request(server)
      .post('/api/v1/purchase-requisitions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fiscalPeriodId: openPeriod.id,
        requisitionType: 'goods',
        orgUnitId: dept.body.id,
        currency: 'USD',
        lines: [
          {
            lineNumber: 1,
                        neededByDate: '2025-06-15',
budgetAccountId: budgetDefault.body.id,
            amount: '1000.00',
          },
          {
            lineNumber: 2,
                        neededByDate: '2025-06-15',
budgetAccountId: budgetDefault.body.id,
            amount: '300.00',
          },
        ],
      })
      .expect(201);
    const commitPrSubmitted = await request(server)
      .post(`/api/v1/purchase-requisitions/${commitPr.body.id}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: `commit-pr-submit-${Date.now()}` })
      .expect(201);
    const commitInbox = await request(server)
      .get('/api/v1/approval-instances/tasks/inbox')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const commitApproveTask = commitInbox.body.find(
      (t: { instanceId: string }) =>
        t.instanceId === commitPrSubmitted.body.approvalInstanceId,
    );
    if (!commitApproveTask?.id) {
      throw new Error('commit PR approval task missing');
    }
    await request(server)
      .post(`/api/v1/approval-instances/tasks/${commitApproveTask.id}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: `e2e-commit-pr-approve-${Date.now()}` })
      .expect(201);

    await request(server)
      .post(
        `/api/v1/purchase-requisitions/${commitPr.body.id}/po-budget-commitments`,
      )
      .set('Authorization', `Bearer ${token}`)
      .send({
        purchaseOrderReference: 'PO-SPLIT-1',
        idempotencyKey: `po-commit-1-${Date.now()}`,
        lines: [
          {
            purchaseRequisitionLineId: commitPrSubmitted.body.lines[0].id,
            amount: '600.00',
          },
        ],
      })
      .expect(201);

    const finalCommitKey = `po-commit-2-${Date.now()}`;
    const finalCommit = await request(server)
      .post(
        `/api/v1/purchase-requisitions/${commitPr.body.id}/po-budget-commitments`,
      )
      .set('Authorization', `Bearer ${token}`)
      .send({
        purchaseOrderReference: 'PO-SPLIT-2',
        idempotencyKey: finalCommitKey,
        finalize: true,
        lines: [
          {
            purchaseRequisitionLineId: commitPrSubmitted.body.lines[0].id,
            amount: '400.00',
          },
          {
            purchaseRequisitionLineId: commitPrSubmitted.body.lines[1].id,
            amount: '400.00',
          },
        ],
      })
      .expect(201);
    if (finalCommit.body.length !== 2)
      throw new Error('PO split commitment failed');

    await request(server)
      .post(
        `/api/v1/purchase-requisitions/${commitPr.body.id}/po-budget-commitments`,
      )
      .set('Authorization', `Bearer ${token}`)
      .send({
        purchaseOrderReference: 'PO-SPLIT-2',
        idempotencyKey: finalCommitKey,
        finalize: true,
        lines: [
          {
            purchaseRequisitionLineId: commitPrSubmitted.body.lines[0].id,
            amount: '400.00',
          },
          {
            purchaseRequisitionLineId: commitPrSubmitted.body.lines[1].id,
            amount: '400.00',
          },
        ],
      })
      .expect(201);

    const availAfterCommit = await request(server)
      .get(`/api/v1/budget-availability/accounts/${budgetDefault.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      String(availAfterCommit.body.reservedAmount) !== '1300.00' ||
      String(availAfterCommit.body.committedAmount) !== '1400.00'
    ) {
      throw new Error('PO commitment balances mismatch');
    }

    const consumptionKey = `budget-consume-${Date.now()}`;
    const consumptionPath = `/api/v1/purchase-requisitions/${commitPr.body.id}/po-budget-commitments/${finalCommit.body[0].id}/consumptions`;
    await request(server)
      .post(consumptionPath)
      .set('Authorization', `Bearer ${token}`)
      .send({
        kind: 'consume',
        amount: '250.00',
        sourceReference: 'INV-E2E-1',
        idempotencyKey: consumptionKey,
      })
      .expect(201);
    await request(server)
      .post(consumptionPath)
      .set('Authorization', `Bearer ${token}`)
      .send({
        kind: 'consume',
        amount: '250.00',
        sourceReference: 'INV-E2E-1',
        idempotencyKey: consumptionKey,
      })
      .expect(201);
    await request(server)
      .post(consumptionPath)
      .set('Authorization', `Bearer ${token}`)
      .send({
        kind: 'reverse',
        amount: '50.00',
        sourceReference: 'CN-E2E-1',
        idempotencyKey: `budget-reverse-${Date.now()}`,
      })
      .expect(201);
    await request(server)
      .post(consumptionPath)
      .set('Authorization', `Bearer ${token}`)
      .send({
        kind: 'consume',
        amount: '201.00',
        sourceReference: 'INV-E2E-OVER',
        idempotencyKey: `budget-over-${Date.now()}`,
      })
      .expect(409);

    const availAfterConsumption = await request(server)
      .get(`/api/v1/budget-availability/accounts/${budgetDefault.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      String(availAfterConsumption.body.committedAmount) !== '1200.00' ||
      String(availAfterConsumption.body.consumedAmount) !== '200.00'
    ) {
      throw new Error('Budget consumption balances mismatch');
    }

    const releaseKey = `budget-release-${Date.now()}`;
    const releasePath = `/api/v1/purchase-requisitions/${commitPr.body.id}/po-budget-commitments/${finalCommit.body[0].id}/releases`;
    await request(server)
      .post(releasePath)
      .set('Authorization', `Bearer ${token}`)
      .send({
        amount: '120.00',
        reason: 'PO line reduction',
        idempotencyKey: releaseKey,
      })
      .expect(201);
    await request(server)
      .post(releasePath)
      .set('Authorization', `Bearer ${token}`)
      .send({
        amount: '120.00',
        reason: 'PO line reduction',
        idempotencyKey: releaseKey,
      })
      .expect(201);
    await request(server)
      .post(releasePath)
      .set('Authorization', `Bearer ${token}`)
      .send({
        amount: '81.00',
        reason: 'Exceeds remaining commitment',
        idempotencyKey: `budget-release-over-${Date.now()}`,
      })
      .expect(409);

    const availAfterRefund = await request(server)
      .get(`/api/v1/budget-availability/accounts/${budgetDefault.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      String(availAfterRefund.body.committedAmount) !== '1080.00' ||
      String(availAfterRefund.body.consumedAmount) !== '200.00'
    ) {
      throw new Error('Budget release balances mismatch');
    }

    const immutableLedger = await request(server)
      .get('/api/v1/budget-ledger')
      .query({ budgetAccountId: budgetDefault.body.id })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const eventTypes = new Set(
      immutableLedger.body.map(
        (entry: { eventType: string }) => entry.eventType,
      ),
    );
    for (const eventType of [
      'allocate',
      'reserve',
      'release',
      'commit',
      'consume',
      'reverse',
    ]) {
      if (!eventTypes.has(eventType))
        throw new Error(`budget ledger missing ${eventType}`);
    }

    await request(server)
      .post('/api/v1/budget-ledger/reconcile')
      .query({ budgetAccountId: budgetDefault.body.id })
      .set('Authorization', `Bearer ${token}`)
      .expect(201)
      .expect((res) => {
        if (res.body.matches !== true || res.body.accounts.length !== 1) {
          throw new Error('budget ledger reconciliation mismatch');
        }
      });

    const budgetRepo = moduleRef.get<Repository<BudgetAccount>>(
      getRepositoryToken(BudgetAccount),
    );
    await budgetRepo.update(budgetDefault.body.id, {
      committedAmount: '1081.00',
    });
    await request(server)
      .post('/api/v1/budget-ledger/reconcile')
      .query({ budgetAccountId: budgetDefault.body.id })
      .set('Authorization', `Bearer ${token}`)
      .expect(201)
      .expect((res) => {
        if (
          res.body.matches !== false ||
          res.body.accounts[0]?.matches !== false
        ) {
          throw new Error('budget ledger failed to detect mismatch');
        }
      });
    await budgetRepo.update(budgetDefault.body.id, {
      committedAmount: '1080.00',
    });

    const wfGeneric = await request(server)
      .post('/api/v1/approval-workflows')
      .set('Authorization', `Bearer ${token}`)
      .send({
        documentType: 'purchase_requisition',
        name: 'E2E PR generic',
        steps: [{ stepIndex: 1, approverRole: 'buyer' }],
      })
      .expect(201);
    await request(server)
      .post(`/api/v1/approval-workflows/${wfGeneric.body.id}/activate`)
      .set('Authorization', `Bearer ${token}`)
      .expect(201);

    const wfScoped = await request(server)
      .post('/api/v1/approval-workflows')
      .set('Authorization', `Bearer ${token}`)
      .send({
        documentType: 'purchase_requisition',
        name: 'E2E PR scoped',
        orgUnitId: dept.body.id,
        costCenterId: ccRoot.body.id,
        minAmount: '1000.00',
        steps: [
          { stepIndex: 1, approverRole: 'buyer' },
          { stepIndex: 2, approverRole: 'buyer' },
          { stepIndex: 2, approverRole: 'platform_admin' },
        ],
      })
      .expect(201);
    if (wfScoped.body.steps.length !== 3) {
      throw new Error('approval workflow steps mismatch');
    }
    const wfActive = await request(server)
      .post(`/api/v1/approval-workflows/${wfScoped.body.id}/activate`)
      .set('Authorization', `Bearer ${token}`)
      .expect(201);
    if (wfActive.body.status !== 'active') {
      throw new Error('approval workflow not activated');
    }
    const wfMatch = await request(server)
      .post('/api/v1/approval-workflows/match')
      .set('Authorization', `Bearer ${token}`)
      .send({
        documentType: 'purchase_requisition',
        amount: '5000.00',
        orgUnitId: dept.body.id,
        costCenterId: ccRoot.body.id,
      })
      .expect(201);
    if (wfMatch.body.id !== wfScoped.body.id) {
      throw new Error('approval workflow match should prefer scoped rule');
    }

    const approvalDocId = fixedTenantSeed
      ? randomUUID()
      : 'a1111111-1111-4111-8111-111111111101';
    const instanceKey = `e2e-approval-inst-${Date.now()}`;
    const inst = await request(server)
      .post('/api/v1/approval-instances')
      .set('Authorization', `Bearer ${token}`)
      .send({
        documentType: 'purchase_requisition',
        documentId: approvalDocId,
        amount: '5000.00',
        orgUnitId: dept.body.id,
        costCenterId: ccRoot.body.id,
        idempotencyKey: instanceKey,
      })
      .expect(201);
    if (
      inst.body.workflowDefinitionVersion !== wfScoped.body.version ||
      inst.body.workflowDefinitionId !== wfScoped.body.id ||
      inst.body.tasks.length !== 3
    ) {
      throw new Error('approval instance snapshot mismatch');
    }
    const pending = inst.body.tasks.filter(
      (t: { status: string }) => t.status === 'pending',
    );
    if (pending.length !== 1 || pending[0].stepIndex !== 1) {
      throw new Error('approval instance first tier not pending');
    }
    await request(server)
      .post('/api/v1/approval-instances')
      .set('Authorization', `Bearer ${token}`)
      .send({
        documentType: 'purchase_requisition',
        documentId: approvalDocId,
        amount: '5000.00',
        orgUnitId: dept.body.id,
        costCenterId: ccRoot.body.id,
        idempotencyKey: instanceKey,
      })
      .expect(201)
      .expect((res) => {
        if (res.body.id !== inst.body.id)
          throw new Error('idempotent instance mismatch');
      });
    const inbox = await request(server)
      .get('/api/v1/approval-instances/tasks/inbox')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      !inbox.body.some(
        (t: { instanceId: string }) => t.instanceId === inst.body.id,
      )
    ) {
      throw new Error('approval inbox missing pending task');
    }

    const step1Task = inst.body.tasks.find(
      (t: { status: string }) => t.status === 'pending',
    );
    if (!step1Task?.id) throw new Error('approval step1 task missing');
    const approveKey1 = `e2e-approve-1-${Date.now()}`;
    const afterStep1 = await request(server)
      .post(`/api/v1/approval-instances/tasks/${step1Task.id}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: approveKey1, comment: 'LGTM' })
      .expect(201);
    if (afterStep1.body.status !== 'in_progress') {
      throw new Error('approval should remain in progress after step 1');
    }
    const step2Pending = afterStep1.body.tasks.filter(
      (t: { status: string; stepIndex: number }) =>
        t.status === 'pending' && t.stepIndex === 2,
    );
    if (step2Pending.length !== 2) {
      throw new Error('approval tier 2 should expose two pending tasks');
    }

    const completeDocId = fixedTenantSeed
      ? randomUUID()
      : 'a1111111-1111-4111-8111-111111111102';
    const completeInst = await request(server)
      .post('/api/v1/approval-instances')
      .set('Authorization', `Bearer ${token}`)
      .send({
        documentType: 'purchase_requisition',
        documentId: completeDocId,
        amount: '50.00',
        orgUnitId: dept.body.id,
        costCenterId: ccRoot.body.id,
        idempotencyKey: `e2e-approval-complete-${Date.now()}`,
      })
      .expect(201);
    if (completeInst.body.tasks.length !== 1) {
      throw new Error('generic workflow should yield single approval task');
    }
    const finishKey = `e2e-complete-s1-${Date.now()}`;
    const finished = await request(server)
      .post(
        `/api/v1/approval-instances/tasks/${completeInst.body.tasks[0].id}/approve`,
      )
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: finishKey })
      .expect(201);
    if (finished.body.status !== 'approved') {
      throw new Error('approval instance should complete after final tier');
    }
    await request(server)
      .post(
        `/api/v1/approval-instances/tasks/${completeInst.body.tasks[0].id}/approve`,
      )
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: finishKey })
      .expect(201)
      .expect((res) => {
        if (res.body.status !== 'approved') {
          throw new Error('idempotent approve should return approved instance');
        }
      });

    const rejectDocId = fixedTenantSeed
      ? randomUUID()
      : 'a1111111-1111-4111-8111-111111111103';
    const rejectInst = await request(server)
      .post('/api/v1/approval-instances')
      .set('Authorization', `Bearer ${token}`)
      .send({
        documentType: 'purchase_requisition',
        documentId: rejectDocId,
        amount: '50.00',
        orgUnitId: dept.body.id,
        costCenterId: ccRoot.body.id,
        idempotencyKey: `e2e-approval-reject-${Date.now()}`,
      })
      .expect(201);
    await request(server)
      .post(
        `/api/v1/approval-instances/tasks/${rejectInst.body.tasks[0].id}/return`,
      )
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: `e2e-reject-${Date.now()}`, comment: 'No' })
      .expect(201)
      .expect((res) => {
        if (res.body.status !== 'returned') {
          throw new Error('return should close instance');
        }
      });

    const returnDocId = fixedTenantSeed
      ? randomUUID()
      : 'a1111111-1111-4111-8111-111111111104';
    const returnInst = await request(server)
      .post('/api/v1/approval-instances')
      .set('Authorization', `Bearer ${token}`)
      .send({
        documentType: 'purchase_requisition',
        documentId: returnDocId,
        amount: '50.00',
        orgUnitId: dept.body.id,
        costCenterId: ccRoot.body.id,
        idempotencyKey: `e2e-approval-return-${Date.now()}`,
      })
      .expect(201);
    const returned = await request(server)
      .post(
        `/api/v1/approval-instances/tasks/${returnInst.body.tasks[0].id}/return`,
      )
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: `e2e-return-${Date.now()}` })
      .expect(201);
    if (returned.body.status !== 'returned') {
      throw new Error('return should mark instance returned');
    }
    await request(server)
      .post('/api/v1/approval-instances')
      .set('Authorization', `Bearer ${token}`)
      .send({
        documentType: 'purchase_requisition',
        documentId: returnDocId,
        amount: '50.00',
        orgUnitId: dept.body.id,
        costCenterId: ccRoot.body.id,
        idempotencyKey: `e2e-approval-return-resubmit-${Date.now()}`,
      })
      .expect(201);

    const recallDocId = fixedTenantSeed
      ? randomUUID()
      : 'a1111111-1111-4111-8111-111111111105';
    const recallInst = await request(server)
      .post('/api/v1/approval-instances')
      .set('Authorization', `Bearer ${token}`)
      .send({
        documentType: 'purchase_requisition',
        documentId: recallDocId,
        amount: '5000.00',
        orgUnitId: dept.body.id,
        costCenterId: ccRoot.body.id,
        idempotencyKey: `e2e-approval-recall-${Date.now()}`,
      })
      .expect(201);
    await request(server)
      .post(`/api/v1/approval-instances/${recallInst.body.id}/recall`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: `e2e-recall-${Date.now()}` })
      .expect(201)
      .expect((res) => {
        if (res.body.status !== 'cancelled') {
          throw new Error('recall should cancel instance');
        }
      });

    const timeline = await request(server)
      .get(`/api/v1/approval-instances/${finished.body.id}/events`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (!Array.isArray(timeline.body) || timeline.body.length < 1) {
      throw new Error('approval events timeline missing');
    }

    if (
      procCfgPatch.body.settings.defaultCurrency !== 'USD' ||
      procCfgPatch.body.settings.defaultPaymentTermsDays !== 45 ||
      procCfgPatch.body.settings.defaultIncoterm !== 'FOB'
    ) {
      throw new Error('procurement config patch values mismatch');
    }

    const supplierEmail = `supplier-e2e-${Date.now()}@test.local`;
    const supplierReg = await request(server)
      .post('/api/v1/auth/register')
      .send({
        email: supplierEmail,
        password,
        role: 'supplier',
        tenantId,
      })
      .expect(201);
    const supplierToken = supplierReg.body.accessToken as string;

    await request(server)
      .get('/api/v1/budget-ledger')
      .set('Authorization', `Bearer ${supplierToken}`)
      .expect(403);

    const supplierProfile = await ensureSupplierRegister(
      server,
      supplierToken,
      {
        legalName: 'E2E Supplier Ltd',
        taxId: `SUP-TAX-${Date.now()}`,
        legalAddress: '456 Vendor Rd',
        contacts: [
          { name: 'NCC Contact', email: 'ncc@test.local', isPrimary: true },
        ],
      },
      fixedTenantSeed,
    );

    await request(server)
      .post('/api/v1/suppliers/me/submit')
      .set('Authorization', `Bearer ${supplierToken}`)
      .expect(201);

    await request(server)
      .post(`/api/v1/suppliers/${supplierProfile.body.id}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .expect(201)
      .expect((res) => {
        if (res.body.status !== 'approved') {
          throw new Error('supplier not approved');
        }
      });

    const supplierOnlyTenantId = await seedTenant(
      moduleRef,
      'E2E Supplier Tenant',
      { usePrimaryFixedTenant: false, useSupplierFixedTenant: true },
    );
    const sharedTaxId = `LINK-TAX-${Date.now()}`;
    const supplierOnlyReg = await request(server)
      .post('/api/v1/auth/register')
      .send({
        email: `supplier-only-${Date.now()}@test.local`,
        password,
        role: 'supplier',
        tenantId: supplierOnlyTenantId,
      })
      .expect(201);
    const supplierOnlyToken = supplierOnlyReg.body.accessToken as string;

    const crossProfile = await ensureSupplierRegister(
      server,
      supplierOnlyToken,
      {
        legalName: 'Cross-tenant Supplier',
        taxId: sharedTaxId,
        legalAddress: '789 Link Ave',
      },
      fixedTenantSeed,
    );

    await request(server)
      .post('/api/v1/suppliers/me/submit')
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .expect(201);

    const adminToken = await ensurePlatformAdminToken(
      moduleRef,
      server,
      password,
    );

    await request(server)
      .post(`/api/v1/suppliers/${crossProfile.body.id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);

    const generalCat = await request(server)
      .post('/api/v1/item-categories')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: `GEN-${Date.now()}`, name: 'General' })
      .expect(201);
    const invite = await request(server)
      .post('/api/v1/buyer-suppliers/invite')
      .set('Authorization', `Bearer ${token}`)
      .send({
        supplierTaxId: crossProfile.body.taxId as string,
        categories: [generalCat.body.id as string],
      })
      .expect(201);

    await request(server)
      .post(`/api/v1/buyer-suppliers/${invite.body.id}/accept`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .expect(201)
      .expect((res) => {
        if (res.body.status !== 'active') {
          throw new Error('link not active after accept');
        }
      });

    const supplierInviteKey = `sourcing-suppliers-${Date.now()}`;
    const supplierInvites = await request(server)
      .post(`/api/v1/sourcing-events/${sourcing.body.id}/supplier-invitations`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        buyerSupplierRelationshipIds: [invite.body.id],
        idempotencyKey: supplierInviteKey,
      })
      .expect(201);
    if (
      supplierInvites.body.length !== 1 ||
      supplierInvites.body[0].status !== 'pending'
    ) {
      throw new Error('sourcing supplier invite failed');
    }

    await request(server)
      .post(`/api/v1/sourcing-events/${sourcing.body.id}/supplier-invitations`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        buyerSupplierRelationshipIds: [invite.body.id],
        idempotencyKey: `dup-${Date.now()}`,
      })
      .expect(409);

    await request(server)
      .post(`/api/v1/sourcing-events/${sourcing.body.id}/supplier-invitations`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        buyerSupplierRelationshipIds: [invite.body.id],
        idempotencyKey: supplierInviteKey,
      })
      .expect(201)
      .expect((res) => {
        if (res.body[0].id !== supplierInvites.body[0].id) {
          throw new Error('supplier invite batch idempotency failed');
        }
      });

    const supplierInbox = await request(server)
      .get('/api/v1/sourcing-event-invitations/inbox')
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .expect(200);
    if (
      !supplierInbox.body.some(
        (row: { id: string }) => row.id === supplierInvites.body[0].id,
      )
    ) {
      throw new Error('supplier inbox missing invitation');
    }

    await request(server)
      .get('/api/v1/sourcing-event-invitations/inbox')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);

    const acceptedInvite = await request(server)
      .post(
        `/api/v1/sourcing-event-invitations/${supplierInvites.body[0].id}/accept`,
      )
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .expect(201);
    if (!acceptedInvite.body.respondedAt) {
      throw new Error('invitation accept missing respondedAt');
    }

    const quoteMineBefore = await request(server)
      .get('/api/v1/supplier-quotations/mine')
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .expect(200);
    if (!Array.isArray(quoteMineBefore.body)) {
      throw new Error('supplier quotations mine must return array');
    }

    const sel1 = sourcing.body.lines[0].id;
    const sel2 = sourcing.body.lines[1].id;
    const quote = await request(server)
      .post('/api/v1/supplier-quotations')
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .send({
        sourcingEventSupplierInvitationId: supplierInvites.body[0].id,
        currency: 'VND',
        validityDate: '2030-12-31',
        leadTimeDays: 14,
        lines: [
          {
            sourcingEventLineId: sel1,
            unitPrice: '400.00',
            lineTotal: '400.00',
          },
          {
            sourcingEventLineId: sel2,
            unitPrice: '400.00',
            lineTotal: '400.00',
          },
        ],
      })
      .expect(201);
    if (
      quote.body.status !== 'draft' ||
      String(quote.body.totalAmount) !== '800.00'
    ) {
      throw new Error('supplier quotation draft failed');
    }

    const quoteMine = await request(server)
      .get('/api/v1/supplier-quotations/mine')
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .expect(200);
    if (
      !quoteMine.body.some((row: { id: string }) => row.id === quote.body.id)
    ) {
      throw new Error('supplier quotations mine missing draft quote');
    }

    const submitQuoteKey = `quote-submit-${Date.now()}`;
    const submittedQuote = await request(server)
      .post(`/api/v1/supplier-quotations/${quote.body.id}/submit`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .send({ idempotencyKey: submitQuoteKey })
      .expect(201);
    if (submittedQuote.body.status !== 'submitted') {
      throw new Error('quotation submit failed');
    }
    if (submittedQuote.body.revisionNumber !== 1) {
      throw new Error('quotation version 1 expected after first submit');
    }



    const scored = await request(server)
      .put(
        `/api/v1/sourcing-events/${sourcing.body.id}/quotations/${quote.body.id}/evaluation-scores`,
      )
      .set('Authorization', `Bearer ${token}`)
      .send({
        scores: [
          { criterionKey: 'price', score: '80.00' },
          { criterionKey: 'lead_time', score: '50.00' },
        ],
      })
      .expect(200);
    if (scored.body.weightedTotal !== '68.00') {
      throw new Error('weighted evaluation total mismatch');
    }

    const rankings = await request(server)
      .get(`/api/v1/sourcing-events/${sourcing.body.id}/evaluation-results`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      !Array.isArray(rankings.body) ||
      rankings.body[0]?.weightedTotal !== '68.00'
    ) {
      throw new Error('evaluation results missing ranked quote');
    }

    await request(server)
      .get(`/api/v1/sourcing-events/${sourcing.body.id}/quotation-comparison`)
      .set('Authorization', `Bearer ${token}`)
      .expect(403);

    await request(server)
      .get(`/api/v1/sourcing-events/${sourcing.body.id}/quotation-comparison`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .expect(403);

    await request(server)
      .post(`/api/v1/sourcing-events/${sourcing.body.id}/open-quotations`)
      .set('Authorization', `Bearer ${token}`)
      .expect(201);

    const comparison = await request(server)
      .get(`/api/v1/sourcing-events/${sourcing.body.id}/quotation-comparison`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      !comparison.body.quotationsOpenedAt ||
      comparison.body.lines?.length !== 2 ||
      comparison.body.quotations?.length !== 1 ||
      comparison.body.quotations[0].priceRank !== 1 ||
      comparison.body.quotations[0].totalAmount !== '800.00'
    ) {
      throw new Error('quotation comparison matrix mismatch');
    }

    const recommendations = await request(server)
      .get(`/api/v1/sourcing-events/${sourcing.body.id}/award-recommendations`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      recommendations.body.perItem?.length !== 2 ||
      recommendations.body.perItem.some(
        (row: { recommendedQuotationId?: string }) =>
          row.recommendedQuotationId !== quote.body.id,
      ) ||
      recommendations.body.singleSupplier?.recommendedQuotationId !==
        quote.body.id ||
      recommendations.body.bestPerItemTotalAmount !== '800.00'
    ) {
      throw new Error('award recommendations mismatch');
    }

    const validateNoDraft = await request(server)
      .post(`/api/v1/sourcing-events/${sourcing.body.id}/award/validate`)
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(201);
    if (
      validateNoDraft.body.isValid !== false ||
      !validateNoDraft.body.blockingIssues?.some(
        (issue: { code?: string }) => issue.code === 'NO_AWARD_DRAFT',
      )
    ) {
      throw new Error('award validate without draft mismatch');
    }

    const buyerQuoteView = await request(server)
      .get(`/api/v1/supplier-quotations/${quote.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const quoteLineByEventLine = new Map<
      string,
      { id: string; lineTotal: string }
    >(
      buyerQuoteView.body.lines.map(
        (row: {
          id: string;
          sourcingEventLineId: string;
          lineTotal: string;
        }) => [row.sourcingEventLineId, row],
      ),
    );
    const ql1 = quoteLineByEventLine.get(sel1);
    const ql2 = quoteLineByEventLine.get(sel2);
    if (!ql1?.id || !ql2?.id) {
      throw new Error('quotation lines missing for award');
    }

    await request(server)
      .put(`/api/v1/sourcing-events/${sourcing.body.id}/award`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        allocations: [
          {
            sourcingEventLineId: sel1,
            supplierQuotationId: quote.body.id,
            supplierQuotationLineId: ql1.id,
            awardedAmount: ql1.lineTotal,
          },
          {
            sourcingEventLineId: sel2,
            supplierQuotationId: quote.body.id,
            supplierQuotationLineId: ql2.id,
            awardedAmount: ql2.lineTotal,
          },
        ],
      })
      .expect(200);

    await request(server)
      .put(`/api/v1/sourcing-events/${sourcing.body.id}/award`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        allocations: [
          {
            sourcingEventLineId: sel1,
            supplierQuotationId: quote.body.id,
            supplierQuotationLineId: ql1.id,
            awardedAmount: '99999.00',
          },
        ],
      })
      .expect(400);

    const awardValidate = await request(server)
      .post(`/api/v1/sourcing-events/${sourcing.body.id}/award/validate`)
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(201);
    if (
      awardValidate.body.isValid !== true ||
      awardValidate.body.totalAwardedAmount !== '800.00' ||
      awardValidate.body.expectedPurchaseOrderCount !== 1
    ) {
      throw new Error('award validate mismatch');
    }

    const awardApproveKey = `award-approve-${Date.now()}`;
    const approvedAward = await request(server)
      .post(`/api/v1/sourcing-events/${sourcing.body.id}/award/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: awardApproveKey })
      .expect(201);
    if (
      approvedAward.body.status !== 'approved' ||
      approvedAward.body.totalAwardedAmount !== '800.00'
    ) {
      throw new Error('sourcing award approval failed');
    }

    await request(server)
      .post(`/api/v1/sourcing-events/${sourcing.body.id}/award/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: awardApproveKey })
      .expect(201);

    const poInput = await request(server)
      .get(`/api/v1/sourcing-events/${sourcing.body.id}/award/po-input`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      poInput.body.suppliers?.length !== 1 ||
      poInput.body.suppliers[0].lines?.length !== 2 ||
      poInput.body.suppliers[0].totalAmount !== '800.00'
    ) {
      throw new Error('award PO input mismatch');
    }

    await request(server)
      .put(`/api/v1/sourcing-events/${sourcing.body.id}/award`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        allocations: [
          {
            sourcingEventLineId: sel1,
            supplierQuotationId: quote.body.id,
            supplierQuotationLineId: ql1.id,
            awardedAmount: '1.00',
          },
        ],
      })
      .expect(400);

    // PO creation requires active tenant currencies + an exchange
    // rate when the quote currency differs from the base currency.
    const usdCur = await request(server)
      .post('/api/v1/currencies')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'USD', name: 'US Dollar', symbol: '$' })
      .expect(201);
    const vndCur = await request(server)
      .post('/api/v1/currencies')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: 'VND', name: 'Vietnamese Dong', symbol: '₫' })
      .expect(201);
    await request(server)
      .post('/api/v1/currencies/exchange-rates')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fromCurrencyId: vndCur.body.id,
        toCurrencyId: usdCur.body.id,
        rate: 1,
      })
      .expect(201);

    const poGenKey = `po-from-award-${Date.now()}`;
    const poPreview = await request(server)
      .get(`/api/v1/sourcing-events/${sourcing.body.id}/purchase-order-generation-preview`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const poBatch = await request(server)
      .post(`/api/v1/sourcing-events/${sourcing.body.id}/purchase-orders`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: poGenKey, paymentTerms: 'Net 30', awardVersion: poPreview.body.awardVersion, previewToken: poPreview.body.previewToken })
      .expect(201);
    if (
      poBatch.body.purchaseOrders?.length !== 1 ||
      poBatch.body.purchaseOrders[0].lines?.length !== 2 ||
      poBatch.body.purchaseOrders[0].totalAmount !== '800.00' ||
      poBatch.body.purchaseOrders[0].status !== 'draft'
    ) {
      throw new Error('create PO from award failed');
    }

    await request(server)
      .post(`/api/v1/sourcing-events/${sourcing.body.id}/purchase-orders`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: poGenKey, awardVersion: poPreview.body.awardVersion, previewToken: poPreview.body.previewToken })
      .expect(201)
      .expect((res) => {
        if (res.body.generationId !== poBatch.body.generationId) {
          throw new Error('PO generation idempotency failed');
        }
      });

    const poGet = await request(server)
      .get(`/api/v1/purchase-orders/${poBatch.body.purchaseOrders[0].id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      !poGet.body.lines?.every(
        (line: { purchaseRequisitionLineId?: string }) =>
          line.purchaseRequisitionLineId,
      )
    ) {
      throw new Error('PO lines missing PR traceability');
    }

    // Short key: service prefixes with purchase-order:{uuid}: (varchar 128 limit).
    const poBudgetKey = 'e2e-po-budget-batch';
    const poBudgetCommit = await request(server)
      .post(
        `/api/v1/purchase-orders/${poBatch.body.purchaseOrders[0].id}/commit-budget`,
      )
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: poBudgetKey })
      .expect(201);
    if (
      poBudgetCommit.body.length !== 2 ||
      poBudgetCommit.body.some(
        (row: { purchaseOrderId?: string }) =>
          !row.purchaseOrderId ||
          row.purchaseOrderId !== poBatch.body.purchaseOrders[0].id,
      )
    ) {
      throw new Error('PO budget commit missing linkage');
    }

    await request(server)
      .post(
        `/api/v1/purchase-orders/${poBatch.body.purchaseOrders[0].id}/commit-budget`,
      )
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: poBudgetKey })
      .expect(201)
      .expect((res) => {
        if (res.body.length !== poBudgetCommit.body.length) {
          throw new Error('PO budget commit idempotency failed');
        }
      });

    const poBudgetList = await request(server)
      .get(
        `/api/v1/purchase-orders/${poBatch.body.purchaseOrders[0].id}/budget-commitments`,
      )
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (poBudgetList.body.length !== 2) {
      throw new Error('PO budget commitment list mismatch');
    }

    const poId = poBatch.body.purchaseOrders[0].id;
    const poWf = await request(server)
      .post('/api/v1/approval-workflows')
      .set('Authorization', `Bearer ${token}`)
      .send({
        documentType: 'purchase_order',
        name: 'E2E PO approval',
        steps: [{ stepIndex: 1, approverRole: 'buyer' }],
      })
      .expect(201);
    await request(server)
      .post(`/api/v1/approval-workflows/${poWf.body.id}/activate`)
      .set('Authorization', `Bearer ${token}`)
      .expect(201);

    const poSubmitKey = `po-submit-${Date.now()}`;
    const submittedPo = await request(server)
      .post(`/api/v1/purchase-orders/${poId}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: poSubmitKey })
      .expect(201);

    const poInbox = await request(server)
      .get('/api/v1/approval-instances/tasks/inbox')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const poApproveTask = poInbox.body.find(
      (t: { instanceId?: string }) =>
        t.instanceId === submittedPo.body.approvalInstanceId,
    );
    if (!poApproveTask?.id) throw new Error('PO approval inbox task missing');
    await request(server)
      .post(`/api/v1/approval-instances/tasks/${poApproveTask.id}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: `po-approve-${Date.now()}` })
      .expect(201);

    const issueKey = `po-issue-${Date.now()}`;
    const issued = await request(server)
      .post(`/api/v1/purchase-orders/${poId}/issue`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: issueKey })
      .expect(201);
    if (
      !issued.body.pdfSource?.lines ||
      issued.body.pdfSource.lines.length !== 2
    ) {
      throw new Error('PO issued snapshot mismatch');
    }

    await request(server)
      .get(`/api/v1/purchase-orders/${poId}`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .expect(200);

    const poList = await request(server)
      .get('/api/v1/purchase-orders')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (!poList.body.data?.some((row: { id: string }) => row.id === poId)) {
      throw new Error('purchase orders list missing issued PO');
    }
    const supplierPoList = await request(server)
      .get('/api/v1/purchase-orders/mine')
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .expect(200);
    if (!supplierPoList.body.some((row: { id: string }) => row.id === poId)) {
      throw new Error('supplier PO mine missing issued order');
    }

    const ackKey = `po-ack-${Date.now()}`;
    await request(server)
      .post(`/api/v1/purchase-orders/${poId}/supplier-confirmation`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .send({ action: 'acknowledge', idempotencyKey: ackKey })
      .expect(201);

    await request(server)
      .post(`/api/v1/purchase-orders/${poId}/supplier-confirmation`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .send({ action: 'acknowledge', idempotencyKey: ackKey })
      .expect(201);

    const poEvents = await request(server)
      .get(`/api/v1/purchase-orders/${poId}/confirmation-events`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      poEvents.body.length !== 1 ||
      poEvents.body[0].eventType !== 'acknowledge'
    ) {
      throw new Error('PO confirmation timeline mismatch');
    }

    const poLinesForFulfillment = await request(server)
      .get(`/api/v1/purchase-orders/${poId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const poLineA = poLinesForFulfillment.body.lines[0];
    const poLineB = poLinesForFulfillment.body.lines[1];
    if (!poLineA?.id || !poLineB?.id) {
      throw new Error('PO lines missing for fulfillment');
    }

    const qtyA = String(poLineA.quantity ?? '1.0000');
    const qtyB = String(poLineB.quantity ?? '1.0000');
    const priceA = String(poLineA.unitPrice);
    const priceB = String(poLineB.unitPrice);

    const amendCreate = await request(server)
      .post(`/api/v1/purchase-orders/${poId}/amendments`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        reason: 'E2E payment terms update',
        paymentTerms: 'Net 45',
        lines: [
          {
            purchaseOrderLineId: poLineA.id,
            quantity: qtyA,
            unitPrice: priceA,
          },
          {
            purchaseOrderLineId: poLineB.id,
            quantity: qtyB,
            unitPrice: priceB,
          },
        ],
      })
      .expect(201);
    if (
      amendCreate.body.status !== 'draft' ||
      amendCreate.body.amendmentNumber !== 1
    ) {
      throw new Error('PO amendment draft mismatch');
    }

    const amendSubmitKey = `po-amend-submit-${Date.now()}`;
    const amendSubmitted = await request(server)
      .post(`/api/v1/purchase-orders/amendments/${amendCreate.body.id}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: amendSubmitKey })
      .expect(201);

    const amendInbox = await request(server)
      .get('/api/v1/approval-instances/tasks/inbox')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const amendApproveTask = amendInbox.body.find(
      (t: { instanceId?: string }) =>
        t.instanceId === amendSubmitted.body.approvalInstanceId,
    );
    if (!amendApproveTask?.id) {
      throw new Error('PO amendment approval inbox task missing');
    }
    await request(server)
      .post(`/api/v1/approval-instances/tasks/${amendApproveTask.id}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: `po-amend-approve-${Date.now()}` })
      .expect(201);

    const amendAfterApprove = await request(server)
      .post(`/api/v1/purchase-orders/amendments/${amendCreate.body.id}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: amendSubmitKey })
      .expect(201);
    if (amendAfterApprove.body.status !== 'pending_supplier') {
      throw new Error('PO amendment approval sync mismatch');
    }

    const amendSupKey = `po-amend-sup-${Date.now()}`;
    await request(server)
      .post(
        `/api/v1/purchase-orders/amendments/${amendCreate.body.id}/supplier-response`,
      )
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .send({ idempotencyKey: amendSupKey, action: 'accept' })
      .expect(201);

    const amendApplyKey = `po-amend-apply-${Date.now()}`;
    const amendApplied = await request(server)
      .post(`/api/v1/purchase-orders/amendments/${amendCreate.body.id}/apply`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: amendApplyKey })
      .expect(201);
    if (amendApplied.body.status !== 'applied') {
      throw new Error('PO amendment apply status mismatch');
    }

    await request(server)
      .post(`/api/v1/purchase-orders/amendments/${amendCreate.body.id}/apply`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: amendApplyKey })
      .expect(201);

    const snapshotV2 = await request(server)
      .get(`/api/v1/purchase-orders/${poId}/issued-snapshot`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      snapshotV2.body.versionNumber !== 2 ||
      snapshotV2.body.paymentTerms !== 'Net 45'
    ) {
      throw new Error('PO amendment issued snapshot mismatch');
    }

    const poAfterAmend = await request(server)
      .get(`/api/v1/purchase-orders/${poId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (poAfterAmend.body.paymentTerms !== 'Net 45') {
      throw new Error('PO amendment payment terms mismatch');
    }

    const changeHistory = await request(server)
      .get(`/api/v1/purchase-orders/${poId}/change-history`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      changeHistory.body.amendments?.length !== 1 ||
      changeHistory.body.issuedVersions?.length !== 2 ||
      !changeHistory.body.timeline?.some(
        (e: { kind?: string }) => e.kind === 'amendment_applied',
      )
    ) {
      throw new Error('PO change history mismatch');
    }

    const amendEvents = await request(server)
      .get(`/api/v1/purchase-orders/amendments/${amendCreate.body.id}/events`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      amendEvents.body.length < 2 ||
      !amendEvents.body.some(
        (e: { eventType?: string }) => e.eventType === 'submitted',
      )
    ) {
      throw new Error('PO amendment events mismatch');
    }

    const shipKey = `po-ship-${Date.now()}`;
    const shipment = await request(server)
      .post(`/api/v1/purchase-orders/${poId}/delivery-shipments`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .send({
        idempotencyKey: shipKey,
        carrier: 'E2E Carrier',
        waybillNumber: 'WB-E2E-1',
        lines: [
          { purchaseOrderLineId: poLineA.id, quantity: '1.0000' },
          { purchaseOrderLineId: poLineB.id, quantity: '1.0000' },
        ],
      })
      .expect(201);
    if (shipment.body.lines?.length !== 2) {
      throw new Error('delivery shipment line count mismatch');
    }

    await request(server)
      .post(`/api/v1/purchase-orders/${poId}/delivery-shipments`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .send({
        idempotencyKey: shipKey,
        carrier: 'E2E Carrier',
        lines: [{ purchaseOrderLineId: poLineA.id, quantity: '1.0000' }],
      })
      .expect(201);

    await request(server)
      .patch(`/api/v1/delivery-shipments/${shipment.body.id}/tracking`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .send({ trackingStatus: 'in_transit', status: 'in_transit' })
      .expect(200);

    const grnCreateKey = `grn-create-${Date.now()}`;
    const grnDraft = await request(server)
      .post(`/api/v1/purchase-orders/${poId}/goods-receipts`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        idempotencyKey: grnCreateKey,
        deliveryLocationId: warehouse.body.id,
        deliveryShipmentId: shipment.body.id,
        lines: [
          {
            purchaseOrderLineId: poLineA.id,
            quantityAccepted: '1.0000',
          },
          {
            purchaseOrderLineId: poLineB.id,
            quantityAccepted: '1.0000',
          },
        ],
      })
      .expect(201);
    if (grnDraft.body.status !== 'draft') {
      throw new Error('GRN draft status mismatch');
    }

    const grnPostKey = `grn-post-${Date.now()}`;
    const grnPosted = await request(server)
      .post(`/api/v1/goods-receipts/${grnDraft.body.id}/post`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: grnPostKey })
      .expect(201);
    if (grnPosted.body.status !== 'posted' || !grnPosted.body.postedAt) {
      throw new Error('GRN post mismatch');
    }

    const grnWorkspaceList = await request(server)
      .get('/api/v1/goods-receipts')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      !grnWorkspaceList.body.data?.some(
        (row: { id: string }) => row.id === grnDraft.body.id,
      )
    ) {
      throw new Error('goods receipts list missing posted GRN');
    }

    await request(server)
      .post(`/api/v1/goods-receipts/${grnDraft.body.id}/post`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: grnPostKey })
      .expect(201);

    const grnLineA = grnPosted.body.lines[0];
    if (!grnLineA?.id) throw new Error('GRN line missing for return');
    const rtnCreateKey = `rtn-create-${Date.now()}`;
    const rtnDraft = await request(server)
      .post(`/api/v1/goods-receipts/${grnDraft.body.id}/goods-returns`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        idempotencyKey: rtnCreateKey,
        reason: 'E2E partial return',
        lines: [
          { goodsReceiptLineId: grnLineA.id, quantityReturned: '0.5000' },
        ],
      })
      .expect(201);

    const rtnSubmitKey = `rtn-submit-${Date.now()}`;
    const rtnSubmitted = await request(server)
      .post(`/api/v1/goods-returns/${rtnDraft.body.id}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: rtnSubmitKey })
      .expect(201);
    if (rtnSubmitted.body.status !== 'submitted') {
      throw new Error('goods return submit mismatch');
    }

    const supRtnKey = `rtn-sup-${Date.now()}`;
    await request(server)
      .post(`/api/v1/goods-returns/${rtnDraft.body.id}/supplier-response`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .send({
        idempotencyKey: supRtnKey,
        action: 'accept',
        creditNoteReference: 'CN-E2E-1',
      })
      .expect(201);

    const rtnEvents = await request(server)
      .get(`/api/v1/goods-returns/${rtnDraft.body.id}/events`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      rtnEvents.body.length !== 1 ||
      rtnEvents.body[0].eventType !== 'supplier_accept'
    ) {
      throw new Error('goods return events mismatch');
    }

    await request(server)
      .post(`/api/v1/goods-receipts/${grnDraft.body.id}/goods-returns`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        idempotencyKey: `rtn-over-${Date.now()}`,
        lines: [
          { goodsReceiptLineId: grnLineA.id, quantityReturned: '0.6000' },
        ],
      })
      .expect(400);

    await request(server)
      .post(`/api/v1/purchase-orders/${poId}/goods-receipts`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        idempotencyKey: `grn-over-${Date.now()}`,
        deliveryLocationId: warehouse.body.id,
        lines: [
          {
            purchaseOrderLineId: poLineA.id,
            quantityAccepted: '0.5000',
          },
        ],
      })
      .expect(201)
      .then(async (res) => {
        await request(server)
          .post(`/api/v1/goods-receipts/${res.body.id}/post`)
          .set('Authorization', `Bearer ${token}`)
          .send({ idempotencyKey: `grn-over-post-${Date.now()}` })
          .expect(400);
      });

    const invNum = `INV-E2E-${Date.now()}`;
    const invCreateKey = `inv-create-${Date.now()}`;
    const supplierInvoice = await request(server)
      .post(`/api/v1/purchase-orders/${poId}/supplier-invoices`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .send({
        idempotencyKey: invCreateKey,
        supplierInvoiceNumber: invNum,
        invoiceDate: '2026-11-20',
        lines: [
          {
            purchaseOrderLineId: poLineA.id,
            quantity: '1.0000',
            unitPrice: '400.00',
            taxAmount: '0.00',
            lineTotal: '400.00',
          },
          {
            purchaseOrderLineId: poLineB.id,
            quantity: '1.0000',
            unitPrice: '400.00',
            taxAmount: '0.00',
            lineTotal: '400.00',
          },
        ],
      })
      .expect(201);
    if (
      supplierInvoice.body.totalAmount !== '800.00' ||
      supplierInvoice.body.lines?.length !== 2
    ) {
      throw new Error('supplier invoice create mismatch');
    }

    await request(server)
      .post(`/api/v1/purchase-orders/${poId}/supplier-invoices`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .send({
        idempotencyKey: invCreateKey,
        supplierInvoiceNumber: invNum,
        invoiceDate: '2026-11-20',
        lines: [
          {
            purchaseOrderLineId: poLineA.id,
            unitPrice: '400.00',
            lineTotal: '400.00',
          },
        ],
      })
      .expect(201);

    await request(server)
      .post(`/api/v1/purchase-orders/${poId}/supplier-invoices`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .send({
        idempotencyKey: `inv-dup-${Date.now()}`,
        supplierInvoiceNumber: invNum,
        invoiceDate: '2026-11-20',
        lines: [
          {
            purchaseOrderLineId: poLineA.id,
            unitPrice: '400.00',
            lineTotal: '400.00',
          },
        ],
      })
      .expect(409);

    const invSubmitKey = `inv-submit-${Date.now()}`;
    await request(server)
      .post(`/api/v1/supplier-invoices/${supplierInvoice.body.id}/submit`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .send({ idempotencyKey: invSubmitKey })
      .expect(201);

    const invList = await request(server)
      .get(`/api/v1/purchase-orders/${poId}/supplier-invoices`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (invList.body.length !== 1 || invList.body[0].status !== 'submitted') {
      throw new Error('supplier invoice list mismatch');
    }

    const invWorkspaceList = await request(server)
      .get('/api/v1/supplier-invoices')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      !invWorkspaceList.body.data?.some(
        (row: { id: string }) => row.id === supplierInvoice.body.id,
      )
    ) {
      throw new Error('supplier invoices workspace list missing invoice');
    }

    const matchKey = `inv-match-${Date.now()}`;
    const matchRun = await request(server)
      .post(`/api/v1/supplier-invoices/${supplierInvoice.body.id}/match-runs`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: matchKey })
      .expect(201);
    if (
      matchRun.body.status !== 'matched' ||
      matchRun.body.lines?.length !== 2
    ) {
      throw new Error('three-way match mismatch');
    }

    await request(server)
      .post(`/api/v1/supplier-invoices/${supplierInvoice.body.id}/match-runs`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: matchKey })
      .expect(201);

    const payDraft = await request(server)
      .post(
        `/api/v1/supplier-invoices/${supplierInvoice.body.id}/payment-requests`,
      )
      .set('Authorization', `Bearer ${token}`)
      .send({
        idempotencyKey: `pay-create-${Date.now()}`,
        paymentAmount: '500.00',
        paymentReference: 'BANK-E2E-1',
      })
      .expect(201);

    const payPostKey = `pay-post-${Date.now()}`;
    await request(server)
      .post(`/api/v1/payment-requests/${payDraft.body.id}/post`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: payPostKey })
      .expect(201);

    const payList = await request(server)
      .get(
        `/api/v1/supplier-invoices/${supplierInvoice.body.id}/payment-requests`,
      )
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      payList.body.outstanding !== '300.00' ||
      payList.body.payments?.length !== 1
    ) {
      throw new Error('payment outstanding mismatch');
    }

    await request(server)
      .post(
        `/api/v1/supplier-invoices/${supplierInvoice.body.id}/payment-requests`,
      )
      .set('Authorization', `Bearer ${token}`)
      .send({
        idempotencyKey: `pay-over-${Date.now()}`,
        paymentAmount: '400.00',
      })
      .expect(400);

    const payFinal = await request(server)
      .post(
        `/api/v1/supplier-invoices/${supplierInvoice.body.id}/payment-requests`,
      )
      .set('Authorization', `Bearer ${token}`)
      .send({
        idempotencyKey: `pay-final-${Date.now()}`,
        paymentAmount: '300.00',
      })
      .expect(201);
    await request(server)
      .post(`/api/v1/payment-requests/${payFinal.body.id}/post`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: `pay-final-post-${Date.now()}` })
      .expect(201);

    const payDone = await request(server)
      .get(
        `/api/v1/supplier-invoices/${supplierInvoice.body.id}/payment-requests`,
      )
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (payDone.body.outstanding !== '0.00') {
      throw new Error('payment not fully allocated');
    }

    await request(server)
      .post(`/api/v1/purchase-orders/${poId}/cancel`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        idempotencyKey: `po-cancel-blocked-${Date.now()}`,
        reason: 'Blocked by downstream docs',
      })
      .expect(400);

    const procurementDashboard = await request(server)
      .get('/api/v1/procurement-dashboard')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (
      (procurementDashboard.body.purchaseOrders?.total ?? 0) < 1 ||
      !procurementDashboard.body.spend?.bySupplier?.length
    ) {
      throw new Error('procurement dashboard metrics mismatch');
    }

    await request(server)
      .get('/api/v1/procurement-dashboard')
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .expect(403);

    await request(server)
      .post(`/api/v1/purchase-orders/${poId}/supplier-invoices`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        idempotencyKey: `inv-buyer-deny-${Date.now()}`,
        supplierInvoiceNumber: 'INV-X',
        invoiceDate: '2026-11-20',
        lines: [
          {
            purchaseOrderLineId: poLineA.id,
            unitPrice: '1.00',
            lineTotal: '1.00',
          },
        ],
      })
      .expect(403);

    await request(server)
      .post(`/api/v1/sourcing-events/${sourcing.body.id}/purchase-orders`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .send({ idempotencyKey: `po-deny-${Date.now()}` })
      .expect(403);

    await request(server)
      .post(`/api/v1/supplier-quotations/${quote.body.id}/submit`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .send({ idempotencyKey: submitQuoteKey })
      .expect(201);

    const versionsAfterSubmit = await request(server)
      .get(`/api/v1/supplier-quotations/${quote.body.id}/versions`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .expect(200);
    if (
      versionsAfterSubmit.body.length !== 1 ||
      versionsAfterSubmit.body[0].versionNumber !== 1
    ) {
      throw new Error('quotation version snapshot missing');
    }

    await request(server)
      .patch(`/api/v1/supplier-quotations/${quote.body.id}`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .send({ lines: [{ sourcingEventLineId: sel1, unitPrice: '1.00' }] })
      .expect(400);

    await request(server)
      .post(`/api/v1/supplier-quotations/${quote.body.id}/clarifications`)
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'Please confirm lead time.' })
      .expect(201);

    await request(server)
      .post(`/api/v1/supplier-quotations/${quote.body.id}/clarifications`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .send({ message: 'Lead time is firm at 14 days.' })
      .expect(201);

    const clarifications = await request(server)
      .get(`/api/v1/supplier-quotations/${quote.body.id}/clarifications`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (clarifications.body.length !== 2) {
      throw new Error('quotation clarifications count mismatch');
    }

    await request(server)
      .get(`/api/v1/supplier-quotations/${quote.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    await request(server)
      .post(`/api/v1/supplier-quotations/${quote.body.id}/revise`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .expect(201);

    await request(server)
      .patch(`/api/v1/supplier-quotations/${quote.body.id}`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .send({
        lines: [
          {
            sourcingEventLineId: sel1,
            unitPrice: '350.00',
            lineTotal: '350.00',
          },
          {
            sourcingEventLineId: sel2,
            unitPrice: '350.00',
            lineTotal: '350.00',
          },
        ],
      })
      .expect(200);

    const resubmitKey = `quote-submit-rev-${Date.now()}`;
    const resubmitted = await request(server)
      .post(`/api/v1/supplier-quotations/${quote.body.id}/submit`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .send({ idempotencyKey: resubmitKey })
      .expect(201);
    if (resubmitted.body.revisionNumber !== 2) {
      throw new Error('quotation version 2 expected after resubmit');
    }

    const versionsFinal = await request(server)
      .get(`/api/v1/supplier-quotations/${quote.body.id}/versions`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (versionsFinal.body.length !== 2) {
      throw new Error('quotation should have two immutable versions');
    }

    // RFQ closure runs last for this event: once closed, supplier
    // quotation mutations are blocked, so the resubmit/version checks
    // above must finish first.
    const closedRfq = await request(server)
      .post(`/api/v1/sourcing-events/${sourcing.body.id}/close`)
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(201);
    if (
      closedRfq.body.status !== 'closed' ||
      !closedRfq.body.closedAt ||
      closedRfq.body.closedAwardId !== approvedAward.body.id
    ) {
      throw new Error('RFQ closure failed');
    }

    const closedRfqAgain = await request(server)
      .post(`/api/v1/sourcing-events/${sourcing.body.id}/close`)
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(201);
    if (closedRfqAgain.body.status !== 'closed') {
      throw new Error('RFQ closure is not idempotent');
    }

    await request(server)
      .post('/api/v1/supplier-quotations')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sourcingEventSupplierInvitationId: supplierInvites.body[0].id,
        validityDate: '2030-12-31',
        lines: [{ sourcingEventLineId: sel1, unitPrice: '1.00' }],
      })
      .expect(403);

    const buyerList = await request(server)
      .get('/api/v1/buyer-suppliers/me/buyer')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (!Array.isArray(buyerList.body) || buyerList.body.length !== 1) {
      throw new Error('buyer list should contain one relationship');
    }
    if (buyerList.body[0].categories[0] !== generalCat.body.id) {
      throw new Error('buyer categories not isolated');
    }

    const buyer2TenantId = await seedTenant(moduleRef, 'E2E Buyer Two', {
      usePrimaryFixedTenant: false,
    });
    const buyer2Reg = await request(server)
      .post('/api/v1/auth/register')
      .send({
        email: `buyer2-e2e-${Date.now()}@test.local`,
        password,
        role: 'buyer',
        tenantId: buyer2TenantId,
      })
      .expect(201);
    const buyer2Token = buyer2Reg.body.accessToken as string;

    const otherCat = await request(server)
      .post('/api/v1/item-categories')
      .set('Authorization', `Bearer ${buyer2Token}`)
      .send({ code: `OTH-${Date.now()}`, name: 'Other' })
      .expect(201);
    const invite2 = await request(server)
      .post('/api/v1/buyer-suppliers/invite')
      .set('Authorization', `Bearer ${buyer2Token}`)
      .send({
        supplierTenantId: supplierOnlyTenantId,
        categories: [otherCat.body.id as string],
      })
      .expect(201);

    await request(server)
      .post(`/api/v1/buyer-suppliers/${invite2.body.id}/accept`)
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .expect(201);

    const buyer2List = await request(server)
      .get('/api/v1/buyer-suppliers/me/buyer')
      .set('Authorization', `Bearer ${buyer2Token}`)
      .expect(200);
    if (
      buyer2List.body.length !== 1 ||
      buyer2List.body[0].categories[0] !== otherCat.body.id
    ) {
      throw new Error('buyer2 isolated list failed');
    }

    const buyer1Again = await request(server)
      .get('/api/v1/buyer-suppliers/me/buyer')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (buyer1Again.body[0].categories[0] !== generalCat.body.id) {
      throw new Error('buyer1 categories overwritten by buyer2');
    }

    const salesEmail = `sales-${Date.now()}@test.local`;
    await request(server)
      .post('/api/v1/supplier-portal/team')
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .send({
        email: salesEmail,
        password,
        portalRole: 'sales',
      })
      .expect(201);

    const salesLogin = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: salesEmail, password })
      .expect(201);
    const salesToken = salesLogin.body.accessToken as string;

    await request(server)
      .get('/api/v1/suppliers/me')
      .set('Authorization', `Bearer ${salesToken}`)
      .expect(200);

    await request(server)
      .post('/api/v1/supplier-portal/team')
      .set('Authorization', `Bearer ${salesToken}`)
      .send({
        email: `blocked-${Date.now()}@test.local`,
        password,
        portalRole: 'delivery',
      })
      .expect(403);

    const deliveryEmail = `delivery-${Date.now()}@test.local`;
    await request(server)
      .post('/api/v1/supplier-portal/team')
      .set('Authorization', `Bearer ${supplierOnlyToken}`)
      .send({
        email: deliveryEmail,
        password,
        portalRole: 'delivery',
      })
      .expect(201);

    const deliveryLogin = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: deliveryEmail, password })
      .expect(201);
    const deliveryToken = deliveryLogin.body.accessToken as string;

    await request(server)
      .post('/api/v1/suppliers/register')
      .set('Authorization', `Bearer ${deliveryToken}`)
      .send({
        legalName: 'Should Fail',
        taxId: `BAD-${Date.now()}`,
        legalAddress: 'Nowhere',
      })
      .expect(403);

    console.log(
      JSON.stringify(
        {
          ok: true,
          checks: [
            'meta',
            'health',
            'auth',
            'tenant-scope',
            'number-sequence',
            'company-profile',
            'item-categories',
            'units-of-measure',
            'item-master',
            'delivery-locations',
            'procurement-config',
            'fiscal-year',
            'cost-center',
            'budget-policies',
            'budget-allocation',
            'budget-availability',
            'pr-budget-reserve',
            'pr-list-search',
            'po-budget-commit',
            'budget-consumption',
            'budget-release',
            'budget-ledger',
            'approval-workflow-definitions',
            'approval-instances',
            'sourcing-events',
            'sourcing-supplier-invitations',
            'supplier-quotations',
            'supplier-registration',
            'buyer-supplier-relationship',
            'supplier-portal-accounts',
            'procurement-dashboard',
            'goods-receipts-list',
            'supplier-invoices-list',
          ],
        },
        null,
        2,
      ),
    );
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? (err.stack ?? err.message) : err);
  process.exit(1);
});
