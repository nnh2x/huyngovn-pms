/** Generic background-job types shared by every job producer module. */

export const BACKGROUND_JOB_STATUS = [
  'QUEUED',
  'VALIDATING',
  'AWAITING_CONFIRMATION',
  'PROCESSING',
  'GENERATING_RESULT',
  'COMPLETED',
  'PARTIALLY_COMPLETED',
  'FAILED',
  'RETRYING',
  'CANCELLED',
  'EXPIRED',
] as const;
export type BackgroundJobStatus = (typeof BACKGROUND_JOB_STATUS)[number];

export type BackgroundJob = {
  id: string;
  tenantId: string;
  jobType: string;
  entityType: string;
  importMode: string;
  fileName: string;
  status: BackgroundJobStatus;
  stage: string;
  progress: number;
  totalRows: number;
  processedRows: number;
  insertedRows: number;
  updatedRows: number;
  skippedRows: number;
  failedRows: number;
  createdBy: string;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  previewVersion: number;
};

export type BackgroundJobFile = {
  id: string;
  fileType: string;
  originalFileName: string;
  mimeType: string;
  fileSize: string;
  createdAt: string;
  expiresAt: string | null;
};

export type BackgroundJobFilePreview = {
  fileName: string;
  sheetName: string;
  sheets: string[];
  headers: string[];
  rows: string[][];
  totalRows: number;
  truncated: boolean;
};

export const terminalBackgroundJobStatuses: BackgroundJobStatus[] = [
  'COMPLETED',
  'PARTIALLY_COMPLETED',
  'FAILED',
  'CANCELLED',
  'EXPIRED',
];
