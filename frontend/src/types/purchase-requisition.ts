export type PrListBudgetStatus = "none" | "reserved" | "released";

export type PurchaseRequisitionListItem = {
  id: string;
  documentNumber: string;
  status: string;
  requisitionType: "goods" | "service" | "mixed";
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
  lineType?: "goods" | "service" | "delivery";
  deliveryLocationId?: string | null;
  deliveryLocationCode?: string | null;
  deliveryLocationName?: string | null;
  deliveryAddress?: string | null;
  deliveryAllocations?:
    | {
        deliveryLocationId: string;
        quantity: string;
        deliveryFeeAmount?: string;
        deliveryLocationCode?: string | null;
        deliveryLocationName?: string | null;
        deliveryAddress?: string | null;
      }[]
    | null;
  amount: string;
  quantity: string | null;
  unitPrice: string | null;
  budgetAccountId: string;
  itemMasterId: string | null;
  neededByDate: string | null;
  description?: string | null;
  cancelledQuantity?: string;
  cancelledAmount?: string;
  itemCode?: string | null;
  itemName?: string | null;
  uomCode?: string | null;
  originalQuantity?: string | null;
  cancelledQuantityValue?: string;
  activeQuantity?: string | null;
  allocatedQuantity?: string | null;
  orderedQuantity?: string;
  receivedQuantity?: string;
  availableQuantity?: string | null;
  originalAmount?: string;
  activeAmount?: string;
  allocatedAmount?: string;
  orderedAmount?: string;
  availableAmount?: string;
  lifecycleStatus?: string;
  procurementStatus?: string;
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
  requisitionType: "goods" | "service" | "mixed";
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
  totalAmount?: string;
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
  lifecycleStatus?: string;
  procurementStatus?: string;
  fiscalPeriod?: {
    id: string;
    code: string;
    startsOn: string;
    endsOn: string;
  } | null;
  summary?: {
    originalAmount: string;
    cancelledAmount: string;
    activeAmount: string;
    reservedBudget: string;
    committedBudget: string;
    releasedBudget: string;
    allocatedAmount: string;
    orderedAmount: string;
    procurementProgressPercent: number;
    allocationProgressPercent: number;
    currency: string;
  };
  availableActions?: Array<{
    action: string;
    enabled: boolean;
    reason?: string;
  }>;
  reservations?: Array<Record<string, unknown>>;
  attachments?: Array<Record<string, unknown>>;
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
  scope: "full" | "partial";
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
  scope?: "full" | "partial";
  items?: Array<{ lineId: string; quantity?: string }>;
  idempotencyKey?: string;
};

export type CancelPurchaseRequisitionResult = {
  purchaseRequisitionId: string;
  status: string;
  cancellationStatus: "cancelled" | "pending_approval";
  scope: string | null;
  cancellationRequestId: string | null;
  approvalInstanceId?: string | null;
  cancelledAt: string | null;
  reasonCode: string | null;
  alreadyCancelled?: boolean;
  alreadyPending?: boolean;
};

export type PrLifecycleStatus =
  | "active"
  | "pending_cancellation"
  | "partially_cancelled"
  | "fully_cancelled"
  | "closed";

export type PrProcurementStatus =
  | "not_allocated"
  | "partially_allocated"
  | "fully_allocated"
  | "partially_ordered"
  | "fully_ordered"
  | "completed";

export type PrWorkspaceActionKey =
  | "submit"
  | "withdraw_approval"
  | "revise"
  | "create_rfq"
  | "view_related_rfqs"
  | "cancel_pr"
  | "cancel_remaining"
  | "export"
  | "view_activity_history";

export type PrWorkspaceAction = {
  action: PrWorkspaceActionKey;
  enabled: boolean;
  reason?: string;
};

/** PR line enriched with backend quantity/amount tracking (workspace endpoint). */
export type PrWorkspaceLine = PurchaseRequisitionLine & {
  itemCode?: string | null;
  itemName?: string | null;
  uomCode?: string | null;
  originalQuantity?: string | null;
  cancelledQuantityValue?: string;
  activeQuantity?: string | null;
  allocatedQuantity?: string | null;
  orderedQuantity?: string;
  receivedQuantity?: string;
  availableQuantity?: string | null;
  originalAmount?: string;
  cancelledAmount?: string;
  activeAmount?: string;
  allocatedAmount?: string;
  orderedAmount?: string;
  availableAmount?: string;
  lifecycleStatus?: PrLifecycleStatus;
  procurementStatus?: PrProcurementStatus;
};

export type PrWorkspaceSummary = {
  originalAmount: string;
  cancelledAmount: string;
  activeAmount: string;
  reservedBudget: string;
  committedBudget: string;
  releasedBudget: string;
  allocatedAmount: string;
  orderedAmount: string;
  procurementProgressPercent: number;
  allocationProgressPercent: number;
  currency: string;
};

/** GET /purchase-requisitions/:id/workspace — header + tracked lines + derived statuses. */
export type PurchaseRequisitionWorkspace = Omit<
  PurchaseRequisitionDetail,
  "lines"
> & {
  lines: PrWorkspaceLine[];
  lifecycleStatus: PrLifecycleStatus;
  procurementStatus: PrProcurementStatus;
  fiscalPeriod?: {
    id: string;
    code: string;
    startsOn: string;
    endsOn: string;
  } | null;
  summary: PrWorkspaceSummary;
  availableActions: PrWorkspaceAction[];
  cancellationApprovalInstanceId?: string | null;
  cancellationSelections?: Array<{
    lineId: string;
    quantity: string | null;
  }> | null;
};

export type PrBudgetReservationRow = {
  id: string;
  purchaseRequisitionLineId: string;
  budgetAccountId: string;
  budgetLineCode: string | null;
  budgetLineName: string | null;
  costCenterId: string | null;
  costCenterName: string | null;
  fiscalPeriodId: string | null;
  fiscalPeriodCode: string | null;
  amount: string;
  committedAmount: string;
  status: string;
  releaseReason: string | null;
  releasedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PrBudgetTransaction = {
  id: string;
  eventKey: string;
  eventType: string;
  amount: string;
  allocatedDelta: string;
  committedDelta: string;
  consumedDelta: string;
  budgetAccountId: string;
  budgetLineCode: string | null;
  sourceType: string;
  sourceId: string;
  relatedDocumentNumber: string | null;
  createdByUserId: string | null;
  createdAt: string;
};

export type PrBudgetWorkspace = {
  purchaseRequisitionId: string;
  documentNumber: string;
  currency: string;
  summary: {
    reservedBudget: string;
    committedBudget: string;
    releasedBudget: string;
  };
  reservations: PrBudgetReservationRow[];
  transactions: {
    data: PrBudgetTransaction[];
    meta: { page: number; limit: number; total: number; totalPages: number };
  };
};

export type PrRelatedDocument = {
  id: string;
  documentNumber: string;
  documentType: string;
  status: string | null;
  relatedItem: string | null;
  prLineIds: string[];
  allocatedQuantity: string | null;
  documentAmount: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  href: string | null;
};

export type PrRelatedDocuments = {
  purchaseRequisitionId: string;
  documents: PrRelatedDocument[];
};

export type PrLineDetail = {
  purchaseRequisitionId: string;
  documentNumber: string;
  currency: string;
  item: PrWorkspaceLine | null;
  itemMaster: {
    id: string;
    itemCode: string;
    name: string;
    defaultUomCode: string | null;
  } | null;
  requirements: Array<{
    id: string;
    templateId: string;
    requirementLevel: string;
    buyerInstructions: string | null;
    fieldOverrides: Record<string, unknown> | null;
  }>;
  reservations: Array<{
    id: string;
    budgetAccountId: string;
    amount: string;
    committedAmount: string;
    status: string;
    releaseReason: string | null;
    releasedAt: string | null;
  }>;
  relatedRfqs: Array<{
    id: string;
    documentNumber: string;
    status: string;
    allocatedAmount: string;
    allocatedQuantity: string | null;
    href: string;
  }>;
  relatedPos: Array<{
    id: string;
    documentNumber: string | null;
    status: string | null;
    quantity: string;
    amount: string;
    href: string;
  }>;
  cancellationRecords: Array<{
    id: string;
    action: string;
    actorUserId: string | null;
    metadata: Record<string, unknown> | null;
    createdAt: string;
  }>;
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
