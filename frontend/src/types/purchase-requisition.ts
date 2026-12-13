export type PrListBudgetStatus = 'none' | 'reserved' | 'released';

export type PurchaseRequisitionListItem = {
  id: string;
  documentNumber: string;
  status: string;
  requisitionType: 'goods' | 'service' | 'mixed';
  fiscalPeriodId: string;
  orgUnitId?: string | null;
  requestedByUserId?: string | null;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
  totalAmount: string;
  budgetStatus: PrListBudgetStatus;
  /** Distinct catalog items on the PR lines (code + name), in line order. */
  items?: { itemCode: string; name: string }[];
};

export type Paginated<T> = {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};

export type PurchaseRequisitionLine = {
  id: string;
  lineNumber: number;
  lineType?: 'goods' | 'service' | 'delivery';
  deliveryLocationId?: string | null;
  deliveryLocationCode?: string | null;
  deliveryLocationName?: string | null;
  deliveryAddress?: string | null;
  deliveryAllocations?: { deliveryLocationId: string; quantity: string; deliveryFeeAmount?: string; deliveryLocationCode?: string | null; deliveryLocationName?: string | null; deliveryAddress?: string | null }[] | null;
  amount: string;
  quantity: string | null;
  unitPrice: string | null;
  budgetAccountId: string;
  itemMasterId: string | null;
  neededByDate: string | null;
  description?: string | null;
};

export type QuotationExchangeRate = {
  currency: string;
  baseCurrency: string;
  rate: string | null;
  rateDate: string | null;
  source: string | null;
};

export type PurchaseRequisitionDetail = {
  id: string;
  documentNumber: string;
  status: string;
  requisitionType: 'goods' | 'service' | 'mixed';
  createdByUserId: string;
  requestedByUserId?: string | null;
  currency: string;
  quotationCurrencies?: string[] | null;
  quotationExchangeRates?: QuotationExchangeRate[] | null;
  baseCurrency: string;
  title: string | null;
  orgUnitId: string | null;
  requireDelivery?: boolean;
  deliveryLocationId?: string | null;
  neededByDate: string | null;
  expiresAt: string | null;
  notes: string | null;
  approvalStatus: string;
  revisionNumber: number;
  createdAt: string;
  updatedAt: string;
  lines: PurchaseRequisitionLine[];
};
