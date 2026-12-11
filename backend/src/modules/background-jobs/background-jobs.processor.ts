import { BadRequestException, Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { QUEUE_NAMES } from '../../infrastructure/queue/queue-names';
import { JobsService } from './jobs.service';
import { JobHandlerRegistry } from './job-handler.registry';

type BackgroundJobData = {
  jobId: string;
  tenantId: string;
  jobType: string;
  entityType?: string;
  action: 'VALIDATE' | 'EXECUTE';
};

/**
 * Generic queue processor: dispatches every background job to the handler
 * registered for its job_type. Feature modules only register a handler.
 */
@Processor(QUEUE_NAMES.backgroundJobs, {
  concurrency: Math.max(
    1,
    Number(
      process.env.BACKGROUND_JOB_CONCURRENCY ??
        process.env.MASTER_DATA_IMPORT_CONCURRENCY ??
        2,
    ),
  ),
})
export class BackgroundJobsProcessor extends WorkerHost {
  private readonly logger = new Logger(BackgroundJobsProcessor.name);

  constructor(
    private readonly jobs: JobsService,
    private readonly handlers: JobHandlerRegistry,
  ) {
    super();
  }

  async process(job: Job<BackgroundJobData>): Promise<void> {
    const { jobId, tenantId, jobType, entityType, action } = job.data;
    try {
      const handler = this.handlers.get(jobType, entityType);
      if (!handler)
        throw new Error(`No handler registered for job type ${jobType}`);
      if (action === 'VALIDATE') await handler.validate(jobId, tenantId);
      else await handler.execute(jobId, tenantId);
    } catch (error) {
      this.logger.error(
        `Job ${job.name} ${jobId} failed (attempt ${job.attemptsMade + 1}): ${
          error instanceof Error
            ? (error.stack ?? error.message)
            : String(error)
        }`,
      );
      const message =
        error instanceof BadRequestException
          ? error.message
          : 'Import processing failed. Review the row errors or contact support with the Job ID.';
      if (action === 'VALIDATE' && error instanceof BadRequestException) {
        await this.failJobSafe(
          jobId,
          tenantId,
          message,
          false,
          'VALIDATION_FAILED',
          action,
        );
        return;
      }
      const attempts = Number(job.opts.attempts ?? 1);
      const retrying = job.attemptsMade + 1 < attempts;
      await this.failJobSafe(
        jobId,
        tenantId,
        message,
        retrying,
        'WORKER_FAILED',
        action,
      );
      if (retrying) throw error;
    }
  }

  private async failJobSafe(
    jobId: string,
    tenantId: string,
    message: string,
    retrying: boolean,
    errorCode: string,
    action: 'VALIDATE' | 'EXECUTE',
  ): Promise<void> {
    try {
      await this.jobs.failJob(
        jobId,
        tenantId,
        message,
        retrying,
        errorCode,
        action,
      );
    } catch (error) {
      this.logger.error(
        `failJob failed for job ${jobId}: ${
          error instanceof Error
            ? (error.stack ?? error.message)
            : String(error)
        }`,
      );
    }
  }
}
