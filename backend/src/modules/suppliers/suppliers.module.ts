import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { StoredDocument } from '../../database/entities/stored-document.entity';
import { SupplierBankAccount } from '../../database/entities/supplier-bank-account.entity';
import { SupplierContact } from '../../database/entities/supplier-contact.entity';
import { SupplierDocumentLink } from '../../database/entities/supplier-document-link.entity';
import { SupplierProfile } from '../../database/entities/supplier-profile.entity';
import { SupplierProfileCategory } from '../../database/entities/supplier-profile-category.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { SuppliersController } from './suppliers.controller';
import { SuppliersService } from './suppliers.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SupplierProfile,
      SupplierProfileCategory,
      SupplierContact,
      SupplierBankAccount,
      SupplierDocumentLink,
      StoredDocument,
    ]),
    CommonServicesModule,
  ],
  controllers: [SuppliersController],
  providers: [SuppliersService],
  exports: [SuppliersService],
})
export class SuppliersModule {}
