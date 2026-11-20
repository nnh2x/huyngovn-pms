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

export type SourcingEventLine = {
  id: string;
  lineNumber: number;
  description: string;
  amount: string;
};

export type SourcingEventDetail = SourcingEventListItem & {
  lines: SourcingEventLine[];
  totalAmount: string;
};

export type QuotationComparisonRow = {
  id: string;
  documentNumber: string;
  supplierTenantId: string;
  totalAmount: string;
  priceRank: number | null;
  status: string;
};

export type QuotationComparison = {
  sourcingEventId: string;
  quotationsOpenedAt: string | null;
  lines: { id: string; lineNumber: number; description: string }[];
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
  awardedAmount: string;
};

export type SourcingAward = {
  sourcingEventId: string;
  status: string | null;
  totalAwardedAmount?: string;
  allocations: SourcingAwardAllocation[];
};