/** Cost-center import row shape (one Excel row). Parent resolved by code at write time. */
export type CostCenterImportRow = {
  code: string;
  name: string;
  parentCode?: string;
};

/** Existing cost_centers row as read during import validation. */
export type ExistingCostCenter = {
  id: string;
  code: string;
  name: string;
  parent_id: string | null;
  parent_code: string | null;
  updated_at: Date;
};
