/**
 * Focused HTTP security harness — audit tenant isolation + notification outbox.
 * Run: npm run test:security (root) or npm run test:security -w backend
 */
import 'reflect-metadata';
import '../test/setup-e2e-env';
import {
  INestApplication,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AppModule } from '../src/app.module';
import { OutboxMessage } from '../src/database/entities/outbox-message.entity';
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
      slug: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: 'Security E2E Tenant',
      status: 'active',
    }),
  );
  return tenant.id;
}

async function registerBuyer(
  server: App,
  tenantId: string,
  label: string,
): Promise<string> {
  const password = 'SecurePass123!';
  const res = await request(server)
    .post('/api/v1/auth/register')
    .send({
      email: `${label}-${Date.now()}@test.local`,
      password,
      role: 'buyer',
      tenantId,
    })
    .expect(201);
  const token = res.body.accessToken as string;
  if (!token) throw new Error('missing accessToken');
  return token;
}

async function main(): Promise<void> {
  const { app, moduleRef } = await bootstrap();
  const server = app.getHttpServer();

  try {
    const tenantA = await seedTenant(moduleRef);
    const tenantB = await seedTenant(moduleRef);
    const tokenA = await registerBuyer(server, tenantA, 'buyer-a');
    const tokenB = await registerBuyer(server, tenantB, 'buyer-b');

    const profileA = await request(server)
      .post('/api/v1/company-profile')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        legalName: 'Tenant A Co',
        taxId: `TAX-A-${Date.now()}`,
        legalAddressLine1: '1 A St',
        legalCity: 'Hanoi',
      })
      .expect(201);

    const filtered = await request(server)
      .get(
        `/api/v1/common/audit-events?resourceType=company_profile&resourceId=${profileA.body.id}`,
      )
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    if (!filtered.body.data?.length) {
      throw new Error('audit filter returned no rows for tenant A');
    }

    const cross = await request(server)
      .get(
        `/api/v1/common/audit-events?resourceType=company_profile&resourceId=${profileA.body.id}`,
      )
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(200);
    if (cross.body.data?.length) {
      throw new Error('cross-tenant audit leak');
    }

    const history = await request(server)
      .get(
        `/api/v1/common/document-history/company_profile/${profileA.body.id}`,
      )
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    if (!Array.isArray(history.body) || history.body.length < 1) {
      throw new Error('document history empty');
    }

    const outboxRepo = moduleRef.get<Repository<OutboxMessage>>(
      getRepositoryToken(OutboxMessage),
    );
    await outboxRepo.save(
      outboxRepo.create({
        idempotencyKey: `security-smoke-${Date.now()}`,
        eventType: 'purchase_order.cancelled',
        payload: { buyerTenantId: tenantA },
        status: 'pending',
        attempts: 0,
      }),
    );

    const processed = await request(server)
      .post('/api/v1/notifications/process-outbox')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(201);
    if ((processed.body.sent as number) < 1) {
      throw new Error('outbox process sent=0');
    }

    const inbox = await request(server)
      .get('/api/v1/notifications/inbox')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    const noteId = inbox.body.data?.[0]?.id as string | undefined;
    if (!noteId) throw new Error('inbox empty');

    await request(server)
      .patch(`/api/v1/notifications/inbox/${noteId}/read`)
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);

    console.log(
      JSON.stringify(
        { ok: true, harness: 'security-smoke', checks: 5 },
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
