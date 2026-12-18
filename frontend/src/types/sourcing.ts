import type {
  DeliveryTermSnapshot,
  DeliveryTermsSnapshotInput,
  PaymentTermsSnapshotInput,
} from "./procurement-terms";
export type SourcingEventListItem = {
  id: string;
  documentNumber: string;
  eventType: "rfq" | "rfp";
  title: string;
  status: string;
  responseDeadline: string;
  responseStartAt?: string | null;
  paymentTermsSnapshot?: PaymentTermsSnapshotInput | null;
  deliveryTermsSnapshot?: DeliveryTermsSnapshotInput | null;
  quotationsOpenedAt: string | null;
  /** Personal priority pin of the current user (list responses only). */
  pinnedByMe?: boolean;
  /** RFQ cancellation trail (present after a cancellation request). */
  previousStatus?: string | null;
  cancellationReasonCode?: string | null;
  cancellationInternalRemark?: string | null;
  cancellationSupplierMessage?: string | null;
  cancellationApprovalStatus?: string | null;
  cancellationRequestedByUserId?: string | null;
  cancellationRequestedAt?: string | null;
  cancellationApprovedByUserId?: string | null;
  cancellationApprovedAt?: string | null;
  cancelledByUserId?: string | null;
  cancelledAt?: string | null;
  /** RFQ closure trail (set once award is approved and POs cover it). */
  closedAt?: string | null;
  closedByUserId?: string | null;
  closedAwardId?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SupplierResponseStatus =
  | "pending_response"
  | "accepted"
  | "quotation_submitted"
  | "declined"
  | "expired"
  | "revoked";

export type SupplierManagementRow = {
  id: string;
  supplierTenantId: string;
  supplierCode: string;
  supplierName: string;
  taxCode: string | null;
  contactPerson: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  status: string;
  responseStatus: SupplierResponseStatus;
  hasQuotation: boolean;
  draftQuotationId?: string | null;
  invitedAt: string;
  respondedAt: string | null;
};

export type SupplierManagementSummary = {
  totalInvited: number;
  pendingResponse: number;
  quotationSubmitted: number;
  declined: number;
  accepted: number;
  expired: number;
  revoked: number;
};

export type SupplierManagement = {
  sourcingEventId: string;
  summary: SupplierManagementSummary;
  invitations: SupplierManagementRow[];
};

export type SourcingEventInvitation = {
  id: string;
  sourcingEventId: string;
  buyerSupplierRelationshipId: string;
  supplierTenantId: string;
  status: "pending" | "accepted" | "declined";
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
  status: "pending" | "accepted" | "declined";
  invitedByUserId: string;
  respondedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SupplierQuotationListItem = {
  id: string;
  documentNumber: string;
  sourcingEventId: string;
  sourcingEventDocumentNumber?: string | null;
  sourcingEventTitle?: string | null;
  sourcePrDocumentNumbers?: string[];
  paymentTermsRequired?: boolean;
  deliveryTermsRequired?: boolean;
  paymentTermsResponseStatus?: string | null;
  deliveryTermsResponseStatus?: string | null;
  supplierTenantId?: string;
  sourcingEventSupplierInvitationId?: string;
  status: "draft" | "submitted" | "withdrawn" | "closed" | "cancelled";
  totalAmount: string;
  revisionNumber: number;
  submittedAt?: string | null;
  updatedAt: string;
  /** Buyer deal decision on the submitted revision (null = not decided yet). */
  buyerDecision?: "accepted" | "rejected" | null;
  buyerDecisionNote?: string | null;
  buyerDecisionAt?: string | null;
  buyerDecisionByUserId?: string | null;
  /** Derived: 'negotiating' while a buyer negotiation round awaits
   * the supplier's revised resubmission for the current revision. */
  negotiationStatus?: "none" | "negotiating" | "negotiated" | null;
  latestNegotiationAt?: string | null;
};

export type SupplierQuotationsByEvent = {
  sourcingEventId: string;
  quotationsOpenedAt: string | null;
  quotations: SupplierQuotationDetail[];
  draftQuotations?: SupplierQuotationDetail[];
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

export type NegotiationDeliveryFeeTargetInfo = {
  deliveryLocationId: string;
  code: string | null;
  name: string | null;
  address: string;
  quantity: string;
  currentFeeAmount: string | null;
  targetFeeAmount: string;
};

/** Latest buyer negotiation round for one quoted line (target unit
 * price and/or target delivery fees), attached by the backend to
 * each quotation line detail. */
export type QuotationLatestNegotiation = {
  id: string;
  sourcingEventLineId: string;
  targetUnitPrice: string | null;
  currentUnitPrice?: string | null;
  note: string | null;
  createdByUserId: string;
  createdAt: string;
  deliveryFeeTargets: NegotiationDeliveryFeeTargetInfo[];
  supplierResponse?: NegotiationResponseInfo | null;
};

export type NegotiationResponseInfo = {
  id: string;
  acceptedTarget: boolean;
  counterUnitPrice: string | null;
  note: string | null;
  createdByUserId: string;
  createdAt: string;
  deliveryFeeTargets: {
    deliveryLocationId: string;
    code: string | null;
    name: string | null;
    address: string;
    quantity: string;
    targetFeeAmount: string | null;
    counterFeeAmount: string | null;
  }[];
};

/** One recorded buyer negotiation round plus the supplier response
 * (when already given) — the negotiation history shown on both
 * portals, oldest first. */
export type QuotationNegotiationHistoryEntry = {
  id: string;
  /** Backend-assigned round within this quotation + event line (1..n). */
  roundNumber?: number | null;
  sourcingEventLineId: string;
  targetUnitPrice: string | null;
  currentUnitPrice?: string | null;
  note: string | null;
  createdByUserId: string;
  createdAt: string;
  deliveryFeeTargets: NegotiationDeliveryFeeTargetInfo[];
  supplierResponse: NegotiationResponseInfo | null;
};

export type SupplierQuotationLineDetail = {
  id: string;
  sourcingEventLineId: string;
  unitPrice: string;
  taxAmount: string;
  lineTotal: string;
  quantity: string | null;
  description?: string | null;
  itemCode?: string | null;
  itemName?: string | null;
  neededByDate?: string | null;
  expectedDeliveryDate?: string | null;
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
  latestNegotiation?: QuotationLatestNegotiation | null;
};

export type SupplierQuotationDetail = SupplierQuotationListItem & {
  responseStartAt?: string | null;
  responseDeadline?: string | null;
  sourcingEventStatus?: string | null;
  cancelledAt?: string | null;
  cancellationSupplierMessage?: string | null;
  cancellationPendingApproval?: boolean;
  paymentTerms?: PaymentTermsSnapshotInput | null;
  deliveryTerms?: DeliveryTermsSnapshotInput | null;
  paymentTermsResponse?:
    import("./procurement-terms").PaymentTermResponse | null;
  deliveryTermsResponse?:
    import("./procurement-terms").DeliveryTermResponse | null;
  termRevisions?: import("./procurement-terms").NegotiationTermRevision[];
  currency: string;
  validityDate: string;
  leadTimeDays: number | null;
  lines: SupplierQuotationLineDetail[];
  negotiationHistory?: QuotationNegotiationHistoryEntry[];
};

export type QuoteFormContext = {
  invitationId: string;
  sourcingEventId: string;
  documentNumber: string;
  title: string;
  /** Parent RFQ lifecycle: draft/sent normally, cancelled after buyer cancellation. */
  eventStatus?: string;
  cancelledAt?: string | null;
  cancellationSupplierMessage?: string | null;
  cancellationPendingApproval?: boolean;
  responseDeadline: string;
  responseStartAt?: string | null;
  currency?: string;
  paymentTerms?: PaymentTermsSnapshotInput | null;
  deliveryTerms?: DeliveryTermsSnapshotInput | null;
  lines: {
    id: string;
    lineNumber: number;
    amount: string;
    description?: string | null;
    neededByDate?: string | null;
    quantity?: string | null;
    lineType?: string | null;
    deliveryLocation?: DeliveryLocationRef | null;
    deliveryLocations?: AllocationLocationRef[];
    deliveryTerms?: DeliveryTermsSnapshotInput | null;
    requirements?: Array<{
      rfqLineRequirementId: string;
      templateName: string | null;
      requirementLevel: string;
      buyerInstructions: string | null;
    }>;
  }[];
};

export type EligiblePrLine = {
  purchaseRequisitionId: string;
  purchaseRequisitionLineId: string;
  lineNumber: number;
  itemCode?: string | null;
  itemName?: string | null;
  description?: string | null;
  neededByDate?: string | null;
  quantity?: string | null;
  unitPrice?: string | null;
  lineType?: string | null;
  deliveryLocation?: DeliveryLocationRef | null;
  deliveryLocations?: Array<
    DeliveryLocationRef & { quantity?: string; deliveryFeeAmount?: string }
  >;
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
  deliveryTermsSnapshot?: DeliveryTermSnapshot | null;
  lineNumber?: number;
  description?: string | null;
  deliveryLocation?: DeliveryLocationRef | null;
  deliveryLocations?: Array<
    DeliveryLocationRef & { quantity?: string; deliveryFeeAmount?: string }
  >;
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
  cancelledBy?: SourcingUserSummary | null;
  cancellationRequestedBy?: SourcingUserSummary | null;
  cancellationApprovedBy?: SourcingUserSummary | null;
};

export type SourcingUserSummary = {
  id: string;
  email: string;
  role: string;
  name: string | null;
  jobTitle: string | null;
};

/** Read-only cancellation analysis returned by GET /sourcing-events/:id/cancellation-impact. */
export type CancellationImpact = {
  sourcingEventId: string;
  documentNumber: string;
  title: string;
  status: string;
  eligible: boolean;
  blockingReasons: string[];
  warnings: string[];
  relatedPrs: Array<{
    id: string;
    documentNumber: string;
    status: string;
    currency: string;
    orgUnitId: string | null;
    requestedByUserId: string | null;
    createdByUserId: string;
  }>;
  relatedPrItems: Array<{
    purchaseRequisitionId: string;
    purchaseRequisitionCode: string | null;
    purchaseRequisitionLineId: string;
    lineNumber: number | null;
    itemCode: string | null;
    itemName: string | null;
    allocatedAmount: string;
    restoredAmount: string;
    availableAmountAfter: string;
    allocatedQuantity: string | null;
    restoredQuantity: string | null;
    availableQuantityAfter: string | null;
    currency: string;
  }>;
  quantityToRestoreAmount: string;
  affectedSuppliers: Array<{
    supplierTenantId: string;
    supplierName: string | null;
    invitationId: string | null;
    invitationStatus: string | null;
    quotationDocumentNumbers: string[];
  }>;
  affectedQuotations: Array<{
    id: string;
    documentNumber: string;
    supplierTenantId: string;
    status: string;
    buyerDecision: string | null;
    negotiationStatus: string;
    revisionNumber: number;
  }>;
  affectedNegotiations: { count: number; quotationIds: string[] };
  relatedAwards: Array<{
    id: string;
    documentNumber: string;
    status: string;
    totalAwardedAmount: string;
  }>;
  relatedPOs: Array<{
    id: string;
    documentNumber: string;
    status: string;
    totalAmount: string;
  }>;
  budget: {
    currency: string;
    heldAt: string;
    currentReservedAmount: string;
    reversalAmount: string;
    restorationAmount: string;
    releaseAmount: string;
    remainingReservationAmount: string;
    restoredAllocationAmount: string;
  };
  currency: string;
  approvalRequirement: {
    required: boolean;
    workflowId: string | null;
    workflowName: string | null;
  };
  counts: {
    relatedPrs: number;
    relatedPrItems: number;
    affectedSuppliers: number;
    submittedQuotations: number;
    acceptedQuotations?: number;
    draftQuotations: number;
    negotiatingQuotations: number;
    affectedQuotations: number;
    relatedAwards: number;
    relatedPOs: number;
    activePOs: number;
  };
  cancellationApprovalStatus?: string | null;
  cancellationPending?: boolean;
  alreadyCancelled?: boolean;
};

export type CancelSourcingEventBody = {
  reasonCode: string;
  internalRemark?: string;
  supplierMessage?: string;
  idempotencyKey?: string;
};

export type CancelSourcingEventResult = {
  sourcingEventId: string;
  status: string;
  cancellationStatus: "cancelled" | "pending_approval";
  previousStatus: string | null;
  cancellationRequestId: string | null;
  approvalInstanceId?: string | null;
  cancelledAt: string | null;
  reasonCode: string | null;
  cancelledQuotations: number;
  revokedInvitations: number;
  cancelledAward: boolean;
  notifiedSuppliers: number;
  notifiedInternalUsers: number;
  alreadyCancelled?: boolean;
  alreadyPending?: boolean;
};

export type CancellationHistory = {
  sourcingEventId: string;
  cancellation: {
    status: string;
    previousStatus: string | null;
    reasonCode: string | null;
    internalRemark: string | null;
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
  };
  history: Array<{
    id: string;
    action: string;
    actorUserId: string | null;
    metadata: Record<string, unknown> | null;
    createdAt: string;
  }>;
};

export type ComparisonLineCell = {
  quotationId: string;
  supplierTenantId: string;
  unitPrice: string;
  taxAmount?: string;
  quantity?: string | null;
  lineTotal: string;
  /** Sum of this quote line's delivery fees (excluded from lineTotal). */
  shippingCost?: string;
  /** lineTotal + shippingCost. */
  evaluatedTotalCost?: string;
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
  shippingTotalAmount?: string;
  priceRank: number | null;
  status?: string;
  weightedTotal: string | null;
  leadTimeDays?: number | null;
  scoreRank?: number | null;
  revisionNumber?: number | null;
};

export type QuotationComparison = {
  sourcingEventId: string;
  quotationsOpenedAt: string | null;
  comparableTotals: boolean;
  lines: ComparisonMatrixLine[];
  quotations: QuotationComparisonRow[];
};

export type PriceTrendPoint = {
  at: string;
  kind: "quoted" | "target" | "accepted" | "counter";
  /** Explicit negotiation round assigned by the backend
   * (0 = initial quote, 1..n = negotiation rounds of this
   * quotation + event line). Null/absent = the backend did not
   * assign this point to a round; clients must not invent one. */
  roundNumber?: number | null;
  negotiationId?: string | null;
  responseId?: string | null;
  note?: string | null;
  unitPrice: string;
  shippingCost?: string;
  totalCost?: string;
  versionNumber?: number;
};

export type PriceTrendSeries = {
  quotationId: string;
  documentNumber: string;
  supplierTenantId: string;
  currency: string;
  buyerDecision?: string | null;
  status?: string;
  points: PriceTrendPoint[];
};

export type PriceTrend = {
  sourcingEventId: string;
  sourcingEventLineId: string | null;
  quantity?: string | null;
  /** True when each point's totalCost includes this event line's
   * delivery fees (unit × demanded qty + line shipping, counted once). */
  totalIncludesShipping?: boolean;
  quotationsOpenedAt: string | null;
  series: PriceTrendSeries[];
};

export type SourcingEvaluationResult = {
  quotationId: string;
  documentNumber: string;
  supplierTenantId: string;
  totalAmount: string;
  weightedTotal: string;
  scores?: Array<{
    criterionKey: string;
    score: string;
    isCompliant?: boolean | null;
  }>;
};

export type SourcingCriterionKey =
  | "price"
  | "technical_compliance"
  | "lead_time"
  | "reliability"
  | "technical_rfp";

export type SourcingEvaluationCriterion = {
  id: string;
  criterionKey: SourcingCriterionKey;
  label: string;
  weightPercent: string;
  sortOrder?: number;
};

export type QuotationCriterionScoreInput = {
  criterionKey: string;
  score: string;
  isCompliant?: boolean;
};

/** Mirror of the backend award-recommendation engine output. */
export type AwardRecommendationAlternative = {
  quotationId: string;
  quotationLineId: string;
  documentNumber: string;
  supplierTenantId: string;
  unitPrice: string;
  taxAmount: string;
  shippingCost: string;
  evaluatedTotalCost: string;
  priceRank: number | null;
  priceDifference: string | null;
  priceDifferencePercent: string | null;
  leadTimeDays: number | null;
  weightedTotal: string | null;
  eligible: boolean;
  blockingReasons: string[];
};

export type AwardItemRecommendation = {
  sourcingEventLineId: string;
  recommendedQuotationId: string | null;
  recommendedQuotationLineId: string | null;
  tiedQuotationIds: string[];
  reasons: string[];
  blockingReasons: string[];
  alternatives: AwardRecommendationAlternative[];
};

export type AwardRecommendations = {
  sourcingEventId: string;
  eventType: string;
  quotationsOpenedAt: string | null;
  recommendationMethod: string;
  comparableTotals: boolean;
  currenciesPresent: string[];
  warnings: string[];
  perItem: AwardItemRecommendation[];
  singleSupplier: {
    recommendedQuotationId: string | null;
    tiedQuotationIds: string[];
    reasons: string[];
    ranked: Array<{
      quotationId: string;
      documentNumber: string;
      supplierTenantId: string;
      totalEvaluatedCost: string;
      shippingTotalAmount: string;
      coverageCount: number;
      fullCoverage: boolean;
      leadTimeDays: number | null;
      validityDate: string | null;
      weightedTotal: string | null;
      priceRank: number | null;
      eligible: boolean;
      blockingReasons: string[];
      reasons: string[];
    }>;
  };
  bestPerItemTotalAmount: string | null;
  bestSingleTotalAmount: string | null;
  expectedPurchaseOrdersBestPerItem: number | null;
  priceScoreSuggestions: Array<{
    quotationId: string;
    suggestedPriceScore: string | null;
  }>;
};

export type AwardValidationIssue = {
  code: string;
  message: string;
  severity: "blocking" | "warning";
  sourcingEventLineId?: string;
  supplierQuotationId?: string;
};

export type AwardValidationResult = {
  isValid: boolean;
  totalAwardedAmount: string;
  expectedPurchaseOrderCount: number;
  strategy: string | null;
  recommendationMethod: string | null;
  blockingIssues: AwardValidationIssue[];
  warnings: AwardValidationIssue[];
};

export type SourcingAwardAllocation = {
  id?: string;
  estimateCurrency?: string | null;
  sourcingEventLineId: string;
  supplierQuotationId: string;
  supplierQuotationLineId: string;
  awardedAmount: string;
  selectionReason?: string | null;
  unitPriceSnapshot?: string | null;
  taxAmountSnapshot?: string | null;
  awardedQuantity?: string | null;
  leadTimeDaysSnapshot?: number | null;
  quotationRevisionNumber?: number | null;
  /** Display enrichment from the backend (PR reference, item/UoM, estimates). */
  purchaseRequisitionId?: string | null;
  prNumber?: string | null;
  prLineNumber?: number | null;
  itemCode?: string | null;
  itemName?: string | null;
  uom?: string | null;
  requestedQuantity?: string | null;
  estimatedUnitPrice?: string | null;
};

export type SourcingAward = {
  id?: string;
  snapshotVersion?: string;
  sourcingEventId: string;
  status: string | null;
  documentNumber?: string | null;
  totalAwardedAmount?: string;
  strategy?: string | null;
  recommendationMethod?: string | null;
  approvedAt?: string | null;
  approvedByUserId?: string | null;
  approvedByName?: string | null;
  allocations: SourcingAwardAllocation[];
};
