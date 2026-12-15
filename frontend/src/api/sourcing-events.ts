import { useMemo } from 'react';
import type { Paginated } from '../types/purchase-requisition';
import type { PurchaseOrderListItem } from '../types/purchase-order';
import type {
  CancellationHistory,
  CancellationImpact,
  CancelSourcingEventBody,
  CancelSourcingEventResult,
  EligiblePrLine,
  PriceTrend,
  QuotationComparison,
  SourcingAward,
  SourcingAwardAllocation,
  SourcingEvaluationResult,
  SourcingEventDetail,
  SourcingEventListItem,
} from '../types/sourcing';
import { baseApi, settle, withQuery } from './baseApi';
import { useAppDispatch } from '../store/hooks';

type PageParams = {
  page?: number;
  limit?: number;
  search?: string;
  eventType?: 'rfq' | 'rfp';
};

export type CreateSourcingEventBody = {
  eventType: 'rfq' | 'rfp';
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
  purchaseOrders: PurchaseOrderListItem[];
};

const eventTags = (eventId: string) => [
  { type: 'SourcingEvent' as const, id: 'LIST' },
  { type: 'SourcingEvent' as const, id: eventId },
  { type: 'SourcingEvent' as const, id: `${eventId}:comparison` },
  { type: 'SourcingEvent' as const, id: `${eventId}:evaluation` },
  { type: 'SourcingEvent' as const, id: `${eventId}:award` },
  { type: 'SourcingEvent' as const, id: `${eventId}:orders` },
  { type: 'ProcurementDashboard' as const, id: 'CURRENT' },
];

const sourcingEventsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listSourcingEvents: build.query<Paginated<SourcingEventListItem>, PageParams>({
      query: (params) => ({ url: withQuery('/sourcing-events', params) }),
      providesTags: [{ type: 'SourcingEvent', id: 'LIST' }],
    }),
    getSourcingEvent: build.query<SourcingEventDetail, string>({
      query: (id) => ({ url: `/sourcing-events/${id}` }),
      providesTags: (_result, _error, id) => [{ type: 'SourcingEvent', id }],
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
        { type: 'SourcingEvent', id: `${eventId}:comparison` },
      ],
    }),
    getQuotationComparison: build.query<QuotationComparison, string>({
      query: (eventId) => ({
        url: `/sourcing-events/${eventId}/quotation-comparison`,
      }),
      providesTags: (_result, _error, eventId) => [
        { type: 'SourcingEvent', id: `${eventId}:comparison` },
      ],
    }),
    getEvaluationResults: build.query<SourcingEvaluationResult[], string>({
      query: (eventId) => ({
        url: `/sourcing-events/${eventId}/evaluation-results`,
      }),
      providesTags: (_result, _error, eventId) => [
        { type: 'SourcingEvent', id: `${eventId}:evaluation` },
      ],
    }),
    getSourcingAward: build.query<SourcingAward, string>({
      query: (eventId) => ({ url: `/sourcing-events/${eventId}/award` }),
      providesTags: (_result, _error, eventId) => [
        { type: 'SourcingEvent', id: `${eventId}:award` },
      ],
    }),
    listEligiblePrLines: build.query<EligiblePrLine[], string>({
      query: (purchaseRequisitionId) => ({
        url: withQuery('/sourcing-events/eligible-lines', {
          purchaseRequisitionId,
        }),
      }),
      providesTags: (_result, _error, purchaseRequisitionId) => [
        { type: 'PurchaseRequisition', id: purchaseRequisitionId },
      ],
    }),
    createSourcingEvent: build.mutation<SourcingEventDetail, CreateSourcingEventBody>({
      query: (body) => ({ url: '/sourcing-events', method: 'POST', body }),
      invalidatesTags: [
        { type: 'SourcingEvent', id: 'LIST' },
        { type: 'ProcurementDashboard', id: 'CURRENT' },
      ],
    }),
    upsertSourcingAward: build.mutation<
      SourcingAward,
      { eventId: string; allocations: SourcingAwardAllocation[] }
    >({
      query: ({ eventId, allocations }) => ({
        url: `/sourcing-events/${eventId}/award`,
        method: 'PUT',
        body: { allocations },
      }),
      invalidatesTags: (_result, _error, { eventId }) => eventTags(eventId),
    }),
    approveSourcingAward: build.mutation<
      SourcingAward,
      { eventId: string; idempotencyKey: string }
    >({
      query: ({ eventId, idempotencyKey }) => ({
        url: `/sourcing-events/${eventId}/award/approve`,
        method: 'POST',
        body: { idempotencyKey },
      }),
      invalidatesTags: (_result, _error, { eventId }) => eventTags(eventId),
    }),
    openSourcingQuotations: build.mutation<SourcingEventDetail, string>({
      query: (eventId) => ({
        url: `/sourcing-events/${eventId}/open-quotations`,
        method: 'POST',
        body: {},
      }),
      invalidatesTags: (_result, _error, eventId) => eventTags(eventId),
    }),
    createPurchaseOrdersFromAward: build.mutation<
      CreatePosFromAwardResult,
      { eventId: string; body: { idempotencyKey: string; paymentTerms?: string } }
    >({
      query: ({ eventId, body }) => ({
        url: `/sourcing-events/${eventId}/purchase-orders`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, _error, { eventId }) => [
        ...eventTags(eventId),
        { type: 'PurchaseOrder', id: 'LIST' },
      ],
    }),
    toggleSourcingEventPin: build.mutation<
      { sourcingEventId: string; pinned: boolean },
      string
    >({
      query: (eventId) => ({
        url: `/sourcing-events/${eventId}/pin`,
        method: 'POST',
        body: {},
      }),
      invalidatesTags: [{ type: 'SourcingEvent', id: 'LIST' }],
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
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, _error, arg) => eventTags(arg.eventId),
    }),
    listPurchaseOrdersForSourcingEvent: build.query<PurchaseOrderListItem[], string>({
      query: (eventId) => ({
        url: `/sourcing-events/${eventId}/purchase-orders`,
      }),
      providesTags: (_result, _error, eventId) => [
        { type: 'SourcingEvent', id: `${eventId}:orders` },
      ],
    }),
  }),
});

export function useSourcingEventsApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listSourcingEvents: (params: PageParams = {}) =>
        settle(
          dispatch(sourcingEventsApi.endpoints.listSourcingEvents.initiate(params)),
        ),
      getSourcingEvent: (id: string) =>
        settle(dispatch(sourcingEventsApi.endpoints.getSourcingEvent.initiate(id))),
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
            sourcingEventsApi.endpoints.getQuotationComparison.initiate(eventId),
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
          dispatch(sourcingEventsApi.endpoints.getSourcingAward.initiate(eventId)),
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
          dispatch(sourcingEventsApi.endpoints.createSourcingEvent.initiate(body)),
        ),
      upsertSourcingAward: (eventId: string, allocations: SourcingAwardAllocation[]) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.upsertSourcingAward.initiate({
              eventId,
              allocations,
            }),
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
            sourcingEventsApi.endpoints.openSourcingQuotations.initiate(eventId),
          ),
        ),
      createPurchaseOrdersFromAward: (
        eventId: string,
        body: { idempotencyKey: string; paymentTerms?: string },
      ) =>
        settle(
          dispatch(
            sourcingEventsApi.endpoints.createPurchaseOrdersFromAward.initiate({
              eventId,
              body,
            }),
          ),
        ),
      toggleSourcingEventPin: (eventId: string) =>
        settle(
          dispatch(sourcingEventsApi.endpoints.toggleSourcingEventPin.initiate(eventId)),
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
            sourcingEventsApi.endpoints.getCancellationHistory.initiate(eventId),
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
