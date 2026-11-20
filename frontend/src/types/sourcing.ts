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