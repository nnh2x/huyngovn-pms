import { BadRequestException } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { QUEUE_NAMES } from '../../infrastructure/queue/queue-names';
import { MasterDataImportsService } from './master-data-imports.service';

@Processor(QUEUE_NAMES.masterDataImport, {
  concurrency: Math.max(
    1,
    Number(process.env.MASTER_DATA_IMPORT_CONCURRENCY ?? 2),
  ),
})
export class MasterDataImportProcessor extends WorkerHost {
  constructor(private readonly imports: MasterDataImportsService) {
    super();
  }

  async process(job: Job<{ jobId: string; tenantId: string }>): Promise<void> {
    const { jobId, tenantId } = job.data;
    try {
      if (job.name === 'validate') await this.imports.validate(jobId, tenantId);
      else await this.imports.execute(jobId, tenantId);
    } catch (error) {
      const message =
        error instanceof BadRequestException
          ? error.message
          : 'Import processing failed. Review the row errors or contact support with the Job ID.';
      const retryAction = job.name === 'validate' ? 'VALIDATE' : 'EXECUTE';
      if (job.name === 'validate' && error instanceof BadRequestException) {
        await this.imports.failJob(
          jobId,
          tenantId,
          message,
          false,
          'VALIDATION_FAILED',
          retryAction,
        );
        return;
      }
      const attempts = Number(job.opts.attempts ?? 1);
      const retrying = job.attemptsMade + 1 < attempts;
      await this.imports.failJob(
        jobId,
        tenantId,
        message,
        retrying,
        'WORKER_FAILED',
        retryAction,
      );
      if (retrying) throw error;
    }
  }
}
