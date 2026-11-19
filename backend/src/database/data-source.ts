import 'dotenv/config';
import { DataSource } from 'typeorm';
import { AppBootstrap } from './entities/app-bootstrap.entity';
import { RefreshSession } from './entities/refresh-session.entity';
import { TenantMembership } from './entities/tenant-membership.entity';
import { Tenant } from './entities/tenant.entity';
import { User } from './entities/user.entity';

const ssl = (process.env.DB_SSL ?? 'false') === 'true';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USERNAME ?? 'postgres',
  password: process.env.DB_PASSWORD ?? 'postgres',
  database: process.env.DB_NAME ?? 'pms',
  ssl: ssl ? { rejectUnauthorized: false } : false,
  entities: [AppBootstrap, User, RefreshSession, Tenant, TenantMembership],
  migrations: ['src/database/migrations/*.ts'],
  migrationsTableName: 'typeorm_migrations',
});