export type SourcingEventListItem = {
  id: string;
  documentNumber: string;
  eventType: 'rfq' | 'rfp';
  title: string;
  status: string;
  responseDeadline: string;
  quotationsOpenedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SourcingEventInvitation = {
  id: string;
  sourcingEventId: string;
  buyerSupplierRelationshipId: string;
  supplierTenantId: string;
  status: 'pending' | 'accepted' | 'declined';
  invitedByUserId: string;
  respondedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SourcingInvitationInboxItem = {
  id: string;
  sourcingEventId: string;
  buyerSupplierRelationshipId: string;
  supplierTenantId: string;
  status: 'pending' | 'accepted' | 'declined';
  invitedByUserId: string;
  respondedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SupplierQuotationListItem = {
  id: string;
  documentNumber: string;
  sourcingEventId: string;
  status: 'draft' | 'submitted' | 'withdrawn';
  totalAmount: string;
  revisionNumber: number;
  updatedAt: string;
};

export type DeliveryLocationRef = {
  id: string;
  code: string | null;
  name: string | null;
  address: string;
};

export type AllocationLocationRef = DeliveryLocationRef & {
  quantity: string;
  deliveryFeeAmount: string;
};

export type SupplierQuotationLineDetail = {
  id: string;
  sourcingEventLineId: string;
  unitPrice: string;
  taxAmount: string;
  lineTotal: string;
  quantity: string | null;
  description?: string | null;
  lineType?: string | null;
  deliveryLocation?: DeliveryLocationRef | null;
  deliveryLocations?: AllocationLocationRef[];
  deliveryFees?: {
    deliveryLocationId: string;
    code: string | null;
    name: string | null;
    address: string;
    quantity: string;
    feeAmount: string;
  }[];
};

export type SupplierQuotationDetail = SupplierQuotationListItem & {
  currency: string;
  validityDate: string;
  leadTimeDays: number | null;
  lines: SupplierQuotationLineDetail[];
};

export type QuoteFormContext = {
  invitationId: string;
  sourcingEventId: string;
  documentNumber: string;
  title: string;
  responseDeadline: string;
  lines: {
    id: string;
    lineNumber: number;
    amount: string;
    description?: string | null;
    lineType?: string | null;
    deliveryLocation?: DeliveryLocationRef | null;
    deliveryLocations?: AllocationLocationRef[];
  }[];
};

export type EligiblePrLine = {
  purchaseRequisitionId: string;
  purchaseRequisitionLineId: string;
  lineNumber: number;
  itemCode?: string | null;
  itemName?: string | null;
  description?: string | null;
  quantity?: string | null;
  unitPrice?: string | null;
  lineType?: string | null;
  deliveryLocation?: DeliveryLocationRef | null;
  lineAmount: string;
  sourcedAmount: string;
  remainingAmount: string;
};

export type SourcingEventLine = {
  id: string;
  /** Backend entity fields (spread by the API). lineNumber/description
   * live on the source PR line, not the event line. */
  purchaseRequisitionId?: string;
  purchaseRequisitionLineId?: string;
  lineNumber?: number;
  description?: string | null;
  amount: string;
  createdAt?: string;
};

export type SourcingEventDetail = SourcingEventListItem & {
  lines: SourcingEventLine[];
  totalAmount: string;
  createdByUserId?: string;
  /** User summary joined by the backend from `users` (+ employee profile). */
  createdBy?: {
    id: string;
    email: string;
    role: string;
    name: string | null;
    jobTitle: string | null;
  } | null;
  sourcingCriteria?: string | null;
  evaluationCriteria?: string | null;
};

export type ComparisonLineCell = {
  quotationId: string;
  supplierTenantId: string;
  unitPrice: string;
  lineTotal: string;
};

export type ComparisonMatrixLine = {
  sourcingEventLineId: string;
  eventLineAmount: string;
  lowestLineTotalQuotationId: string | null;
  cells: ComparisonLineCell[];
};

export type QuotationComparisonRow = {
  quotationId: string;
  documentNumber: string;
  supplierTenantId: string;
  currency: string;
  totalAmount: string;
  priceRank: number | null;
  status?: string;
  weightedTotal: string | null;
};

export type QuotationComparison = {
  sourcingEventId: string;
  quotationsOpenedAt: string | null;
  comparableTotals: boolean;
  lines: ComparisonMatrixLine[];
  quotations: QuotationComparisonRow[];
};

export type SourcingEvaluationResult = {
  quotationId: string;
  documentNumber: string;
  supplierTenantId: string;
  totalAmount: string;
  weightedTotal: string;
};

export type SourcingAwardAllocation = {
  sourcingEventLineId: string;
  supplierQuotationId: string;
  supplierQuotationLineId: string;
  awardedAmount: string;
};

export type SourcingAward = {
  sourcingEventId: string;
  status: string | null;
  totalAwardedAmount?: string;
  allocations: SourcingAwardAllocation[];
};