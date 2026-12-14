import { Module } from '@nestjs/common';
import { S3ObjectStorage } from '../../infrastructure/storage/s3-object-storage.service';
import { StorageController } from './storage.controller';

@Module({
  controllers: [StorageController],
  providers: [S3ObjectStorage],
})
export class StorageModule {}
