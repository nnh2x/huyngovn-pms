import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BuyerSupplierRelationship } from '../../database/entities/buyer-supplier-relationship.entity';
import { ItemCategory } from '../../database/entities/item-category.entity';
import { SupplierProfile } from '../../database/entities/supplier-profile.entity';
import { SupplierProfileCategory } from '../../database/entities/supplier-profile-category.entity';
import { Tenant } from '../../database/entities/tenant.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { BuyerSuppliersController } from './buyer-suppliers.controller';
import { BuyerSuppliersService } from './buyer-suppliers.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BuyerSupplierRelationship,
      ItemCategory,
      SupplierProfile,
      SupplierProfileCategory,
      Tenant,
    ]),
    CommonServicesModule,
  ],
  controllers: [BuyerSuppliersController],
  providers: [BuyerSuppliersService],
  exports: [BuyerSuppliersService],
})
export class BuyerSuppliersModule {}
