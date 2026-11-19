import type { INestApplication } from '@nestjs/common';
import type { TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { Tenant } from '../src/database/entities/tenant.entity';

export async function seedActiveTenant(
  app: INestApplication,
  moduleFixture?: TestingModule,
): Promise<string> {
  const ctx = moduleFixture ?? app;
  const repo = ctx.get<Repository<Tenant>>(getRepositoryToken(Tenant));
  const tenant = await repo.save(
    repo.create({
      slug: `test-${Date.now()}`,
      name: 'Test Tenant',
      status: 'active',
    }),
  );
  return tenant.id;
}
