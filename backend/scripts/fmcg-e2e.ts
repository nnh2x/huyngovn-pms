/**
 * FMCG procurement slice (master data must exist): company → budget → supplier link → PR approved.
 */
import 'dotenv/config';
import 'reflect-metadata';
import bcrypt from 'bcrypt';
import '../test/setup-e2e-env';
import {
  INestApplication,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { getRepositoryToken } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { AppModule } from '../src/app.module';
import { Tenant } from '../src/database/entities/tenant.entity';
import { User } from '../src/database/entities/user.entity';
import {
  PMS_FMCG_DEMO_TENANT_ID,
  PMS_FMCG_DEMO_TENANT_SLUG,
  PMS_FMCG_SUPPLIER_TENANT_ID,
  PMS_FMCG_SUPPLIER_TENANT_SLUG,
} from '../src/modules/tenant-seed/tenant-seed.constants';
import { runFmcgProcurementFulfillment } from './fmcg/fmcg-procurement-fulfillment';
import {
  buildPrLinePricing,
  resolveFmcgVolumeConfig,
} from './fmcg/fmcg-volume-config';

const BUYER_EMAIL = 'fmcg-buyer@pms.demo';
const PLATFORM_ADMIN_EMAIL = 'platform-admin-e2e@pms.seed';
const PASSWORD = 'SecurePass123!';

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

async function ensureTenant(
  moduleRef: TestingModule,
  id: string,
  slug: string,
  name: string,
): Promise<void> {
  const repo = moduleRef.get<Repository<Tenant>>(getRepositoryToken(Tenant));
  const existing = await repo.findOne({ where: { id } });
  if (existing) return;
  await repo.save(repo.create({ id, slug, name, status: 'active' }));
}

async function ensurePlatformAdminToken(
  moduleRef: TestingModule,
  server: ReturnType<INestApplication<App>['getHttpServer']>,
): Promise<string> {
  const users = moduleRef.get<Repository<User>>(getRepositoryToken(User));
  const config = moduleRef.get(ConfigService);
  let user = await users.findOne({ where: { email: PLATFORM_ADMIN_EMAIL } });
  if (!user) {
    const rounds = config.get('auth.bcryptRounds', { infer: true }) ?? 12;
    user = await users.save(
      users.create({
        email: PLATFORM_ADMIN_EMAIL,
        passwordHash: await bcrypt.hash(PASSWORD, rounds),
        role: 'platform_admin',
        accountStatus: 'active',
        tenantId: null,
        supplierPortalRole: null,
      }),
    );
  }
  const login = await request(server)
    .post('/api/v1/auth/login')
    .send({ email: PLATFORM_ADMIN_EMAIL, password: PASSWORD })
    .expect(201);
  return login.body.accessToken as string;
}

async function main(): Promise<void> {
  const tenantId =
    process.env.PMS_SEED_TENANT_ID?.trim() ?? PMS_FMCG_DEMO_TENANT_ID;
  const supplierTenantId =
    process.env.PMS_SEED_SUPPLIER_TENANT_ID?.trim() ??
    PMS_FMCG_SUPPLIER_TENANT_ID;

  const { app, moduleRef } = await bootstrap();
  const server = app.getHttpServer();
  const checks: string[] = [];
  const chain: Array<{
    step: string;
    resourceType: string;
    resourceId?: string;
    status?: string;
  }> = [];

  try {
    await ensureTenant(
      moduleRef,
      tenantId,
      PMS_FMCG_DEMO_TENANT_SLUG,
      'PMS FMCG AI demo',
    );
    await ensureTenant(
      moduleRef,
      supplierTenantId,
      PMS_FMCG_SUPPLIER_TENANT_SLUG,
      'PMS FMCG supplier demo',
    );

    await request(server).get('/api/v1/health').expect(200);

    const login = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: BUYER_EMAIL, password: PASSWORD });
    if (login.status !== 201) {
      throw new Error(
        `Login ${BUYER_EMAIL} failed (${login.status}); run seed:fmcg-ai --execute first`,
      );
    }
    const token = login.body.accessToken as string;
    checks.push('auth-login');

    const partialMode =
      process.env.PMS_FMCG_PARTIAL === '1' ||
      process.env.PMS_SEED_SCENARIO === 'partial-fulfillment';
    const flowKey = partialMode ? 'partial' : 'full';
    const volume = resolveFmcgVolumeConfig();

    const profileGet = await request(server)
      .get('/api/v1/company-profile/me')
      .set('Authorization', `Bearer ${token}`);
    const profile =
      profileGet.status === 200
        ? profileGet
        : await request(server)
            .post('/api/v1/company-profile')
            .set('Authorization', `Bearer ${token}`)
            .send({
              legalName: 'Công ty TNHH Phân Phối FMCG Nam Việt',
              taxId: '0312456001',
              legalAddressLine1: '120 Nguyễn Thị Minh Khai',
              legalCity: 'TP. Hồ Chí Minh',
            })
            .expect(201);
    chain.push({
      step: 'company_profile',
      resourceType: 'company_profile',
      resourceId: profile.body.id,
    });
    checks.push('company-profile');

    const warehouse =
      (
        await request(server)
          .get('/api/v1/delivery-locations/active')
          .set('Authorization', `Bearer ${token}`)
          .expect(200)
      ).body.find((r: { code: string }) => r.code === 'FMCG-KHO-HCM') ??
      (
        await request(server)
          .post('/api/v1/delivery-locations')
          .set('Authorization', `Bearer ${token}`)
          .send({
            code: 'FMCG-KHO-HCM',
            name: 'Kho trung chuyển Q1',
            addressLine1: 'Khu cảng Cát Lái',
            city: 'TP. Hồ Chí Minh',
            receivingContactName: 'Nguyễn Văn Kho',
            receivingContactEmail: 'kho@fmcg-demo.vn',
          })
          .expect(201)
      ).body;
    checks.push('delivery-location');

    await request(server)
      .patch('/api/v1/procurement-config')
      .set('Authorization', `Bearer ${token}`)
      .send({
        defaultCurrency: 'VND',
        defaultPaymentTermsDays: 30,
        defaultIncoterm: 'dap',
        defaultTaxRatePercent: 10,
      })
      .expect(200);

    const fyList = await request(server)
      .get('/api/v1/fiscal/years')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    let fy = fyList.body.find(
      (y: { code: string }) => y.code === 'FY-FMCG-2026',
    );
    if (!fy) {
      const created = await request(server)
        .post('/api/v1/fiscal/years')
        .set('Authorization', `Bearer ${token}`)
        .send({
          code: 'FY-FMCG-2026',
          startsOn: '2026-01-01',
          endsOn: '2026-12-31',
        })
        .expect(201);
      fy = created.body;
    }
    const openPeriod =
      fy.periods?.find((p: { status: string }) => p.status === 'open') ??
      fy.periods?.[1] ??
      fy.periods?.[0];
    if (!openPeriod?.id) throw new Error('fiscal open period missing');
    checks.push('fiscal-year');

    let cc = (
      await request(server)
        .get('/api/v1/cost-centers')
        .set('Authorization', `Bearer ${token}`)
        .expect(200)
    ).body.find((c: { code: string }) => c.code === 'CC-FMCG-DIST');
    if (!cc) {
      cc = (
        await request(server)
          .post('/api/v1/cost-centers')
          .set('Authorization', `Bearer ${token}`)
          .send({ code: 'CC-FMCG-DIST', name: 'Phân phối FMCG' })
          .expect(201)
      ).body;
    }

    let budget = (
      await request(server)
        .get('/api/v1/budget-accounts')
        .set('Authorization', `Bearer ${token}`)
        .expect(200)
    ).body.find((b: { code: string }) => b.code === 'BUD-FMCG-OPS');
    if (!budget) {
      budget = (
        await request(server)
          .post('/api/v1/budget-accounts')
          .set('Authorization', `Bearer ${token}`)
          .send({
            fiscalPeriodId: openPeriod.id,
            costCenterId: cc.id,
            code: 'BUD-FMCG-OPS',
            name: 'Ngân sách vận hành FMCG',
            approvalThresholdAmount: '50000000.00',
            overspendPolicy: 'warn',
          })
          .expect(201)
      ).body;
      await request(server)
        .post(`/api/v1/budget-accounts/${budget.id}/allocate`)
        .set('Authorization', `Bearer ${token}`)
        .send({ amount: '5000000000.00', reason: 'FMCG FY seed' })
        .expect(201);
    }
    checks.push('budget-allocated');

    const items = await request(server)
      .get('/api/v1/items')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (items.body.length < 2) {
      throw new Error('Need ≥2 item masters; run seed:fmcg-ai --execute first');
    }
    if (items.body.length < volume.prLineCount) {
      throw new Error(
        `Need ≥${volume.prLineCount} item masters (have ${items.body.length}); re-run seed:fmcg-ai --item-count=${volume.itemCount}`,
      );
    }
    const prItems = items.body.slice(0, volume.prLineCount);

    const wfList = await request(server)
      .get('/api/v1/approval-workflows')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    let prWf = wfList.body.find(
      (w: { name: string; documentType: string }) =>
        w.name === 'FMCG PR self-approve' &&
        w.documentType === 'purchase_requisition',
    );
    if (!prWf) {
      prWf = (
        await request(server)
          .post('/api/v1/approval-workflows')
          .set('Authorization', `Bearer ${token}`)
          .send({
            documentType: 'purchase_requisition',
            name: 'FMCG PR self-approve',
            steps: [{ stepIndex: 1, approverRole: 'buyer' }],
          })
          .expect(201)
      ).body;
      await request(server)
        .post(`/api/v1/approval-workflows/${prWf.id}/activate`)
        .set('Authorization', `Bearer ${token}`)
        .expect(201);
    }

    const supplierEmail = `fmcg-supplier@${supplierTenantId.slice(0, 8)}.demo`;
    let supplierToken: string;
    const supplierLogin = await request(server)
      .post('/api/v1/auth/login')
      .send({ email: supplierEmail, password: PASSWORD });
    if (supplierLogin.status === 201) {
      supplierToken = supplierLogin.body.accessToken;
    } else {
      const reg = await request(server)
        .post('/api/v1/auth/register')
        .send({
          email: supplierEmail,
          password: PASSWORD,
          role: 'supplier',
          tenantId: supplierTenantId,
        })
        .expect(201);
      supplierToken = reg.body.accessToken;
    }

    const supplierMe = await request(server)
      .get('/api/v1/suppliers/me')
      .set('Authorization', `Bearer ${supplierToken}`);
    const supplierProfile =
      supplierMe.status === 200
        ? supplierMe
        : await request(server)
            .post('/api/v1/suppliers/register')
            .set('Authorization', `Bearer ${supplierToken}`)
            .send({
              legalName: 'Công ty TNHH MTV Thực Phẩm và Giải Khát Sài Gòn',
              taxId: '0312456789',
              legalAddress: '45 Đường Lê Lợi, Quận 1, TP. Hồ Chí Minh',
            })
            .expect(201);

    if (supplierProfile.body.status !== 'approved') {
      await request(server)
        .post('/api/v1/suppliers/me/submit')
        .set('Authorization', `Bearer ${supplierToken}`)
        .expect(201);
      const adminToken = await ensurePlatformAdminToken(moduleRef, server);
      await request(server)
        .post(`/api/v1/suppliers/${supplierProfile.body.id}/approve`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(201);
    }
    checks.push('supplier-approved');

    const links = await request(server)
      .get('/api/v1/buyer-suppliers/me/buyer')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const hasLink = links.body.some(
      (l: { supplierTenantId: string }) =>
        l.supplierTenantId === supplierTenantId,
    );
    if (!hasLink) {
      const invite = await request(server)
        .post('/api/v1/buyer-suppliers/invite')
        .set('Authorization', `Bearer ${token}`)
        .send({
          supplierTenantId,
          categories: ['beverages', 'snacks'],
        })
        .expect(201);
      await request(server)
        .post(`/api/v1/buyer-suppliers/${invite.body.id}/accept`)
        .set('Authorization', `Bearer ${supplierToken}`)
        .expect(201);
    }
    checks.push('buyer-supplier-link');

    const prLines = prItems.map(
      (item: { id: string; name: string }, index: number) => {
        const pricing = buildPrLinePricing(index);
        return {
          lineNumber: index + 1,
          budgetAccountId: budget.id,
          itemMasterId: item.id,
          amount: pricing.amount,
          quantity: pricing.quantity,
          unitPrice: pricing.unitPrice,
          description: item.name,
        };
      },
    );
    if (volume.prLineCount > 10 || volume.extraDraftPrs > 0) {
      const prLineTotal = prLines.reduce(
        (sum: number, line: { amount: string }) => sum + Number(line.amount),
        0,
      );
      const topUp = Math.max(prLineTotal * 2, 5_000_000_000);
      await request(server)
        .post(`/api/v1/budget-accounts/${budget.id}/allocate`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          amount: topUp.toFixed(2),
          reason: 'FMCG volume top-up',
        })
        .expect(409);
    }

    const pr = await request(server)
      .post('/api/v1/purchase-requisitions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fiscalPeriodId: openPeriod.id,
        title: `Đặt hàng FMCG — ${prLines.length} SKU (${flowKey})`,
        lines: prLines,
      })
      .expect(201);
    chain.push({
      step: 'purchase_requisition',
      resourceType: 'purchase_requisition',
      resourceId: pr.body.id,
      status: pr.body.status,
    });

    const submitKey = `fmcg-pr-submit-${flowKey}-v1`;
    const submitted = await request(server)
      .post(`/api/v1/purchase-requisitions/${pr.body.id}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: submitKey })
      .expect(201);

    const inbox = await request(server)
      .get('/api/v1/approval-instances/tasks/inbox')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const task = inbox.body.find(
      (t: { instanceId: string }) =>
        t.instanceId === submitted.body.approvalInstanceId,
    );
    if (!task?.id) throw new Error('PR approval task missing');
    await request(server)
      .post(`/api/v1/approval-instances/tasks/${task.id}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ idempotencyKey: `fmcg-pr-approve-${flowKey}-v1` })
      .expect(201);

    const approved = await request(server)
      .get(`/api/v1/purchase-requisitions/${pr.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    if (approved.body.status !== 'approved') {
      throw new Error('PR not approved');
    }
    chain.push({
      step: 'purchase_requisition',
      resourceType: 'purchase_requisition',
      resourceId: pr.body.id,
      status: 'approved',
    });
    checks.push('pr-approved');

    const rfq = await request(server)
      .post('/api/v1/sourcing-events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        eventType: 'rfq',
        title: 'RFQ FMCG — đợt đặt hàng tháng',
        responseDeadline: new Date(Date.now() + 7 * 86_400_000).toISOString(),
        sourcingCriteria: 'Giá & tồn kho NCC FMCG',
        lines: approved.body.lines.map(
          (line: { id: string; amount: string }) => ({
            purchaseRequisitionLineId: line.id,
            amount: line.amount,
          }),
        ),
        idempotencyKey: `fmcg-rfq-${flowKey}-v1`,
      })
      .expect(201);
    chain.push({
      step: 'sourcing_event',
      resourceType: 'sourcing_event',
      resourceId: rfq.body.id,
      status: rfq.body.status,
    });
    checks.push('sourcing-rfq');

    for (let n = 0; n < volume.extraDraftPrs; n += 1) {
      const item = prItems[n % prItems.length];
      const pricing = buildPrLinePricing(n + volume.prLineCount);
      await request(server)
        .post('/api/v1/purchase-requisitions')
        .set('Authorization', `Bearer ${token}`)
        .send({
          fiscalPeriodId: openPeriod.id,
          title: `PR nháp volume #${n + 1}`,
          lines: [
            {
              lineNumber: 1,
              budgetAccountId: budget.id,
              itemMasterId: item.id,
              amount: pricing.amount,
              quantity: pricing.quantity,
              unitPrice: pricing.unitPrice,
              description: item.name,
            },
          ],
        })
        .expect(201);
    }
    if (volume.extraDraftPrs > 0) {
      checks.push(`volume-extra-draft-prs:${volume.extraDraftPrs}`);
    }

    const fulfillment = await runFmcgProcurementFulfillment({
      app,
      token,
      supplierToken,
      supplierTenantId,
      warehouseId: warehouse.id,
      sourcingEventId: rfq.body.id,
      partialMode,
      chain,
      checks,
    });

    console.log(
      JSON.stringify(
        {
          ok: true,
          scenario: process.env.PMS_SEED_SCENARIO ?? 'fmcg-ai-v1',
          partialMode,
          volume,
          checks,
          documentChain: chain,
          purchaseRequisitionId: pr.body.id,
          sourcingEventId: rfq.body.id,
          purchaseOrderId: fulfillment.purchaseOrderId,
          goodsReceiptId: fulfillment.goodsReceiptId,
          supplierInvoiceId: fulfillment.supplierInvoiceId,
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
  console.error(err);
  process.exit(1);
});
