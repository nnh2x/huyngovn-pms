import { useMemo } from "react";
import type { Paginated } from "../types/purchase-requisition";
import type { PurchaseOrderDetail } from "../types/purchase-order";
import type {
  AwardRecommendations,
  AwardValidationResult,
  CancellationHistory,
  CancellationImpact,
  CancelSourcingEventBody,
  CancelSourcingEventResult,
  EligiblePrLine,
  PriceTrend,
  QuotationComparison,
  QuotationCriterionScoreInput,
  SourcingAward,
  SourcingAwardAllocation,
  SourcingEvaluationCriterion,
  SourcingEvaluationResult,
  SourcingEventDetail,
  SourcingEventListItem,
} from "../types/sourcing";
import { baseApi, settle, withQuery } from "./baseApi";
import { useAppDispatch } from "../store/hooks";

type PageParams = {
  page?: number;
  limit?: number;
  search?: string;
  eventType?: "rfq" | "rfp";
};

export type CreateSourcingEventBody = {
  eventType: "rfq" | "rfp";
  title: string;
  responseDeadline: string;
  responseStartAt?: string;
  paymentTermId?: string;
  paymentTermIds?: string[];
  deliveryTermIds?: string[];
  paymentTermRequired?: boolean;
  paymentTermNegotiable?: boolean;
  paymentTermAllowDeviation?: boolean;
  deliveryTermId?: string;
  deliveryTermRequired?: boolean;
  deliveryTermNegotiable?: boolean;
  deliveryTermAllowDeviation?: boolean;
  idempotencyKey: string;
  evaluationCriteria?: string;
  sourcingCriteria?: string;
  lines: {
    purchaseRequisitionLineId: string;
    amount: string;
    deliveryTermId?: string;
    rfqRequirements?: Array<{
      templateId?: string;
      templateVersionId: string;
      requirementLevel: string;
      buyerInstructions?: string;
      fieldOverrides?: Record<string, { required?: boolean }>;
    }>;
  }[];
};

export type CreatePosFromAwardResult = {
  generationId: string;
  purchaseOrders: PurchaseOrderDetail[];
};

export type PurchaseOrderGenerationPreview = {
  rfqId: string;
  rfqNumber: string;
  awardId: string;
  awardNumber: string;
  awardVersion: string;
  previewToken: string;
  summary: {
    totalSuppliers: number;
    totalSourcePRs: number;
    totalItems: number;
    expectedPurchaseOrders: number;
    allocationCoverage: number;
    currencyTotals: { currencyCode: string; amount: string }[];
  };
  groups: {
    groupId: string;
    supplierId: string;
    currencyCode: string;
    paymentTerms: string | null;
    deliveryTerms: Record<string, unknown> | null;
    total: string;
    lines: {
      awardAllocationId: string;
      rfqLineId: string;
      prLineId: string;
      prNumber: string | null;
      prLineNumber: number | null;
      itemCode: string | null;
      itemName: string | null;
      uom: string | null;
      deliveryLocations: {
        code: string | null;
        name: string | null;
        address: string | null;
        locationId: string;
        quantity: string;
        shippingPrice: string;
        shippingAmount: string;
        deliveryDate: string | null;
      }[];
      quotationLineId: string;
      quantity: string | null;
      unitPrice: string | null;
      taxAmount: string | null;
      shippingAmount: string;
      totalAmount: string;
    }[];
  }[];
  validation: {
    isValid: boolean;
    blockingIssues: {
      code: string;
      messageKey: string;
      awardAllocationId?: string;
    }[];
    warnings: { code: string; messageKey: string }[];
  };
};

const eventTags = (eventId: string) => [
  { type: "SourcingEvent" as const, id: "LIST" },
  { type: "SourcingEvent" as const, id: eventId },
  { type: "SourcingEvent" as const, id: `${eventId}:comparison` },
  { type: "SourcingEvent" as const, id: `${eventId}:evaluation` },
  { type: "SourcingEvent" as const, id: `${eventId}:award` },
  { type: "SourcingEvent" as const, id: `${eventId}:orders` },
  { type: "ProcurementDashboard" as const, id: "CURRENT" },
];

const sourcingEventsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listSourcingEvents: build.query<
      Paginated<SourcingEventListItem>,
      PageParams
    >({
      query: (params) => ({ url: withQuery("/sourcing-events", params) }),
      providesTags: [{ type: "SourcingEvent", id: "LIST" }],
    }),
    getSourcingEvent: build.query<SourcingEventDetail, string>({
      query: (id) => ({ url: `/sourcing-events/${id}` }),
      providesTags: (_result, _error, id) => [{ type: "SourcingEvent", id }],
    }),
    getPriceTrend: build.query<
      PriceTrend,
      { eventId: string; lineId?: string }
    >({
      query: ({ eventId, lineId }) => ({
        url: withQuery(`/sourcing-events/${eventId}/price-trend`, {
          lineId,
        }),
      }),
      providesTags: (_result, _error, { eventId }) => [
        { type: "SourcingEvent", id: `${eventId}:comparison` },
      ],
    }),
    getQuotationComparison: build.query<QuotationComparison, string>({
      query: (eventId) => ({
        url: `/sourcing-events/${eventId}/quotation-comparison`,
      }),
      providesTags: (_result, _error, eventId) => [
        { type: "SourcingEvent", id: `${eventId}:comparison` },
      ],
    }),
    getEvaluationResults: build.query<SourcingEvaluationResult[], string>({
      query: (eventId) => ({
        url: `/sourcing-events/${eventId}/evaluation-results`,
      }),
      providesTags: (_result, _error, eventId) => [
        { type: "SourcingEvent", id: `${eventId}:evaluation` },
      ],
    }),
    getSourcingAward: build.query<SourcingAward, string>({
      query: (eventId) => ({ url: `/sourcing-events/${eventId}/award` }),
      providesTags: (_result, _error, eventId) => [
        { type: "SourcingEvent", id: `${eventId}:award` },
      ],
    }),
    listEligiblePrLines: build.query<EligiblePrLine[], string>({
      query: (purchaseRequisitionId) => ({
        url: withQuery("/sourcing-events/eligible-lines", {
          purchaseRequisitionId,
        }),
      }),
      providesTags: (_result, _error, purchaseRequisitionId) => [
        { type: "PurchaseRequisition", id: purchaseRequisitionId },
      ],
    }),
    createSourcingEvent: build.mutation<
      SourcingEventDetail,
      CreateSourcingEventBody
    >({
      query: (body) => ({ url: "/sourcing-events", method: "POST", body }),
      invalidatesTags: [
        { type: "SourcingEvent", id: "LIST" },
        { type: "ProcurementDashboard", id: "CURRENT" },
      ],
    }),
    upsertSourcingAward: build.mutation<
      SourcingAward,
      {
        eventId: string;
        allocations: SourcingAwardAllocation[];
        strategy?: string;
        recommendationMethod?: string;
      }
    >({
      query: ({ eventId, allocations, strategy, recommendationMethod }) => ({
        url: `/sourcing-events/${eventId}/award`,
        method: "PUT",
        body: {
          allocations,
          ...(strategy ? { strategy } : {}),
          ...(recommendationMethod ? { recommendationMethod } : {}),
        },
      }),
      invalidatesTags: (_result, _error, { eventId }) => eventTags(eventId),
    }),
    getEvaluationCriteria: build.query<SourcingEvaluationCriterion[], string>({
      query: (eventId) => ({
        url: `/sourcing-events/${eventId}/evaluation-criteria`,
      }),
      providesTags: (_result, _error, eventId) => [
        { type: "SourcingEvent", id: `${eventId}:evaluation` },
      ],
    }),
    setEvaluationCriteria: build.mutation<
      SourcingEvaluationCriterion[],
      {
        eventId: string;
        criteria: Array<{
          criterionKey: string;
          label: string;
          weightPercent: string;
        }>;
      }
    >({
      query: ({ eventId, criteria }) => ({
        url: `/sourcing-events/${eventId}/evaluation-criteria`,
        method: "PUT",
        body: { criteria },
      }),
      invalidatesTags: (_result, _error, { eventId }) => [
        { type: "SourcingEvent", id: `${eventId}:evaluation` },
        { type: "SourcingEvent", id: `${eventId}:comparison` },
      ],
    }),
    upsertQuotationScores: build.mutation<
      { quotationId: string; weightedTotal: string },
      {
        eventId: string;
        quotationId: string;
        scores: QuotationCriterionScoreInput[];
      }
    >({
      query: ({ eventId, quotationId, scores }) => ({
        url: `/sourcing-events/${eventId}/quotations/${quotationId}/evaluation-scores`,
        method: "PUT",
        body: { scores },
      }),
      invalidatesTags: (_result, _error, { eventId }) => [
        { type: "SourcingEvent", id: `${eventId}:evaluation` },
        { type: "SourcingEvent", id: `${eventId}:comparison` },
      ],
    }),
    getAwardRecommendations: build.query<AwardRecommendations, string>({
      query: (eventId) => ({
        url: `/sourcing-events/${eventId}/award-recommendations`,
      }),
      providesTags: (_result, _error, eventId) => [
        { type: "SourcingEvent", id: `${eventId}:award` },
      ],
    }),
    validateSourcingAward: build.mutation<
      AwardValidationResult,
      {
        eventId: string;
        allocations?: SourcingAwardAllocation[];
        strategy?: string;
      }
    >({
      query: ({ eventId, allocations, strategy }) => ({
        url: `/sourcing-events/${eventId}/award/validate`,
        method: "POST",
        body: {
          ...(allocations ? { allocations } : {}),
          ...(strategy ? { strategy } : {}),
        },
      }),
    }),
    closeSourcingEvent: build.mutation<SourcingEventDetail, string>({
      query: (eventId) => ({
        url: `/sourcing-events/${eventId}/close`,
        method: "POST",
        body: {},
      }),
      invalidatesTags: (_result, _error, eventId) => eventTags(eventId),
    }),
    approveSourcingAward: build.mutation<
      SourcingAward,
      { eventId: string; idempotencyKey: string }
    >({
      query: ({ eventId, idempotencyKey }) => ({
        url: `/sourcing-events/${eventId}/award/approve`,
        method: "POST",
        body: { idempotencyKey },
      }),
      invalidatesTags: (_result, _error, { eventId }) => eventTags(eventId),
    }),
    openSourcingQuotations: build.mutation<SourcingEventDetail, string>({
      query: (eventId) => ({
        url: `/sourcing-events/${eventId}/open-quotations`,
        method: "POST",
        body: {},
      }),
      invalidatesTags: (_result, _error, eventId) => eventTags(eventId),
    }),
    createPurchaseOrdersFromAward: build.mutation<
      CreatePosFromAwardResult,
      {
        eventId: string;
        body: {
          idempotencyKey: string;
          awardVersion: string;
          previewToken: string;
          paymentTerms?: string;
          poDate?: string;
          poType?: string;
        };
      }
    >({
      query: ({ eventId, body }) => ({
        url: `/sourcing-events/${eventId}/purchase-orders`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_result, _error, { eventId }) => [
        ...eventTags(eventId),
        { type: "PurchaseOrder", id: "LIST" },
      ],
    }),
    getPurchaseOrderGenerationPreview: build.query<
      PurchaseOrderGenerationPreview,
      string
    >({
      query: (eventId) => ({
        url: `/sourcing-events/${eventId}/purchase-order-generation-preview`,
      }),
      providesTags: (_result, _error, eventId) => eventTags(eventId),
    }),
    toggleSourcingEventPin: build.mutation<
      { sourcingEventId: string; pinned: boolean },
      string
    >({
      query: (eventId) => ({
        url: `/sourcing-events/${eventId}/pin`,
        method: "POST",
        body: {},
      }),
      invalidatesTags: [{ type: "SourcingEvent", id: "LIST" }],
    }),
    getCancellationImpact: build.query<CancellationImpact, string>({
      query: (eventId) => ({
        url: `/sourcing-events/${eventId}/cancellation-impact`,
      }),
      providesTags: (_result, _error, eventId) => eventTags(eventId),
    }),
    getCancellationHistory: build.query<CancellationHistory, string>({
      query: (eventId) => ({
        url: `/sourcing-events/${eventId}/cancellation-history`,
      }),
      providesTags: (_result, _error, eventId) => eventTags(eventId),
    }),
    cancelSourcingEvent: build.mutation<
      CancelSourcingEventResult,
      { eventId: string; body: CancelSourcingEventBody }
    >({
      query: ({ eventId, body }) => ({
        url: `/sourcing-events/${eventId}/cancel`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_result, _error, arg) => eventTags(arg.eventId),
    }),
    listPurchaseOrdersForSourcingEvent: build.query<
      PurchaseOrderDetail[],
      string
    >({
      query: (eventId) => ({
        url: `/sourcing-events/${eventId}/purchase-orders`,
      }),
      providesTags: (_result, _error, eventId) => [
        { type: "SourcingEvent", id: `${eventId}:orders` },
      ],
    }),
  }),
});

export const { useListPurchaseOrdersForSourcingEventQuery } = sourcingEventsApi;

export function useSourcingEventsApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listSourcingEvents: (params: PageParams = {}) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.listSourcingEvents.initiate(params),
          ),
        ),
      getSourcingEvent: (id: string) =>
        settle(
          dispatch(sourcingEventsApi.endpoints.getSourcingEvent.initiate(id)),
        ),
      getPriceTrend: (eventId: string, lineId?: string) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.getPriceTrend.initiate({
              eventId,
              lineId,
            }),
          ),
        ),
      getQuotationComparison: (eventId: string) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.getQuotationComparison.initiate(
              eventId,
            ),
          ),
        ),
      getEvaluationResults: (eventId: string) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.getEvaluationResults.initiate(eventId),
          ),
        ),
      getSourcingAward: (eventId: string) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.getSourcingAward.initiate(eventId),
          ),
        ),
      listEligiblePrLines: (purchaseRequisitionId: string) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.listEligiblePrLines.initiate(
              purchaseRequisitionId,
            ),
          ),
        ),
      createSourcingEvent: (body: CreateSourcingEventBody) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.createSourcingEvent.initiate(body),
          ),
        ),
      upsertSourcingAward: (
        eventId: string,
        allocations: SourcingAwardAllocation[],
        opts?: { strategy?: string; recommendationMethod?: string },
      ) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.upsertSourcingAward.initiate({
              eventId,
              allocations,
              strategy: opts?.strategy,
              recommendationMethod: opts?.recommendationMethod,
            }),
          ),
        ),
      getEvaluationCriteria: (eventId: string) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.getEvaluationCriteria.initiate(eventId),
          ),
        ),
      setEvaluationCriteria: (
        eventId: string,
        criteria: Array<{
          criterionKey: string;
          label: string;
          weightPercent: string;
        }>,
      ) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.setEvaluationCriteria.initiate({
              eventId,
              criteria,
            }),
          ),
        ),
      upsertQuotationScores: (
        eventId: string,
        quotationId: string,
        scores: QuotationCriterionScoreInput[],
      ) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.upsertQuotationScores.initiate({
              eventId,
              quotationId,
              scores,
            }),
          ),
        ),
      getAwardRecommendations: (eventId: string) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.getAwardRecommendations.initiate(
              eventId,
            ),
          ),
        ),
      validateSourcingAward: (
        eventId: string,
        args?: { allocations?: SourcingAwardAllocation[]; strategy?: string },
      ) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.validateSourcingAward.initiate({
              eventId,
              allocations: args?.allocations,
              strategy: args?.strategy,
            }),
          ),
        ),
      closeSourcingEvent: (eventId: string) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.closeSourcingEvent.initiate(eventId),
          ),
        ),
      approveSourcingAward: (eventId: string, idempotencyKey: string) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.approveSourcingAward.initiate({
              eventId,
              idempotencyKey,
            }),
          ),
        ),
      openSourcingQuotations: (eventId: string) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.openSourcingQuotations.initiate(
              eventId,
            ),
          ),
        ),
      createPurchaseOrdersFromAward: (
        eventId: string,
        body: {
          idempotencyKey: string;
          paymentTerms?: string;
          poDate?: string;
          poType?: string;
          awardVersion: string;
          previewToken: string;
        },
      ) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.createPurchaseOrdersFromAward.initiate({
              eventId,
              body,
            }),
          ),
        ),
      getPurchaseOrderGenerationPreview: (eventId: string) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.getPurchaseOrderGenerationPreview.initiate(
              eventId,
              { forceRefetch: true },
            ),
          ),
        ),
      toggleSourcingEventPin: (eventId: string) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.toggleSourcingEventPin.initiate(
              eventId,
            ),
          ),
        ),
      getCancellationImpact: (eventId: string) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.getCancellationImpact.initiate(eventId),
          ),
        ),
      getCancellationHistory: (eventId: string) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.getCancellationHistory.initiate(
              eventId,
            ),
          ),
        ),
      cancelSourcingEvent: (eventId: string, body: CancelSourcingEventBody) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.cancelSourcingEvent.initiate({
              eventId,
              body,
            }),
          ),
        ),
      listPurchaseOrdersForSourcingEvent: (eventId: string) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.listPurchaseOrdersForSourcingEvent.initiate(
              eventId,
            ),
          ),
        ),
    }),
    [dispatch],
  );
}
