/**
 * Full-stack HTTP smoke (no Jest) — auth, tenant isolation, health, meta.
 * Run: npm run e2e:smoke -w backend
 */
import 'reflect-metadata';
import '../test/setup-e2e-env';
import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Tenant } from '../src/database/entities/tenant.entity';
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

async function seedTenant(moduleRef: TestingModule): Promise<string> {
  const repo = moduleRef.get<Repository<Tenant>>(getRepositoryToken(Tenant));
  const tenant = await repo.save(
    repo.create({
      slug: `e2e-${Date.now()}`,
      name: 'E2E Tenant',
      status: 'active',
    }),
  );
  return tenant.id;
}

async function main(): Promise<void> {
  const { app, moduleRef } = await bootstrap();
  const server = app.getHttpServer();

  try {
    await request(server).get('/api/v1').expect(200);
    await request(server).get('/api/v1/health').expect(200);

    const tenantId = await seedTenant(moduleRef);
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
    if (seq1.body.value !== 1 || seq2.body.value !== 2) {
      throw new Error('sequence increment failed');
    }

    const profile = await request(server)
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

    const supplierProfile = await request(server)
      .post('/api/v1/suppliers/register')
      .set('Authorization', `Bearer ${supplierToken}`)
      .send({
        legalName: 'E2E Supplier Ltd',
        taxId: `SUP-TAX-${Date.now()}`,
        legalAddress: '456 Vendor Rd',
        contacts: [{ name: 'NCC Contact', email: 'ncc@test.local', isPrimary: true }],
      })
      .expect(201);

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
            'supplier-registration',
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