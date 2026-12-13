import { Processor, WorkerHost } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { QUEUE_NAMES } from '../../infrastructure/queue/queue-names';
import { InformationExportsService } from './services/information-exports.service';

type ExportJobData = { jobId: string; tenantId: string };

/** Worker-side processor (loaded only when PMS_ROLE=worker). */
@Processor(QUEUE_NAMES.informationExports, { concurrency: 2 })
export class InformationExportsProcessor extends WorkerHost {
  constructor(private readonly exports: InformationExportsService) {
    super();
  }

  async process(job: Job<ExportJobData>): Promise<void> {
    await this.exports.processJob(job.data.jobId, job.data.tenantId);
  }
}
