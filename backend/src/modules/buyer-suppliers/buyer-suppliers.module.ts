import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BuyerSupplierRelationship } from '../../database/entities/buyer-supplier-relationship.entity';
import { BuyerSupplierDirectoryEntry } from '../../database/entities/buyer-supplier-directory-entry.entity';
import { ItemCategory } from '../../database/entities/item-category.entity';
import { SupplierProfile } from '../../database/entities/supplier-profile.entity';
import { Tenant } from '../../database/entities/tenant.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { BuyerSuppliersController } from './buyer-suppliers.controller';
import { BuyerSuppliersService } from './buyer-suppliers.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      BuyerSupplierRelationship,
      BuyerSupplierDirectoryEntry,
      ItemCategory,
      SupplierProfile,
      Tenant,
    ]),
    CommonServicesModule,
  ],
  controllers: [BuyerSuppliersController],
  providers: [BuyerSuppliersService],
})
export class BuyerSuppliersModule {}
