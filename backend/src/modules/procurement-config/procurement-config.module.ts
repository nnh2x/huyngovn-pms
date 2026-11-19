import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProcurementConfig } from '../../database/entities/procurement-config.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { ProcurementConfigController } from './procurement-config.controller';
import { ProcurementConfigService } from './procurement-config.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([ProcurementConfig]),
    CommonServicesModule,
  ],
  controllers: [ProcurementConfigController],
  providers: [ProcurementConfigService],
  exports: [ProcurementConfigService],
})
export class ProcurementConfigModule {}
