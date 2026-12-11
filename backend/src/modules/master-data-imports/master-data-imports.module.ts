import { Module } from '@nestjs/common';
import { BackgroundJobsModule } from '../background-jobs/background-jobs.module';
import { ItemsModule } from '../items/items.module';
import { S3ObjectStorage } from '../../infrastructure/storage/s3-object-storage.service';
import { ItemImportHandler } from './items/item-import.handler';
import { MasterDataImportsController } from './master-data-imports.controller';
import { ItemImportService } from './items/item-import.service';

/**
 * Master-data import API + orchestration. Generic queue/job logic comes
 * from BackgroundJobsModule; item DB writes come from ItemsModule.
 */
@Module({
  imports: [ItemsModule, BackgroundJobsModule],
  controllers: [MasterDataImportsController],
  providers: [ItemImportService, ItemImportHandler, S3ObjectStorage],
  exports: [ItemImportService, S3ObjectStorage],
})
export class MasterDataImportsModule {}
