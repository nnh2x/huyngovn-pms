/**
 * Shared quotation-entry line model used by both the buyer on-behalf
 * drawer and the supplier quotation editor. Hosts keep their own rich
 * line state as the single source of truth and adapt it to this shape;
 * both views (table + master-detail) read and write through the same
 * adapter, so switching views never loses or forks data.
 */
export type QuotationEntryFee = {
  deliveryLocationId: string;
  code: string | null;
  name: string | null;
  address: string;
  quantity?: string | null;
  feeAmount: string;
};

export type QuotationEntryLine = {
  /** Stable business identity of the line (sourcing event line id). */
  eventLineId: string;
  itemCode?: string | null;
  itemName?: string | null;
  description: string;
  quantity?: string | null;
  uom?: string | null;
  unitPrice: string;
  neededByDate: string;
  /** True when the required date comes fixed from the buyer side (PR)
   * and must be displayed read-only. */
  neededByLocked?: boolean;
  expectedDeliveryDate: string;
  fees: QuotationEntryFee[];
  requirements?: Array<{
    rfqLineRequirementId: string;
    templateName: string | null;
    requirementLevel: string;
    buyerInstructions: string | null;
  }>;
};

export type QuotationViewMode = "table" | "detail";

export type LinesUpdater = (
  updater: (prev: QuotationEntryLine[]) => QuotationEntryLine[],
) => void;
