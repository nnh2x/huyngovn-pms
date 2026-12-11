/** Item-specific import row shape (one Excel row for the items entity). */
export type ItemImportRow = {
  itemCode: string;
  name: string;
  itemType?: 'goods' | 'service';
  defaultUomCode?: string;
  defaultTaxRate?: number;
  nonCatalogRequest?: boolean;
};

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
