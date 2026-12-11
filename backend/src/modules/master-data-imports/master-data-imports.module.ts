import { Module } from '@nestjs/common';
import { BackgroundJobsModule } from '../background-jobs/background-jobs.module';
import { ItemsModule } from '../items/items.module';
import { S3ObjectStorage } from '../../infrastructure/storage/s3-object-storage.service';
import { MasterDataImportHandler } from './master-data-import.handler';
import { MasterDataImportsController } from './master-data-imports.controller';
import { MasterDataImportsService } from './master-data-imports.service';

@Module({
  imports: [ItemsModule, BackgroundJobsModule],
  controllers: [MasterDataImportsController],
  providers: [
    MasterDataImportsService,
    MasterDataImportHandler,
    S3ObjectStorage,
  ],
  exports: [MasterDataImportsService, S3ObjectStorage],
})
export class MasterDataImportsModule {}
