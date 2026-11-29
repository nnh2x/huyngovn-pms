import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ItemCategory } from '../../database/entities/item-category.entity';
import { ItemMaster } from '../../database/entities/item-master.entity';
import { UnitOfMeasure } from '../../database/entities/unit-of-measure.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { FmcgAiController } from './fmcg/fmcg-ai.controller';
import { FmcgAiService } from './fmcg/fmcg-ai.service';
import { FmcgDatasetApplierService } from './fmcg/fmcg-dataset-applier.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([ItemCategory, UnitOfMeasure, ItemMaster]),
    CommonServicesModule,
  ],
  providers: [AiService, FmcgAiService, FmcgDatasetApplierService],
  controllers: [AiController, FmcgAiController],
  exports: [AiService, FmcgAiService, FmcgDatasetApplierService],
})
export class AiModule {}
