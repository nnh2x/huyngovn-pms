import type {
  BackgroundJob,
  BackgroundJobStatus,
} from '../background-jobs/background-jobs.types';

/** Job type discriminator stored on the generic `jobs` table. */
export const MASTER_DATA_IMPORT_JOB_TYPE = 'master_data_import';

export type ImportStatus = BackgroundJobStatus;
export type ImportJob = BackgroundJob;
export type ImportFileType =
  'ORIGINAL' | 'VALIDATION' | 'PREVIEW' | 'RESULT' | 'ERROR';
