import {
  INestApplication,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { OutboxMessage } from '../src/database/entities/outbox-message.entity';
import { seedActiveTenant } from './e2e-helpers';

describe('Audit & notifications (e2e)', () => {
  let app: INestApplication<App>;
  let tenantId: string;
  let moduleFixture: TestingModule;

  beforeEach(async () => {
    moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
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
    tenantId = await seedActiveTenant(app, moduleFixture);
  });

  afterEach(async () => {
    await app.close();
  });

  it('filters audit events and serves document history', async () => {
    const password = 'SecurePass123!';
    const email = `buyer-audit-${Date.now()}@test.local`;

    const register = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password, role: 'buyer', tenantId })
      .expect(201);

    const token = register.body.accessToken as string;

    const profile = await request(app.getHttpServer())
      .post('/api/v1/company-profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        legalName: 'Audit E2E Co',
        taxId: `TAX-${Date.now()}`,
        legalAddressLine1: '1 Audit Lane',
        legalCity: 'Hanoi',
      })
      .expect(201);

    const filtered = await request(app.getHttpServer())
      .get(
        `/api/v1/common/audit-events?resourceType=company_profile&resourceId=${profile.body.id}`,
      )
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(filtered.body.data.length).toBeGreaterThan(0);
    expect(filtered.body.data[0].resourceId).toBe(profile.body.id);

    const history = await request(app.getHttpServer())
      .get(`/api/v1/common/document-history/company_profile/${profile.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(Array.isArray(history.body)).toBe(true);
    expect(history.body.length).toBeGreaterThan(0);
  });

  it('processes outbox into inbox and marks read', async () => {
    const password = 'SecurePass123!';
    const email = `buyer-notify-${Date.now()}@test.local`;

    const register = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password, role: 'buyer', tenantId })
      .expect(201);

    const token = register.body.accessToken as string;
    const outbox = moduleFixture.get(DataSource).getRepository(OutboxMessage);

    await outbox.save(
      outbox.create({
        idempotencyKey: `e2e-notify-${Date.now()}`,
        eventType: 'purchase_order.cancelled',
        payload: { buyerTenantId: tenantId, purchaseOrderId: 'po-demo' },
        status: 'pending',
        attempts: 0,
      }),
    );

    const processed = await request(app.getHttpServer())
      .post('/api/v1/notifications/process-outbox')
      .set('Authorization', `Bearer ${token}`)
      .expect(201);

    expect(processed.body.sent).toBeGreaterThanOrEqual(1);

    const inbox = await request(app.getHttpServer())
      .get('/api/v1/notifications/inbox')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(inbox.body.data.length).toBeGreaterThanOrEqual(1);

    const noteId = inbox.body.data[0].id as string;
    const marked = await request(app.getHttpServer())
      .patch(`/api/v1/notifications/inbox/${noteId}/read`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(marked.body.readAt).toBeTruthy();
  });

  it('denies cross-tenant audit visibility', async () => {
    const password = 'SecurePass123!';
    const otherTenant = await seedActiveTenant(app, moduleFixture);

    const buyerA = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `buyer-a-${Date.now()}@test.local`,
        password,
        role: 'buyer',
        tenantId,
      })
      .expect(201);

    const buyerB = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `buyer-b-${Date.now()}@test.local`,
        password,
        role: 'buyer',
        tenantId: otherTenant,
      })
      .expect(201);

    const profileA = await request(app.getHttpServer())
      .post('/api/v1/company-profile')
      .set('Authorization', `Bearer ${buyerA.body.accessToken}`)
      .send({
        legalName: 'Tenant A',
        taxId: `TAX-A-${Date.now()}`,
        legalAddressLine1: 'A St',
        legalCity: 'Hanoi',
      })
      .expect(201);

    await request(app.getHttpServer())
      .get(
        `/api/v1/common/audit-events?resourceType=company_profile&resourceId=${profileA.body.id}`,
      )
      .set('Authorization', `Bearer ${buyerB.body.accessToken}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.data).toEqual([]);
      });
  });
});
