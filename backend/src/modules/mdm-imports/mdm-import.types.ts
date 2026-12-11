export const MDM_IMPORT_QUEUE = 'mdm-imports';
export const IMPORT_STATUS = [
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
export type ImportStatus = (typeof IMPORT_STATUS)[number];
export type ImportFileType =
  'ORIGINAL' | 'VALIDATION' | 'PREVIEW' | 'RESULT' | 'ERROR';
export type ItemImportRow = {
  itemCode: string;
  name: string;
  itemType?: 'goods' | 'service';
  defaultUomCode?: string;
  defaultTaxRate?: number;
  nonCatalogRequest?: boolean;
};

export type ImportJob = {
  id: string;
  tenantId: string;
  entityType: string;
  importMode: string;
  fileName: string;
  status: ImportStatus;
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
};

export const terminalImportStatuses: ImportStatus[] = [
  'COMPLETED',
  'PARTIALLY_COMPLETED',
  'FAILED',
  'CANCELLED',
  'EXPIRED',
];
