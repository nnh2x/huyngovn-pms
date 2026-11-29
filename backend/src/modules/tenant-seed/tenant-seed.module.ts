import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Tenant } from '../../database/entities/tenant.entity';
import { TenantSeedRun } from '../../database/entities/tenant-seed-run.entity';
import { TenantSeedService } from './tenant-seed.service';

@Module({
  imports: [TypeOrmModule.forFeature([Tenant, TenantSeedRun])],
  providers: [TenantSeedService],
  exports: [TenantSeedService],
})
export class TenantSeedModule {}
