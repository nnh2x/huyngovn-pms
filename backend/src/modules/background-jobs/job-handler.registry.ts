import { Injectable } from '@nestjs/common';

/** Business handler for one job type (e.g. master-data import). */
export interface BackgroundJobHandler {
  validate(jobId: string, tenantId: string): Promise<void>;
  execute(jobId: string, tenantId: string): Promise<void>;
}

/**
 * Registry mapping (job_type, entity_type) -> handler. Feature modules
 * register their handler here (usually in onModuleInit); the generic
 * processor dispatches queue jobs through it, so new job types or
 * entities need no processor changes. entityType is optional: handlers
 * registered without one act as fallback for every entity of that type.
 */
@Injectable()
export class JobHandlerRegistry {
  private readonly handlers = new Map<string, BackgroundJobHandler>();

  register(
    jobType: string,
    handler: BackgroundJobHandler,
    entityType?: string,
  ): void {
    this.handlers.set(
      entityType ? `${entityType}:${jobType}` : jobType,
      handler,
    );
  }

  get(jobType: string, entityType?: string): BackgroundJobHandler | undefined {
    return (
      (entityType
        ? this.handlers.get(`${entityType}:${jobType}`)
        : undefined) ?? this.handlers.get(jobType)
    );
  }
}
