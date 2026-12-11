import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ItemCategory } from '../../database/entities/item-category.entity';
import { ItemMaster } from '../../database/entities/item-master.entity';
import { ItemMasterCategory } from '../../database/entities/item-master-category.entity';
import { CommonServicesModule } from '../common-services/common-services.module';
import { ItemsController } from './items.controller';
import { ItemsService } from './items.service';
import { ItemImportWriterService } from './item-import-writer.service';
import { BackgroundJobsModule } from '../background-jobs/background-jobs.module';
import { ItemImportHandler } from './item-import.handler';
import { ItemImportService } from './item-import.service';
import { ItemImportsController } from './item-imports.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([ItemMaster, ItemCategory, ItemMasterCategory]),
    CommonServicesModule,
    BackgroundJobsModule,
  ],
  controllers: [ItemsController, ItemImportsController],
  providers: [
    ItemsService,
    ItemImportWriterService,
    ItemImportService,
    ItemImportHandler,
  ],
  exports: [ItemsService, ItemImportWriterService],
})
export class ItemsModule {}
