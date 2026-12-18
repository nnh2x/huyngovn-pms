import { useMemo } from "react";
import { baseApi, settle } from "./baseApi";
import { http } from "./client";
import { useAppDispatch } from "../store/hooks";
import type {
  ComparisonData,
  DemandConsolidation,
  DirectoryOption,
  EventRfqRequirementLine,
  InformationAssignment,
  InformationAttachment,
  InformationExportJob,
  InformationFormSchema,
  InformationOverview,
  InformationRequest,
  InformationResponseVersion,
  InformationTemplate,
  InformationTemplateType,
  InformationTemplateVersion,
  MyAssignmentDetail,
  Paginated,
  PrLineRequirement,
  QuotationRequirementsContext,
  RequirementComparison,
  ResponseReviewDetail,
  RfqRequirementLevel,
  FieldOverrides,
} from "../types/information-survey";

const BASE = "/information-survey";

export type CreateTemplateBody = {
  code: string;
  name: string;
  description?: string;
  templateType: InformationTemplateType;
  category?: string;
  targetType?: string;
  ownerId?: string;
  schema: InformationFormSchema;
};

export type CreateRequestBody = {
  code?: string;
  title: string;
  requestType: InformationTemplateType;
  templateVersionId: string;
  description?: string;
  purpose?: string;
  priority?: string;
  ownerId?: string;
  startDate?: string;
  dueDate?: string;
  responseScope?: string;
  audience?: Array<Record<string, unknown>>;
  users?: unknown[];
  suppliers?: unknown[];
  departments?: unknown[];
  teams?: unknown[];
  orgUnits?: unknown[];
  reviewers?: string[];
  relatedItems?: Array<Record<string, unknown>>;
  relatedSuppliers?: string[];
  relatedDepartments?: string[];
  relatedCostCenters?: string[];
  supportingAttachments?: Array<Record<string, unknown>>;
  reminderConfig?: Record<string, unknown>;
  semanticMapping?: Record<string, string>;
};

type ListParams = {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  templateType?: string;
  requestType?: string;
  priority?: string;
  ownerId?: string;
  mine?: string;
  group?: string;
  requestId?: string;
  from?: string;
  to?: string;
  type?: string;
};

const informationSurveyApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // Templates
    listInformationTemplates: build.query<
      Paginated<InformationTemplate>,
      ListParams
    >({
      query: (params) => ({ url: `${BASE}/templates`, params }),
      providesTags: [{ type: "InformationTemplate", id: "LIST" }],
    }),
    getInformationTemplate: build.query<InformationTemplate, string>({
      query: (id) => ({ url: `${BASE}/templates/${id}` }),
      providesTags: (_r, _e, id) => [{ type: "InformationTemplate", id }],
    }),
    createInformationTemplate: build.mutation<
      InformationTemplate,
      CreateTemplateBody
    >({
      query: (body) => ({ url: `${BASE}/templates`, method: "POST", body }),
      invalidatesTags: [{ type: "InformationTemplate", id: "LIST" }],
    }),
    updateInformationTemplateVersion: build.mutation<
      InformationTemplateVersion,
      { templateId: string; versionId: string; schema: InformationFormSchema }
    >({
      query: ({ templateId, versionId, schema }) => ({
        url: `${BASE}/templates/${templateId}/versions/${versionId}`,
        method: "PATCH",
        body: { schema },
      }),
      invalidatesTags: (_r, _e, a) => [
        { type: "InformationTemplate", id: a.templateId },
        { type: "InformationTemplate", id: "LIST" },
      ],
    }),
    publishInformationTemplateVersion: build.mutation<
      InformationTemplateVersion,
      { templateId: string; versionId: string }
    >({
      query: ({ templateId, versionId }) => ({
        url: `${BASE}/templates/${templateId}/versions/${versionId}/publish`,
        method: "POST",
      }),
      invalidatesTags: (_r, _e, a) => [
        { type: "InformationTemplate", id: a.templateId },
        { type: "InformationTemplate", id: "LIST" },
      ],
    }),
    createInformationTemplateVersion: build.mutation<
      InformationTemplateVersion,
      { templateId: string; fromVersionId?: string }
    >({
      query: ({ templateId, fromVersionId }) => ({
        url: `${BASE}/templates/${templateId}/new-version`,
        method: "POST",
        body: { fromVersionId },
      }),
      invalidatesTags: (_r, _e, a) => [
        { type: "InformationTemplate", id: a.templateId },
      ],
    }),
    cloneInformationTemplate: build.mutation<
      InformationTemplate,
      { id: string; code?: string; name?: string }
    >({
      query: ({ id, ...body }) => ({
        url: `${BASE}/templates/${id}/clone`,
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "InformationTemplate", id: "LIST" }],
    }),
    archiveInformationTemplate: build.mutation<InformationTemplate, string>({
      query: (id) => ({
        url: `${BASE}/templates/${id}/archive`,
        method: "POST",
      }),
      invalidatesTags: (_r, _e, id) => [
        { type: "InformationTemplate", id },
        { type: "InformationTemplate", id: "LIST" },
      ],
    }),
    // Requests
    listInformationRequests: build.query<
      Paginated<InformationRequest>,
      ListParams
    >({
      query: (params) => ({ url: `${BASE}/requests`, params }),
      providesTags: [{ type: "InformationRequest", id: "LIST" }],
    }),
    getInformationRequest: build.query<InformationRequest, string>({
      query: (id) => ({ url: `${BASE}/requests/${id}` }),
      providesTags: (_r, _e, id) => [{ type: "InformationRequest", id }],
    }),
    createInformationRequest: build.mutation<
      InformationRequest,
      CreateRequestBody
    >({
      query: (body) => ({ url: `${BASE}/requests`, method: "POST", body }),
      invalidatesTags: [{ type: "InformationRequest", id: "LIST" }],
    }),
    previewRequestRecipients: build.mutation<
      {
        count: number;
        recipients: Array<{
          label: string;
          targetKind: string;
          snapshot: Record<string, unknown>;
        }>;
      },
      CreateRequestBody
    >({
      query: (body) => ({
        url: `${BASE}/requests/preview-recipients`,
        method: "POST",
        body,
      }),
      invalidatesTags: [],
    }),
    updateInformationRequest: build.mutation<
      InformationRequest,
      { id: string; body: Record<string, unknown> }
    >({
      query: ({ id, body }) => ({
        url: `${BASE}/requests/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (_r, _e, a) => [
        { type: "InformationRequest", id: a.id },
        { type: "InformationRequest", id: "LIST" },
      ],
    }),
    informationRequestAction: build.mutation<
      unknown,
      {
        id: string;
        action: "publish" | "duplicate" | "cancel" | "close";
        body?: Record<string, unknown>;
      }
    >({
      query: ({ id, action, body }) => ({
        url: `${BASE}/requests/${id}/${action}`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_r, _e, a) => [
        { type: "InformationRequest", id: a.id },
        { type: "InformationRequest", id: "LIST" },
        { type: "InformationAssignment", id: "LIST" },
      ],
    }),
    extendInformationRequestDeadline: build.mutation<
      unknown,
      { id: string; dueDate: string }
    >({
      query: ({ id, dueDate }) => ({
        url: `${BASE}/requests/${id}/extend-deadline`,
        method: "POST",
        body: { dueDate },
      }),
      invalidatesTags: (_r, _e, a) => [
        { type: "InformationRequest", id: a.id },
      ],
    }),
    remindInformationRequest: build.mutation<
      { notifiedUsers: number },
      { id: string; assignmentIds?: string[] }
    >({
      query: ({ id, assignmentIds }) => ({
        url: `${BASE}/requests/${id}/remind`,
        method: "POST",
        body: { assignmentIds },
      }),
      invalidatesTags: (_r, _e, a) => [
        { type: "InformationRequest", id: a.id },
      ],
    }),
    addInformationRequestRecipients: build.mutation<
      { added: number },
      { id: string; body: Record<string, unknown> }
    >({
      query: ({ id, body }) => ({
        url: `${BASE}/requests/${id}/recipients`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_r, _e, a) => [
        { type: "InformationRequest", id: a.id },
        { type: "InformationAssignment", id: "LIST" },
      ],
    }),
    convertInformationRequest: build.mutation<
      { alreadyRecorded: boolean; message: string },
      { id: string; targetKind: string; note?: string }
    >({
      query: ({ id, ...body }) => ({
        url: `${BASE}/requests/${id}/convert`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_r, _e, a) => [
        { type: "InformationRequest", id: a.id },
      ],
    }),
    listInformationRequestLinks: build.query<
      Array<Record<string, unknown>>,
      string
    >({
      query: (id) => ({ url: `${BASE}/requests/${id}/links` }),
      providesTags: (_r, _e, id) => [{ type: "InformationRequest", id }],
    }),
    listRequestAssignments: build.query<
      Paginated<InformationAssignment>,
      { id: string; page?: number; limit?: number; status?: string }
    >({
      query: ({ id, ...params }) => ({
        url: `${BASE}/requests/${id}/assignments`,
        params,
      }),
      providesTags: (_r, _e, a) => [
        { type: "InformationAssignment", id: a.id },
      ],
    }),
    listRequestAttachments: build.query<InformationAttachment[], string>({
      query: (id) => ({ url: `${BASE}/requests/${id}/attachments` }),
      providesTags: (_r, _e, id) => [{ type: "InformationRequest", id }],
    }),
    getRequestActivity: build.query<Array<Record<string, unknown>>, string>({
      query: (id) => ({ url: `${BASE}/requests/${id}/activity` }),
      providesTags: (_r, _e, id) => [{ type: "InformationRequest", id }],
    }),
    // My assignments / responses
    listMyAssignments: build.query<
      Paginated<InformationAssignment>,
      ListParams
    >({
      query: (params) => ({ url: `${BASE}/my-assignments`, params }),
      providesTags: [{ type: "InformationAssignment", id: "LIST" }],
    }),
    getMyAssignmentCounts: build.query<Record<string, number>, void>({
      query: () => ({ url: `${BASE}/my-assignments/counts` }),
      providesTags: [{ type: "InformationAssignment", id: "LIST" }],
    }),
    getMyAssignment: build.query<MyAssignmentDetail, string>({
      query: (id) => ({ url: `${BASE}/my-assignments/${id}` }),
      providesTags: (_r, _e, id) => [{ type: "InformationAssignment", id }],
    }),
    saveInformationDraft: build.mutation<
      { rowVersion: number; progress: number },
      {
        id: string;
        answers: Record<string, unknown>;
        expectedRowVersion?: number;
      }
    >({
      query: ({ id, ...body }) => ({
        url: `${BASE}/my-assignments/${id}/draft`,
        method: "PUT",
        body,
      }),
      invalidatesTags: [],
    }),
    submitInformationResponse: build.mutation<
      unknown,
      {
        id: string;
        answers: Record<string, unknown>;
        expectedRowVersion?: number;
        changeReason?: string;
      }
    >({
      query: ({ id, ...body }) => ({
        url: `${BASE}/my-assignments/${id}/submit`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_r, _e, a) => [
        { type: "InformationAssignment", id: a.id },
        { type: "InformationAssignment", id: "LIST" },
        { type: "InformationRequest", id: "LIST" },
      ],
    }),
    getMyAssignmentHistory: build.query<
      { versions: InformationResponseVersion[] },
      string
    >({
      query: (id) => ({ url: `${BASE}/my-assignments/${id}/history` }),
      providesTags: (_r, _e, id) => [{ type: "InformationAssignment", id }],
    }),
    removeInformationAttachment: build.mutation<unknown, string>({
      query: (attachmentId) => ({
        url: `${BASE}/attachments/${attachmentId}`,
        method: "DELETE",
      }),
      invalidatesTags: [{ type: "InformationAssignment", id: "LIST" }],
    }),
    getResponseForReview: build.query<ResponseReviewDetail, string>({
      query: (responseId) => ({ url: `${BASE}/responses/${responseId}` }),
      providesTags: (_r, _e, _id) => [
        { type: "InformationAssignment", id: "LIST" },
      ],
    }),
    reviewInformationResponse: build.mutation<
      unknown,
      { responseId: string; body: Record<string, unknown> }
    >({
      query: ({ responseId, body }) => ({
        url: `${BASE}/responses/${responseId}/review`,
        method: "POST",
        body,
      }),
      invalidatesTags: [
        { type: "InformationAssignment", id: "LIST" },
        { type: "InformationRequest", id: "LIST" },
      ],
    }),
    addInformationComment: build.mutation<
      unknown,
      { responseId: string; body: Record<string, unknown> }
    >({
      query: ({ responseId, body }) => ({
        url: `${BASE}/responses/${responseId}/comments`,
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "InformationAssignment", id: "LIST" }],
    }),
    // Analytics + exports + directory + AI
    getInformationOverview: build.query<InformationOverview, ListParams>({
      query: (params) => ({ url: `${BASE}/analytics/overview`, params }),
      providesTags: [{ type: "InformationRequest", id: "LIST" }],
    }),
    getInformationComparison: build.query<
      ComparisonData,
      { id: string; supplierIds?: string }
    >({
      query: ({ id, supplierIds }) => ({
        url: `${BASE}/requests/${id}/comparison`,
        params: supplierIds ? { supplierIds } : undefined,
      }),
      providesTags: (_r, _e, a) => [{ type: "InformationRequest", id: a.id }],
    }),
    getDemandConsolidation: build.query<
      DemandConsolidation,
      { id: string; groupBy?: string }
    >({
      query: ({ id, groupBy }) => ({
        url: `${BASE}/requests/${id}/demand-consolidation`,
        params: groupBy ? { groupBy } : undefined,
      }),
      providesTags: (_r, _e, a) => [{ type: "InformationRequest", id: a.id }],
    }),
    createInformationExportJob: build.mutation<
      InformationExportJob,
      {
        id: string;
        kind: string;
        responseId?: string;
        params?: Record<string, unknown>;
      }
    >({
      query: ({ id, ...body }) => ({
        url: `${BASE}/requests/${id}/exports`,
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "InformationExportJob", id: "LIST" }],
    }),
    listInformationExportJobs: build.query<
      Paginated<InformationExportJob>,
      ListParams
    >({
      query: (params) => ({ url: `${BASE}/exports`, params }),
      providesTags: [{ type: "InformationExportJob", id: "LIST" }],
    }),
    getInformationExportJob: build.query<InformationExportJob, string>({
      query: (id) => ({ url: `${BASE}/exports/${id}` }),
      providesTags: (_r, _e, id) => [{ type: "InformationExportJob", id }],
    }),
    retryInformationExportJob: build.mutation<InformationExportJob, string>({
      query: (id) => ({ url: `${BASE}/exports/${id}/retry`, method: "POST" }),
      invalidatesTags: (_r, _e, id) => [
        { type: "InformationExportJob", id },
        { type: "InformationExportJob", id: "LIST" },
      ],
    }),
    listDirectory: build.query<
      Paginated<DirectoryOption>,
      {
        kind: string;
        page?: number;
        limit?: number;
        search?: string;
        type?: string;
      }
    >({
      query: ({ kind, ...params }) => ({
        url: `${BASE}/directory/${kind}`,
        params,
      }),
      providesTags: [],
    }),
    suggestInformationTemplate: build.mutation<
      {
        schema: InformationFormSchema;
        suggestedName: string;
        templateType: InformationTemplateType;
        notes: string[];
      },
      { prompt: string; templateType?: InformationTemplateType }
    >({
      query: (body) => ({
        url: `${BASE}/ai/template-suggestion`,
        method: "POST",
        body,
      }),
      invalidatesTags: [],
    }),
    // RFQ PR-item requirements
    listPrLineRequirements: build.query<PrLineRequirement[], string>({
      query: (lineId) => ({
        url: `${BASE}/purchase-requisition-lines/${lineId}/rfq-requirements`,
      }),
      providesTags: [{ type: "RfqRequirement", id: "LIST" }],
    }),
    listPrRequirements: build.query<
      Array<{
        purchaseRequisitionLineId: string;
        lineNumber: number;
        itemMasterId: string | null;
        requirements: PrLineRequirement[];
      }>,
      string
    >({
      query: (prId) => ({
        url: `${BASE}/purchase-requisitions/${prId}/rfq-requirements`,
      }),
      providesTags: [{ type: "RfqRequirement", id: "LIST" }],
    }),
    upsertPrRequirement: build.mutation<
      PrLineRequirement,
      {
        lineId: string;
        body: {
          templateId?: string;
          templateVersionId: string;
          requirementLevel: RfqRequirementLevel;
          buyerInstructions?: string;
          fieldOverrides?: FieldOverrides;
          displayOrder?: number;
        };
      }
    >({
      query: ({ lineId, body }) => ({
        url: `${BASE}/purchase-requisition-lines/${lineId}/rfq-requirements`,
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "RfqRequirement", id: "LIST" }],
    }),
    removePrRequirement: build.mutation<
      unknown,
      { lineId: string; reqId: string }
    >({
      query: ({ lineId, reqId }) => ({
        url: `${BASE}/purchase-requisition-lines/${lineId}/rfq-requirements/${reqId}`,
        method: "DELETE",
      }),
      invalidatesTags: [{ type: "RfqRequirement", id: "LIST" }],
    }),
    applyPrRequirements: build.mutation<
      {
        appliedCount: number;
        failed: Array<{ purchaseRequisitionLineId: string; message: string }>;
      },
      {
        purchaseRequisitionLineIds: string[];
        templateVersionId: string;
        requirementLevel: RfqRequirementLevel;
        buyerInstructions?: string;
        fieldOverrides?: FieldOverrides;
      }
    >({
      query: (body) => ({
        url: `${BASE}/purchase-requisition-lines/rfq-requirements/apply-multiple`,
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "RfqRequirement", id: "LIST" }],
    }),
    copyPrRequirements: build.mutation<
      { copied: number; skipped: number },
      {
        fromPurchaseRequisitionLineId: string;
        toPurchaseRequisitionLineIds: string[];
      }
    >({
      query: (body) => ({
        url: `${BASE}/purchase-requisition-lines/rfq-requirements/copy`,
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "RfqRequirement", id: "LIST" }],
    }),
    listEventRfqRequirements: build.query<EventRfqRequirementLine[], string>({
      query: (eventId) => ({
        url: `${BASE}/sourcing-events/${eventId}/rfq-requirements`,
      }),
      providesTags: [{ type: "RfqRequirement", id: "LIST" }],
    }),
    getQuotationRequirements: build.query<QuotationRequirementsContext, string>(
      {
        query: (quotationId) => ({
          url: `${BASE}/supplier-quotations/${quotationId}/rfq-requirements`,
        }),
        providesTags: (_r, _e, id) => [{ type: "RfqRequirement", id }],
      },
    ),
    saveQuotationRequirementDraft: build.mutation<
      {
        responseId: string;
        rowVersion: number;
        completionStatus: string;
        progress: number;
      },
      {
        quotationId: string;
        reqId: string;
        answers: Record<string, unknown>;
        expectedRowVersion?: number;
      }
    >({
      query: ({ quotationId, reqId, ...body }) => ({
        url: `${BASE}/supplier-quotations/${quotationId}/rfq-requirements/${reqId}/draft`,
        method: "POST",
        body,
      }),
      invalidatesTags: [],
    }),
    removeQuotationRequirementAttachment: build.mutation<
      unknown,
      { quotationId: string; reqId: string; attachmentId: string }
    >({
      query: ({ quotationId, reqId, attachmentId }) => ({
        url: `${BASE}/supplier-quotations/${quotationId}/rfq-requirements/${reqId}/attachments/${attachmentId}`,
        method: "DELETE",
      }),
      invalidatesTags: [],
    }),
    setRequirementDocumentReview: build.mutation<
      unknown,
      { quotationId: string; reqId: string; status: string }
    >({
      query: ({ quotationId, reqId, status }) => ({
        url: `${BASE}/supplier-quotations/${quotationId}/rfq-requirements/${reqId}/document-review`,
        method: "PATCH",
        body: { status },
      }),
      invalidatesTags: (_r, _e, a) => [
        { type: "RfqRequirement", id: a.quotationId },
      ],
    }),
    getRequirementComparison: build.query<
      RequirementComparison,
      {
        eventId: string;
        rfqLineId?: string;
        quotationIds?: string;
        templateId?: string;
        status?: string;
      }
    >({
      query: ({ eventId, ...params }) => ({
        url: `${BASE}/sourcing-events/${eventId}/rfq-requirement-comparison`,
        params,
      }),
      providesTags: (_r, _e, a) => [{ type: "RfqRequirement", id: a.eventId }],
    }),
  }),
});

export async function uploadInformationAttachment(
  assignmentId: string,
  fieldKey: string,
  file: File,
): Promise<InformationAttachment> {
  const form = new FormData();
  form.append("file", file);
  form.append("fieldKey", fieldKey);
  // NOTE: do not set Content-Type manually — the browser must add the
  // multipart boundary, otherwise the backend rejects with
  // "Multipart: Boundary not found" (verified end-to-end).
  const res = await http.post<InformationAttachment>(
    `${BASE}/my-assignments/${assignmentId}/attachments`,
    form,
  );
  return res.data;
}

export type SupportingAttachmentUpload = {
  storageKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
};

/** Uploads a request-level supporting file (before the request exists). */
export async function uploadSupportingAttachment(
  file: File,
): Promise<SupportingAttachmentUpload> {
  const form = new FormData();
  form.append("file", file);
  // No manual Content-Type: the browser must add the multipart boundary.
  const res = await http.post<SupportingAttachmentUpload>(
    `${BASE}/request-attachments/upload`,
    form,
  );
  return res.data;
}

export async function uploadQuotationRequirementAttachment(
  quotationId: string,
  reqId: string,
  fieldKey: string,
  file: File,
): Promise<InformationAttachment> {
  const form = new FormData();
  form.append("file", file);
  form.append("fieldKey", fieldKey);
  // No manual Content-Type: the browser must add the multipart boundary.
  const res = await http.post<InformationAttachment>(
    `${BASE}/supplier-quotations/${quotationId}/rfq-requirements/${reqId}/attachments`,
    form,
  );
  return res.data;
}

export async function downloadInformationFile(
  url: string,
  filename: string,
): Promise<void> {
  const res = await http.get<Blob>(url, { responseType: "blob" });
  const objectUrl = URL.createObjectURL(res.data);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}

export function useInformationSurveyApi() {
  const dispatch = useAppDispatch();
  return useMemo(() => {
    const ep = informationSurveyApi.endpoints;
    return {
      listTemplates: (p: ListParams) =>
        settle(dispatch(ep.listInformationTemplates.initiate(p))),
      getTemplate: (id: string) =>
        settle(dispatch(ep.getInformationTemplate.initiate(id))),
      createTemplate: (b: CreateTemplateBody) =>
        settle(dispatch(ep.createInformationTemplate.initiate(b))),
      updateTemplateVersion: (a: {
        templateId: string;
        versionId: string;
        schema: InformationFormSchema;
      }) => settle(dispatch(ep.updateInformationTemplateVersion.initiate(a))),
      publishTemplateVersion: (a: { templateId: string; versionId: string }) =>
        settle(dispatch(ep.publishInformationTemplateVersion.initiate(a))),
      createTemplateVersion: (a: {
        templateId: string;
        fromVersionId?: string;
      }) => settle(dispatch(ep.createInformationTemplateVersion.initiate(a))),
      cloneTemplate: (a: { id: string; code?: string; name?: string }) =>
        settle(dispatch(ep.cloneInformationTemplate.initiate(a))),
      archiveTemplate: (id: string) =>
        settle(dispatch(ep.archiveInformationTemplate.initiate(id))),
      listRequests: (p: ListParams) =>
        settle(dispatch(ep.listInformationRequests.initiate(p))),
      getRequest: (id: string) =>
        settle(dispatch(ep.getInformationRequest.initiate(id))),
      createRequest: (b: CreateRequestBody) =>
        settle(dispatch(ep.createInformationRequest.initiate(b))),
      previewRecipients: (b: CreateRequestBody) =>
        settle(dispatch(ep.previewRequestRecipients.initiate(b))),
      updateRequest: (a: { id: string; body: Record<string, unknown> }) =>
        settle(dispatch(ep.updateInformationRequest.initiate(a))),
      requestAction: (a: {
        id: string;
        action: "publish" | "duplicate" | "cancel" | "close";
      }) => settle(dispatch(ep.informationRequestAction.initiate(a))),
      extendDeadline: (a: { id: string; dueDate: string }) =>
        settle(dispatch(ep.extendInformationRequestDeadline.initiate(a))),
      remind: (a: { id: string; assignmentIds?: string[] }) =>
        settle(dispatch(ep.remindInformationRequest.initiate(a))),
      addRecipients: (a: { id: string; body: Record<string, unknown> }) =>
        settle(dispatch(ep.addInformationRequestRecipients.initiate(a))),
      convertRequest: (a: { id: string; targetKind: string; note?: string }) =>
        settle(dispatch(ep.convertInformationRequest.initiate(a))),
      listLinks: (id: string) =>
        settle(dispatch(ep.listInformationRequestLinks.initiate(id))),
      listRequestAssignments: (a: {
        id: string;
        page?: number;
        limit?: number;
        status?: string;
      }) => settle(dispatch(ep.listRequestAssignments.initiate(a))),
      listRequestAttachments: (id: string) =>
        settle(dispatch(ep.listRequestAttachments.initiate(id))),
      getRequestActivity: (id: string) =>
        settle(dispatch(ep.getRequestActivity.initiate(id))),
      listMyAssignments: (p: ListParams) =>
        settle(dispatch(ep.listMyAssignments.initiate(p))),
      getMyAssignmentCounts: () =>
        settle(dispatch(ep.getMyAssignmentCounts.initiate())),
      getMyAssignment: (id: string) =>
        settle(dispatch(ep.getMyAssignment.initiate(id))),
      saveDraft: (a: {
        id: string;
        answers: Record<string, unknown>;
        expectedRowVersion?: number;
      }) => settle(dispatch(ep.saveInformationDraft.initiate(a))),
      submitResponse: (a: {
        id: string;
        answers: Record<string, unknown>;
        expectedRowVersion?: number;
        changeReason?: string;
      }) => settle(dispatch(ep.submitInformationResponse.initiate(a))),
      getMyAssignmentHistory: (id: string) =>
        settle(dispatch(ep.getMyAssignmentHistory.initiate(id))),
      removeAttachment: (attachmentId: string) =>
        settle(dispatch(ep.removeInformationAttachment.initiate(attachmentId))),
      getResponseForReview: (id: string) =>
        settle(dispatch(ep.getResponseForReview.initiate(id))),
      reviewResponse: (a: {
        responseId: string;
        body: Record<string, unknown>;
      }) => settle(dispatch(ep.reviewInformationResponse.initiate(a))),
      addComment: (a: { responseId: string; body: Record<string, unknown> }) =>
        settle(dispatch(ep.addInformationComment.initiate(a))),
      getOverview: (p: ListParams) =>
        settle(dispatch(ep.getInformationOverview.initiate(p))),
      getComparison: (a: { id: string; supplierIds?: string }) =>
        settle(dispatch(ep.getInformationComparison.initiate(a))),
      getDemandConsolidation: (a: { id: string; groupBy?: string }) =>
        settle(dispatch(ep.getDemandConsolidation.initiate(a))),
      createExportJob: (a: {
        id: string;
        kind: string;
        responseId?: string;
        params?: Record<string, unknown>;
      }) => settle(dispatch(ep.createInformationExportJob.initiate(a))),
      listExportJobs: (p: ListParams) =>
        settle(dispatch(ep.listInformationExportJobs.initiate(p))),
      getExportJob: (id: string) =>
        settle(dispatch(ep.getInformationExportJob.initiate(id))),
      retryExportJob: (id: string) =>
        settle(dispatch(ep.retryInformationExportJob.initiate(id))),
      listDirectory: (a: {
        kind: string;
        page?: number;
        limit?: number;
        search?: string;
        type?: string;
      }) => settle(dispatch(ep.listDirectory.initiate(a))),
      suggestTemplate: (a: {
        prompt: string;
        templateType?: InformationTemplateType;
      }) => settle(dispatch(ep.suggestInformationTemplate.initiate(a))),
      listPrLineRequirements: (lineId: string) =>
        settle(dispatch(ep.listPrLineRequirements.initiate(lineId))),
      listPrRequirements: (prId: string) =>
        settle(dispatch(ep.listPrRequirements.initiate(prId))),
      upsertPrRequirement: (a: {
        lineId: string;
        body: {
          templateId?: string;
          templateVersionId: string;
          requirementLevel: RfqRequirementLevel;
          buyerInstructions?: string;
          fieldOverrides?: FieldOverrides;
          displayOrder?: number;
        };
      }) => settle(dispatch(ep.upsertPrRequirement.initiate(a))),
      removePrRequirement: (a: { lineId: string; reqId: string }) =>
        settle(dispatch(ep.removePrRequirement.initiate(a))),
      applyPrRequirements: (a: {
        purchaseRequisitionLineIds: string[];
        templateVersionId: string;
        requirementLevel: RfqRequirementLevel;
        buyerInstructions?: string;
        fieldOverrides?: FieldOverrides;
      }) => settle(dispatch(ep.applyPrRequirements.initiate(a))),
      copyPrRequirements: (a: {
        fromPurchaseRequisitionLineId: string;
        toPurchaseRequisitionLineIds: string[];
      }) => settle(dispatch(ep.copyPrRequirements.initiate(a))),
      listEventRfqRequirements: (eventId: string) =>
        settle(dispatch(ep.listEventRfqRequirements.initiate(eventId))),
      getQuotationRequirements: (quotationId: string) =>
        settle(dispatch(ep.getQuotationRequirements.initiate(quotationId))),
      saveQuotationRequirementDraft: (a: {
        quotationId: string;
        reqId: string;
        answers: Record<string, unknown>;
        expectedRowVersion?: number;
      }) => settle(dispatch(ep.saveQuotationRequirementDraft.initiate(a))),
      removeQuotationRequirementAttachment: (a: {
        quotationId: string;
        reqId: string;
        attachmentId: string;
      }) =>
        settle(dispatch(ep.removeQuotationRequirementAttachment.initiate(a))),
      setRequirementDocumentReview: (a: {
        quotationId: string;
        reqId: string;
        status: string;
      }) => settle(dispatch(ep.setRequirementDocumentReview.initiate(a))),
      getRequirementComparison: (a: {
        eventId: string;
        rfqLineId?: string;
        quotationIds?: string;
        templateId?: string;
        status?: string;
      }) => settle(dispatch(ep.getRequirementComparison.initiate(a))),
    };
  }, [dispatch]);
}
