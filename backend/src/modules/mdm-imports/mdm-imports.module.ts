import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { redisConnection } from './redis-connection';
import { MdmImportsController } from './mdm-imports.controller';
import { MdmImportsService } from './mdm-imports.service';
import { ImportObjectStorage } from './s3-storage.service';
import { MDM_IMPORT_QUEUE } from './mdm-import.types';

@Module({
  imports: [
    BullModule.registerQueue({
      name: MDM_IMPORT_QUEUE,
      connection: redisConnection(),
    }),
  ],
  controllers: [MdmImportsController],
  providers: [MdmImportsService, ImportObjectStorage],
  exports: [MdmImportsService, ImportObjectStorage, BullModule],
})
export class MdmImportsModule {}
