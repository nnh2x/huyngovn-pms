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
  createdByName?: string | null;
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

/** One validated import row, as persisted into import_job_rows. */
export type ImportPreviewRecord = {
  rowNumber: number;
  raw: Record<string, string>;
  planned: Record<string, unknown>;
  before: Record<string, unknown> | null;
  beforeUpdatedAt: Date | string | null;
  action: string;
  error: string | null;
  errorCode: string | null;
  changedFields: string[];
};

/** Entity-specific hooks for the generic import validation pipeline. */
export interface ValidateImportHooks {
  requiredColumns: string[];
  businessKey(raw: Record<string, string>): string;
  fetchExisting(
    tenantId: string,
    keys: string[],
  ): Promise<Map<string, unknown>>;
  mapRow(input: {
    rowNumber: number;
    raw: Record<string, string>;
    hasFormula: boolean;
    existing: unknown;
  }): ImportPreviewRecord | Promise<ImportPreviewRecord>;
  createArtifacts(
    jobId: string,
    tenantId: string,
    dataHeaders: string[],
    records: ImportPreviewRecord[],
  ): Promise<void>;
  notifyRoute?: string;
  maxRows?: number;
}

export const terminalBackgroundJobStatuses: BackgroundJobStatus[] = [
  'COMPLETED',
  'PARTIALLY_COMPLETED',
  'FAILED',
  'CANCELLED',
  'EXPIRED',
];
