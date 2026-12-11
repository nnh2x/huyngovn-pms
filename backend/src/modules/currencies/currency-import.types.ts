/** Currency import row shape (one Excel row). */
export type CurrencyImportRow = {
  code: string;
  name: string;
  symbol?: string;
  decimalPlaces?: number;
};

/** Existing currencies row as read during import validation. */
export type ExistingCurrency = {
  id: string;
  code: string;
  name: string;
  symbol: string | null;
  decimal_places: number;
  updated_at: Date;
};
