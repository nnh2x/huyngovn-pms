import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../../database/entities/user.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { TenantsModule } from '../tenants/tenants.module';
import { SupplierPortalController } from './supplier-portal.controller';
import { SupplierPortalService } from './supplier-portal.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([User]),
    CommonServicesModule,
    TenantsModule,
  ],
  controllers: [SupplierPortalController],
  providers: [SupplierPortalService],
})
export class SupplierPortalModule {}
