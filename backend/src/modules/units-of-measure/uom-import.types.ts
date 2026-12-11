/** Unit-of-measure import row shape (one Excel row). */
export type UomImportRow = {
  code: string;
  name: string;
  decimalPrecision?: number;
  roundingPolicy?: 'half_up' | 'down' | 'up';
};

/** Existing units_of_measure row as read during import validation. */
export type ExistingUnitOfMeasure = {
  id: string;
  code: string;
  name: string;
  decimal_precision: number;
  rounding_policy: string;
  updated_at: Date;
};
