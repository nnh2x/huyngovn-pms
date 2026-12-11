import { Injectable, OnModuleInit } from '@nestjs/common';
import { JobHandlerRegistry } from '../../background-jobs/job-handler.registry';
import { MASTER_DATA_IMPORT_JOB_TYPE } from '../master-data-import.types';
import { UomImportService } from './uom-import.service';

/** Registers the unit-of-measure import handler with the generic job queue. */
@Injectable()
export class UomImportHandler implements OnModuleInit {
  constructor(
    private readonly imports: UomImportService,
    private readonly handlers: JobHandlerRegistry,
  ) {}

  onModuleInit(): void {
    this.handlers.register(
      MASTER_DATA_IMPORT_JOB_TYPE,
      {
        validate: (jobId, tenantId) => this.imports.validate(jobId, tenantId),
        execute: (jobId, tenantId) => this.imports.execute(jobId, tenantId),
      },
      'uom',
    );
  }
}
