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
  cancellationApprovalStatus?: string | null;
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
  cancelledQuantity?: string;
  cancelledAmount?: string;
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
  previousStatus?: string | null;
  cancellationScope?: string | null;
  cancellationReasonCode?: string | null;
  cancellationRemark?: string | null;
  cancellationSupplierMessage?: string | null;
  cancellationApprovalStatus?: string | null;
  cancelledByUserId?: string | null;
  cancelledAt?: string | null;
};

/** Read-only cancellation analysis returned by GET /purchase-requisitions/:id/cancellation-impact. */
export type PrCancellationImpact = {
  purchaseRequisitionId: string;
  documentNumber: string;
  title: string | null;
  status: string;
  eligible: boolean;
  blockingReasons: string[];
  warnings: string[];
  requiredActions: Array<Record<string, unknown>>;
  scope: 'full' | 'partial';
  items: Array<{
    lineId: string;
    lineNumber: number;
    itemCode: string | null;
    itemName: string | null;
    requestedQuantity: string | null;
    allocatedQuantity: string | null;
    orderedQuantity: string;
    alreadyCancelledQuantity: string;
    alreadyCancelledAmount?: string;
    cancellableQuantity: string | null;
    unallocatedQuantity: string | null;
    selected: boolean;
    wholeLine: boolean;
    quantityToCancel: string | null;
    remainingQuantityAfter: string | null;
    amount: string;
    cancelAmount: string;
    reservedAmount: string;
    releaseAmount: string;
    reservationId?: string | null;
  }>;
  quantityToCancelAmount: string;
  relatedRfqs: Array<{
    id: string;
    documentNumber: string;
    status: string;
    handling: string;
    prLineIds: string[];
  }>;
  relatedAwards: Array<{
    id: string;
    documentNumber: string;
    status: string;
    sourcingEventId: string;
    totalAwardedAmount: string;
  }>;
  relatedPOs: Array<{
    id: string;
    documentNumber: string;
    status: string;
    totalAmount: string;
  }>;
  affectedSuppliers: Array<{
    supplierTenantId: string;
    supplierName: string | null;
    invitationCount: number;
  }>;
  budget: {
    currency: string;
    currentReservedAmount: string;
    releasableAmount: string;
    budgetToReleaseAmount: string;
    remainingReservedAmount: string;
  };
  currency: string;
  approvalRequirement: {
    required: boolean;
    workflowId: string | null;
    workflowName: string | null;
  };
  counts: {
    items: number;
    selectedItems: number;
    relatedRfqs: number;
    relatedPOs: number;
    activePOs: number;
    affectedSuppliers: number;
  };
  cancellationApprovalStatus?: string | null;
  cancellationPending?: boolean;
  alreadyCancelled?: boolean;
};

export type CancelPurchaseRequisitionBody = {
  reasonCode: string;
  remark?: string;
  supplierMessage?: string;
  scope?: 'full' | 'partial';
  items?: Array<{ lineId: string; quantity?: string }>;
  idempotencyKey?: string;
};

export type CancelPurchaseRequisitionResult = {
  purchaseRequisitionId: string;
  status: string;
  cancellationStatus: 'cancelled' | 'pending_approval';
  scope: string | null;
  cancellationRequestId: string | null;
  approvalInstanceId?: string | null;
  cancelledAt: string | null;
  reasonCode: string | null;
  alreadyCancelled?: boolean;
  alreadyPending?: boolean;
};

export type PrCancellationHistory = {
  purchaseRequisitionId: string;
  cancellation: {
    status: string;
    previousStatus: string | null;
    scope: string | null;
    reasonCode: string | null;
    remark: string | null;
    supplierMessage: string | null;
    requestedByUserId: string | null;
    requestedAt: string | null;
    approvedByUserId: string | null;
    approvedAt: string | null;
    cancelledByUserId: string | null;
    cancelledAt: string | null;
    approvalStatus: string | null;
    approvalInstanceId: string | null;
    requestId: string | null;
    selections: Array<{ lineId: string; quantity: string | null }> | null;
  };
  history: Array<{
    id: string;
    action: string;
    actorUserId: string | null;
    metadata: Record<string, unknown> | null;
    createdAt: string;
  }>;
};
