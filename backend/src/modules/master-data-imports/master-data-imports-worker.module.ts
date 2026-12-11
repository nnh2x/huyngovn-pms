import { Module } from '@nestjs/common';
import { BackgroundJobsWorkerModule } from '../background-jobs/background-jobs-worker.module';
import { MasterDataImportsModule } from './master-data-imports.module';

@Module({
  imports: [MasterDataImportsModule, BackgroundJobsWorkerModule],
})
export class MasterDataImportsWorkerModule {}
