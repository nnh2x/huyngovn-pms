import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CompanyBankAccount } from '../../database/entities/company-bank-account.entity';
import { CompanyProfile } from '../../database/entities/company-profile.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { CompanyProfileController } from './company-profile.controller';
import { CompanyProfileService } from './company-profile.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([CompanyProfile, CompanyBankAccount]),
    CommonServicesModule,
  ],
  controllers: [CompanyProfileController],
  providers: [CompanyProfileService],
  exports: [CompanyProfileService],
})
export class CompanyProfileModule {}
