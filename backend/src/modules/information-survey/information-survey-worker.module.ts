import { Module } from '@nestjs/common';
import { InformationExportsProcessor } from './information-exports.processor';
import { InformationSurveyModule } from './information-survey.module';

/** Loaded only in the worker process (PMS_ROLE=worker), like BackgroundJobsWorkerModule. */
@Module({
  imports: [InformationSurveyModule],
  providers: [InformationExportsProcessor],
})
export class InformationSurveyWorkerModule {}
