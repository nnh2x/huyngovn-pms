import { Module } from '@nestjs/common';
import { QUEUE_NAMES } from '../../infrastructure/queue/queue-names';
import { registerQueue } from '../../infrastructure/queue/register-queue';
import { S3ObjectStorage } from '../../infrastructure/storage/s3-object-storage.service';
import { MasterDataImportsController } from './master-data-imports.controller';
import { MasterDataImportsService } from './master-data-imports.service';

@Module({
  imports: [registerQueue(QUEUE_NAMES.masterDataImport)],
  controllers: [MasterDataImportsController],
  providers: [MasterDataImportsService, S3ObjectStorage],
  exports: [MasterDataImportsService, S3ObjectStorage],
})
export class MasterDataImportsModule {}
