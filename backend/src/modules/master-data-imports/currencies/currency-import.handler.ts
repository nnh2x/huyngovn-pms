import { Injectable, OnModuleInit } from '@nestjs/common';
import { JobHandlerRegistry } from '../../background-jobs/job-handler.registry';
import { MASTER_DATA_IMPORT_JOB_TYPE } from '../master-data-import.types';
import { CurrencyImportService } from './currency-import.service';

/** Registers the currency import handler with the generic job queue. */
@Injectable()
export class CurrencyImportHandler implements OnModuleInit {
  constructor(
    private readonly imports: CurrencyImportService,
    private readonly handlers: JobHandlerRegistry,
  ) {}

  onModuleInit(): void {
    this.handlers.register(
      MASTER_DATA_IMPORT_JOB_TYPE,
      {
        validate: (jobId, tenantId) => this.imports.validate(jobId, tenantId),
        execute: (jobId, tenantId) => this.imports.execute(jobId, tenantId),
      },
      'currencies',
    );
  }
}
