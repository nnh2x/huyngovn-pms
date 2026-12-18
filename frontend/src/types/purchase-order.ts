import type { SupplierPoConfirmationAction } from "./enums";

export type PurchaseOrderListItem = {
  id: string;
  documentNumber: string;
  status: string;
  approvalStatus: string;
  supplierConfirmationStatus: string;
  supplierTenantId: string;
  /** Display enrichment returned by listForEvent's detail mapping. */
  supplierName?: string | null;
  sourceType?: "rfq" | "pr";
  sourcingEventId?: string | null;
  sourcePurchaseRequisitionId?: string | null;
  poDate?: string;
  poType?: string | null;
  currency: string;
  totalAmount: string;
  issuedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PurchaseOrderLine = {
  id: string;
  lineNumber: number;
  purchaseRequisitionLineId: string;
  sourcingEventLineId: string | null;
  sourcingEventAwardLineId: string | null;
  supplierQuotationLineId: string | null;
  unitPrice: string;
  taxAmount: string;
  shippingAmount: string;
  lineTotal: string;
  quantity: string | null;
  /** Display fields enriched by the backend (item/UoM + PR reference). */
  itemCode?: string | null;
  itemName?: string | null;
  uom?: string | null;
  prNumber?: string | null;
  prLineNumber?: number | null;
  deliverySchedules?: {
    deliveryLocationId: string;
    deliveryLocationName: string | null;
    deliveryAddressSnapshot: string | null;
    scheduledQuantity: string;
    shippingAmount: string;
  }[];
};

export type PurchaseOrderDetail = {
  id: string;
  documentNumber: string;
  status: string;
  approvalStatus: string;
  supplierConfirmationStatus: string;
  supplierTenantId: string;
  /** Display fields enriched by the backend (never render raw UUIDs). */
  supplierName?: string | null;
  sourceDocumentNumber?: string | null;
  rfqNumber?: string | null;
  awardNumber?: string | null;
  sourceType?: "rfq" | "pr";
  sourcingEventId?: string | null;
  awardId?: string | null;
  sourcePurchaseRequisitionId?: string | null;
  poDate?: string;
  poType?: string | null;
  currency: string;
  totalAmount: string;
  shippingAmount: string;
  budgetCommittedAt?: string | null;
  paymentTerms: string | null;
  paymentTermsSnapshot?:
    import("./procurement-terms").PaymentTermSnapshot | null;
  deliveryTermsSnapshot?:
    import("./procurement-terms").DeliveryTermSnapshot | null;
  issuedAt: string | null;
  issuedVersionNumber: number | null;
  lines: PurchaseOrderLine[];
  createdAt: string;
  updatedAt: string;
};

export type PoChangeHistory = {
  purchaseOrderId: string;
  documentNumber: string;
  currentStatus: string;
  timeline: {
    occurredAt: string;
    kind: string;
    summary: string;
  }[];
};

export type DeliveryShipment = {
  id: string;
  status: string;
  plannedShipDate: string | null;
  carrierName: string | null;
};

export type GoodsReceipt = {
  id: string;
  documentNumber: string;
  status: string;
  postedAt: string | null;
};

export type { SupplierPoConfirmationAction };

export type PoConfirmationEvent = {
  id: string;
  eventType: string;
  message: string | null;
  proposedDeliveryDate: string | null;
  createdAt: string;
};
