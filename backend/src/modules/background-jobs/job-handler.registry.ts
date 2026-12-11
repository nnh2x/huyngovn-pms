import { Injectable } from '@nestjs/common';

/** Business handler for one job type (e.g. master-data import). */
export interface BackgroundJobHandler {
  validate(jobId: string, tenantId: string): Promise<void>;
  execute(jobId: string, tenantId: string): Promise<void>;
}

/**
 * Registry mapping job_type -> handler. Feature modules register their
 * handler here (usually in onModuleInit); the generic processor dispatches
 * queue jobs through it, so new job types need no processor changes.
 */
@Injectable()
export class JobHandlerRegistry {
  private readonly handlers = new Map<string, BackgroundJobHandler>();

  register(jobType: string, handler: BackgroundJobHandler): void {
    this.handlers.set(jobType, handler);
  }

  get(jobType: string): BackgroundJobHandler | undefined {
    return this.handlers.get(jobType);
  }
}
