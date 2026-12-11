import { Module } from '@nestjs/common';
import { BackgroundJobsModule } from './background-jobs.module';
import { BackgroundJobsProcessor } from './background-jobs.processor';

/** Worker side of BackgroundJobsModule: import together with a feature
 *  worker module that registers job handlers (e.g. in AppModule). */
@Module({
  imports: [BackgroundJobsModule],
  providers: [BackgroundJobsProcessor],
  exports: [BackgroundJobsModule],
})
export class BackgroundJobsWorkerModule {}
