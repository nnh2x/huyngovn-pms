/** Item-specific import row shape (one Excel row for the items entity). */
export type ItemImportRow = {
  itemCode: string;
  name: string;
  itemType?: 'goods' | 'service';
  defaultUomCode?: string;
  defaultTaxRate?: number;
  nonCatalogRequest?: boolean;
};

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

/** Existing item_masters row as read during import validation. */
export type ExistingItem = {
  id: string;
  item_code: string;
  name: string;
  item_type: string;
  default_uom_code: string | null;
  default_tax_rate: string | null;
  non_catalog_request: boolean;
  updated_at: Date;
};
