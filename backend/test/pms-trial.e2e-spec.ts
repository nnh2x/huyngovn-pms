import {
  INestApplication,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

/**
 * Note: local Jest may fail to load @nestjs/typeorm (ESM typeorm-compat)
 * across the whole suite — same as other e2e specs. When e2e runner works,
 * these cases cover the public trial contract.
 */
describe('PMS trial (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    process.env.TURNSTILE_SKIP = 'true';
    process.env.MAIL_PROVIDER = 'console';
    process.env.PMS_DEMO_LOGIN_URL = 'http://localhost:5173';
    process.env.PMS_DEMO_BLOCK_DISPOSABLE = 'true';
    process.env.PMS_DEMO_RATE_LIMIT_SECONDS = '120';
    process.env.PMS_DEMO_MAX_PER_DAY = '5';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.enableVersioning({
      type: VersioningType.URI,
      defaultVersion: '1',
    });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('POST /api/pms/trial returns ok without passwords in JSON', async () => {
    const email = `trial-${Date.now()}@gmail.com`;
    const res = await request(app.getHttpServer())
      .post('/api/pms/trial')
      .send({
        email,
        project: 'PMS',
        source: 'portfolio',
        locale: 'en',
        cfTurnstileToken: 'test-token',
      })
      .expect(200);

    expect(res.body).toEqual({
      ok: true,
      message: 'Demo accounts will be sent to your email shortly.',
    });
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
  });

  it('rejects disposable email with 400', async () => {
    await request(app.getHttpServer())
      .post('/api/pms/trial')
      .send({
        email: 'bot@mailinator.com',
        cfTurnstileToken: 'test-token',
      })
      .expect(400);
  });

  it('rejects missing turnstile token with 400/403', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/pms/trial')
      .send({ email: 'ok@gmail.com' });
    expect([400, 403]).toContain(res.status);
  });
});
