import { Module } from '@nestjs/common';
import { QUEUE_NAMES } from '../../infrastructure/queue/queue-names';
import { registerQueue } from '../../infrastructure/queue/register-queue';
import { S3ObjectStorage } from '../../infrastructure/storage/s3-object-storage.service';
import { JobsService } from './jobs.service';
import { JobHandlerRegistry } from './job-handler.registry';

/**
 * Shared background-job provider. Any module that needs queued work imports
 * this module, calls JobsService.schedule() and registers a handler for its
 * job_type in JobHandlerRegistry (see MasterDataImportHandler).
 */
@Module({
  imports: [registerQueue(QUEUE_NAMES.backgroundJobs)],
  providers: [JobsService, JobHandlerRegistry, S3ObjectStorage],
  exports: [JobsService, JobHandlerRegistry, S3ObjectStorage],
})
export class BackgroundJobsModule {}
