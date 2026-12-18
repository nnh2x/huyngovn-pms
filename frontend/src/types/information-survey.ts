export type InformationTemplateType =
  | "information_request"
  | "demand_survey"
  | "market_survey"
  | "supplier_assessment"
  | "general_survey"
  | "rfq_pr_item_requirement";

export type InformationFieldType =
  | "short_text"
  | "long_text"
  | "rich_text"
  | "number"
  | "currency"
  | "percentage"
  | "single_choice"
  | "multiple_choice"
  | "dropdown"
  | "checkbox"
  | "yes_no"
  | "date"
  | "date_range"
  | "file_upload"
  | "image_upload"
  | "rating"
  | "item_selector"
  | "supplier_selector"
  | "user_selector"
  | "department_selector"
  | "organization_unit_selector"
  | "cost_center_selector"
  | "dynamic_table"
  | "section_header"
  | "instruction_text";

export type InformationConditionOperator =
  | "equals"
  | "not_equals"
  | "contains"
  | "greater_than"
  | "greater_than_or_equal"
  | "less_than"
  | "less_than_or_equal"
  | "is_empty"
  | "is_not_empty"
  | "in"
  | "not_in";

export type InformationCondition = {
  fieldKey: string;
  operator: InformationConditionOperator;
  value?: unknown;
};
export type InformationConditionGroup = {
  logic?: "AND" | "OR";
  conditions: InformationCondition[];
};

export type InformationFieldOption = {
  value: string;
  label: string;
  score?: number;
};

export type InformationTableColumn = {
  key: string;
  label: string;
  type?:
    | "short_text"
    | "number"
    | "currency"
    | "date"
    | "single_choice"
    | "dropdown";
  required?: boolean;
  options?: InformationFieldOption[];
  placeholder?: string;
};

export type InformationFieldValidation = {
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  allowedExtensions?: string[];
  maxFileSizeMb?: number;
  maxFiles?: number;
};

export type InformationFormField = {
  key: string;
  label: string;
  type: InformationFieldType;
  description?: string;
  placeholder?: string;
  defaultValue?: unknown;
  required?: boolean;
  readonly?: boolean;
  sortOrder?: number;
  multiple?: boolean;
  options?: InformationFieldOption[];
  validation?: InformationFieldValidation;
  visibility?: InformationConditionGroup | null;
  requiredWhen?: InformationConditionGroup | null;
  scoring?: {
    mode?: "auto" | "manual" | "none";
    maxPoints?: number;
    points?: number;
    correctValues?: unknown[];
  };
  weight?: number;
  masterDataRef?:
    | "item"
    | "supplier"
    | "user"
    | "department"
    | "org_unit"
    | "cost_center"
    | null;
  semanticRole?: string | null;
  guideText?: string;
  guideAttachments?: Array<{
    storageKey: string;
    originalName: string;
    mimeType?: string;
    sizeBytes?: number;
  }>;
  columns?: InformationTableColumn[];
  minRows?: number;
  maxRows?: number;
};

export type InformationFormSection = {
  key: string;
  title: string;
  description?: string;
  sortOrder?: number;
  repeatable?: boolean;
  minRows?: number;
  maxRows?: number;
  visibility?: InformationConditionGroup | null;
  fields: InformationFormField[];
};

export type InformationFormSchema = {
  sections: InformationFormSection[];
  semanticMapping?: Record<string, string>;
  scoring?: { enabled?: boolean };
};

export type InformationTemplateVersion = {
  id: string;
  templateId: string;
  versionNumber: number;
  status: "draft" | "published" | "archived";
  schema: InformationFormSchema;
  fieldCount: number;
  publishedBy?: string | null;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  requestCount?: number;
};

export type InformationTemplate = {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  description?: string | null;
  templateType: InformationTemplateType;
  category?: string | null;
  targetType: string;
  ownerId?: string | null;
  status: "draft" | "published" | "archived";
  currentVersionId?: string | null;
  versionNumber?: number | null;
  fieldCount?: number;
  requestCount?: number;
  currentVersionStatus?: string | null;
  versions?: InformationTemplateVersion[];
  createdAt: string;
  updatedAt: string;
};

export type InformationRequestStatus =
  | "draft"
  | "open"
  | "in_progress"
  | "under_review"
  | "completed"
  | "closed"
  | "cancelled";

export type InformationRequest = {
  id: string;
  requestCode: string;
  title: string;
  requestType: InformationTemplateType;
  templateId?: string | null;
  templateVersionId: string;
  description?: string | null;
  purpose?: string | null;
  priority: string;
  ownerId: string;
  status: InformationRequestStatus;
  responseScope: string;
  startDate?: string | null;
  dueDate?: string | null;
  audience?: Array<Record<string, unknown>> | null;
  reviewerIds?: string[];
  semanticMapping?: Record<string, string> | null;
  supportingAttachments?: Array<Record<string, unknown>> | null;
  publishedAt?: string | null;
  assignmentCount?: number;
  submittedCount?: number;
  pendingCount?: number;
  responseRate?: number;
  isOverdue?: boolean;
  accessRole?: string;
  relatedItems?: InformationRequestItem[];
  targets?: InformationAssignment[];
  myAssignmentIds?: string[];
  createdAt: string;
  updatedAt: string;
};

export type InformationRequestItem = {
  id: string;
  itemId?: string | null;
  supplierId?: string | null;
  snapshot: Record<string, unknown>;
};

export type InformationAssignment = {
  id: string;
  tenantId?: string;
  requestId: string;
  targetKind: string;
  respondentUserId?: string | null;
  supplierId?: string | null;
  orgUnitId?: string | null;
  itemId?: string | null;
  scopeKey: string;
  snapshot: Record<string, unknown>;
  status: string;
  effectiveStatus?: string;
  isOverdue?: boolean;
  dueDate?: string | null;
  responseId?: string | null;
  progress: number;
  requestCode?: string | null;
  requestTitle?: string | null;
  requestType?: string | null;
  requestedBy?: string | null;
  itemLabel?: string | null;
  supplierLabel?: string | null;
  responseStatus?: string | null;
  response?: InformationResponse | null;
  createdAt: string;
};

export type InformationAttachment = {
  id: string;
  responseId: string;
  responseVersionId?: string | null;
  fieldKey?: string | null;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  version: number;
  uploadedBy: string;
  createdAt: string;
  respondentLabel?: string;
};

export type InformationResponse = {
  id: string;
  assignmentId: string;
  requestId: string;
  status: string;
  answers: Record<string, unknown>;
  currentVersionNumber: number;
  rowVersion: number;
  autoScores?: Record<string, unknown> | null;
  manualScores?: Record<string, unknown> | null;
  totalScore?: string | null;
  submittedAt?: string | null;
  submittedBy?: string | null;
};

export type InformationResponseVersion = {
  id: string;
  responseId: string;
  versionNumber: number;
  answers: Record<string, unknown>;
  scores?: Record<string, unknown> | null;
  changeReason?: string | null;
  submittedBy: string;
  submittedAt: string;
  attachments?: InformationAttachment[];
};

export type InformationComment = {
  id: string;
  fieldKey?: string | null;
  body: string;
  visibility: "internal" | "respondent";
  authorId: string;
  createdAt: string;
};

export type InformationReview = {
  id: string;
  action: string;
  overallComment?: string | null;
  fieldComments?: Array<Record<string, unknown>> | null;
  scores?: Record<string, unknown> | null;
  revisionFieldKeys?: string[] | null;
  reviewerId: string;
  createdAt: string;
};

export type MyAssignmentDetail = {
  assignment: InformationAssignment;
  request: {
    id: string;
    requestCode: string;
    title: string;
    requestType: string;
    description?: string | null;
    purpose?: string | null;
    startDate?: string | null;
    dueDate?: string | null;
    priority: string;
    status: string;
    supportingAttachments?: Array<{
      originalName: string;
      mimeType?: string;
      sizeBytes?: number;
    }>;
    ownerId?: string;
  };
  schema: InformationFormSchema;
  answers: Record<string, unknown>;
  rowVersion: number;
  responseStatus: string;
  progress: number;
  attachments: InformationAttachment[];
  feedback: {
    overallComment?: string | null;
    revisionFieldKeys: string[];
    latestReview?: InformationReview | null;
    comments: InformationComment[];
  };
  autoScores: Record<string, unknown> | null;
  manualScores: Record<string, unknown> | null;
  totalScore?: string | null;
  history: Array<{
    id: string;
    versionNumber: number;
    submittedAt: string;
    changeReason?: string | null;
  }>;
};

export type ResponseReviewDetail = {
  response: InformationResponse;
  assignment: InformationAssignment;
  request: InformationRequest;
  schema: InformationFormSchema;
  answers: Record<string, unknown>;
  version: { id: string; versionNumber: number; submittedAt: string } | null;
  attachments: InformationAttachment[];
  reviews: InformationReview[];
  comments: InformationComment[];
  autoScores: Record<string, unknown> | null;
  manualScores: Record<string, unknown> | null;
  totalScore?: string | null;
  accessRole: string;
};

export type InformationOverview = {
  totalTemplates: number;
  activeRequests: number;
  activeSurveys: number;
  totalAssignments: number;
  pendingResponses: number;
  submittedResponses: number;
  overdueResponses: number;
  completedRequests: number;
  responseRate: number;
  averageCompletionTimeHours: number | null;
  requestsByType: Array<{
    type: string;
    requests: number;
    surveys: number;
    assignments: number;
    submitted: number;
  }>;
  responsesByDepartment: Array<{
    key: string;
    assignments: number;
    submitted: number;
  }>;
  responsesBySupplier: Array<{
    key: string;
    assignments: number;
    submitted: number;
  }>;
};

export type ComparisonData = {
  request: {
    id: string;
    requestCode: string;
    title: string;
    requestType: string;
  };
  fields: Array<{
    sectionKey: string;
    sectionTitle: string;
    fieldKey: string;
    label: string;
    type: string;
    required: boolean;
  }>;
  columns: Array<{
    assignmentId: string;
    responseId: string | null;
    label: string;
    status: string;
    supplierId: string | null;
    attachmentCount: number;
    attachmentsByField: Record<string, number>;
    totalScore: string | null;
    versionNumber: number;
  }>;
  rows: Array<{
    sectionKey: string;
    fieldKey: string;
    type: string;
    cells: string[];
  }>;
};

export type DemandLine = {
  responseId: string;
  assignmentId: string;
  department: string;
  itemId: string | null;
  itemName: string | null;
  category: string | null;
  quantity: number | null;
  uom: string | null;
  currency: string | null;
  expectedDate: string | null;
  estimatedUnitPrice: number | null;
  priority: string | null;
  costCenterId: string | null;
  needsMapping: boolean;
};

export type DemandConsolidation = {
  request: { id: string; requestCode: string; title: string };
  groupBy: string;
  semanticMappingUsed: Record<string, string>;
  warnings: string[];
  totalLines: number;
  unmappedLines: number;
  rows: Array<{
    key: string;
    label: string | null;
    itemId: string | null;
    itemName: string | null;
    category: string | null;
    department: string | null;
    currency: string | null;
    uom: string | null;
    quantity: number | null;
    estimatedTotalAmount: number | null;
    expectedFrom: string | null;
    expectedTo: string | null;
    priorities: string[];
    needsMapping: boolean;
    lineCount: number;
    responseIds: string[];
    lines: DemandLine[];
  }>;
  lines: DemandLine[];
};

export type InformationExportJob = {
  id: string;
  requestId?: string | null;
  jobType: string;
  status: "queued" | "processing" | "completed" | "failed";
  progress: number;
  totalRecords: number;
  processedRecords: number;
  successCount: number;
  failedCount: number;
  errorMessage?: string | null;
  resultFileName?: string | null;
  requestedBy: string;
  startedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
};

export type DirectoryOption = {
  id: string;
  label: string;
  [k: string]: unknown;
};

export type AudienceEntryInput = {
  kind: "user" | "supplier" | "department" | "team" | "org_unit";
  id: string;
  respondentUserId?: string | null;
  itemId?: string | null;
};

export type Paginated<T> = {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};

export type RfqRequirementLevel = "required" | "optional";
export type FieldOverrides = Record<string, { required?: boolean }>;

export type PrLineRequirement = {
  id: string;
  purchaseRequisitionLineId: string;
  templateId: string;
  templateVersionId: string;
  requirementLevel: RfqRequirementLevel;
  fieldOverrides?: FieldOverrides | null;
  buyerInstructions?: string | null;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type RfqLineRequirementEntry = {
  id: string;
  rfqLineId: string;
  templateId: string;
  templateVersionId: string;
  requirementLevel: RfqRequirementLevel;
  schemaSnapshot: InformationFormSchema;
  fieldOverrides?: FieldOverrides | null;
  buyerInstructions?: string | null;
  createdAt: string;
  sources?: Array<{
    sourcePrLineId: string;
    prLineRequirementId: string | null;
    requirementLevel: string | null;
    buyerInstructions: string | null;
    fieldOverrides: FieldOverrides | null;
  }>;
  conflict?: boolean;
  conflictReason?: string | null;
};

export type EventRfqRequirementLine = {
  rfqLineId: string;
  purchaseRequisitionId?: string | null;
  purchaseRequisitionLineId?: string | null;
  requirements: RfqLineRequirementEntry[];
};

export type QuotationRequirementEntry = {
  rfqLineRequirementId: string;
  templateId: string;
  templateVersionId: string;
  templateName: string | null;
  requirementLevel: RfqRequirementLevel;
  buyerInstructions: string | null;
  schema: InformationFormSchema;
  completionStatus: "not_started" | "in_progress" | "completed" | "invalid";
  progress: number;
  responseId: string | null;
  responseVersionId: string | null;
  rowVersion?: number;
  answers: Record<string, unknown>;
  attachments: InformationAttachment[];
  documentReviewStatus:
    "not_reviewed" | "accepted" | "rejected" | "clarification_required";
};

export type QuotationRequirementsContext = {
  quotationId: string;
  quotationStatus: string;
  lines: Array<{
    quotationLineId: string;
    sourcingEventLineId: string;
    requirements: QuotationRequirementEntry[];
  }>;
};

export type RequirementComparisonRow = {
  rfqLineId: string;
  itemCode: string;
  itemName: string;
  rfqLineRequirementId: string;
  templateId: string;
  templateName: string | null;
  requirementLevel: RfqRequirementLevel;
  sectionKey: string;
  sectionTitle: string;
  fieldKey: string;
  fieldLabel: string;
  fieldType: string;
  required: boolean;
  cells: Record<
    string,
    {
      value: unknown;
      attachments: InformationAttachment[];
      completionStatus: string;
      documentReviewStatus: string;
    }
  >;
};

export type RequirementComparison = {
  eventId: string;
  suppliers: Array<{
    quotationId: string;
    supplierTenantId: string;
    supplierLabel: string;
    status: string;
  }>;
  rows: RequirementComparisonRow[];
};
