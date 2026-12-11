import { Injectable, OnModuleInit } from '@nestjs/common';
import { JobHandlerRegistry } from '../../background-jobs/job-handler.registry';
import { MASTER_DATA_IMPORT_JOB_TYPE } from '../master-data-import.types';
import { ItemImportService } from './item-import.service';

/** Registers the master-data import handler with the generic job queue. */
@Injectable()
export class ItemImportHandler implements OnModuleInit {
  constructor(
    private readonly imports: ItemImportService,
    private readonly handlers: JobHandlerRegistry,
  ) {}

  onModuleInit(): void {
    this.handlers.register(
      MASTER_DATA_IMPORT_JOB_TYPE,
      {
        validate: (jobId, tenantId) => this.imports.validate(jobId, tenantId),
        execute: (jobId, tenantId) => this.imports.execute(jobId, tenantId),
      },
      'items',
    );
  }
}
