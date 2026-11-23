import {
  INestApplication,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { App } from 'supertest/types';
import type { Repository } from 'typeorm';
import { AppModule } from '../src/app.module';
import { User } from '../src/database/entities/user.entity';
import { seedActiveTenant } from './e2e-helpers';

describe('Auth (e2e)', () => {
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

  it('rejects protected routes without token', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);
  });

  it('register, login, refresh, role isolation', async () => {
    const password = 'SecurePass123!';
    const email = `buyer-${Date.now()}@test.local`;

    const register = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password, role: 'buyer', tenantId })
      .expect(201);

    expect(register.body.accessToken).toBeDefined();
    expect(register.body.refreshToken).toBeDefined();

    await request(app.getHttpServer())
      .get('/api/v1/auth/admin/ping')
      .set('Authorization', `Bearer ${register.body.accessToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/auth/buyer/ping')
      .set('Authorization', `Bearer ${register.body.accessToken}`)
      .expect(200);

    const refreshed = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: register.body.refreshToken })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .send({ refreshToken: refreshed.body.refreshToken })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: refreshed.body.refreshToken })
      .expect(401);
  });

  it('does not allow public admin registration', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: `admin-${Date.now()}@test.local`,
        password: 'SecurePass123!',
        role: 'platform_admin',
      })
      .expect(400);
  });

  it('uses current account status and role for existing access tokens', async () => {
    const email = `current-user-${Date.now()}@test.local`;
    const registered = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: 'SecurePass123!', role: 'buyer', tenantId })
      .expect(201);
    const users = moduleFixture.get<Repository<User>>(getRepositoryToken(User));
    const user = await users.findOneByOrFail({ email });
    user.accountStatus = 'inactive';
    await users.save(user);

    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${registered.body.accessToken}`)
      .expect(401);
  });

  it('login rejects bad password', async () => {
    const email = `user-${Date.now()}@test.local`;
    await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      email,
      password: 'SecurePass123!',
      role: 'supplier',
      tenantId,
    });

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'wrong' })
      .expect(401);
  });
});
