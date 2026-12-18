import { useMemo } from "react";
import type {
  SupplierQuotationDetail,
  SupplierQuotationListItem,
  SupplierQuotationsByEvent,
} from "../types/sourcing";
import type { TermResponseInput } from "../types/procurement-terms";
import { baseApi, settle } from "./baseApi";
import { useAppDispatch } from "../store/hooks";

export type QuotationLineInput = {
  sourcingEventLineId: string;
  unitPrice: string;
  lineTotal?: string;
  taxAmount?: string;
  neededByDate?: string;
  expectedDeliveryDate?: string;
};

type CreateQuotationBody = {
  sourcingEventSupplierInvitationId: string;
  currency?: string;
  validityDate: string;
  leadTimeDays?: number;
  lines: QuotationLineInput[];
  paymentTermsResponse?: TermResponseInput;
  deliveryTermsResponse?: TermResponseInput;
};

type UpdateQuotationBody = {
  currency?: string;
  validityDate?: string;
  leadTimeDays?: number;
  lines?: QuotationLineInput[];
  paymentTermsResponse?: TermResponseInput;
  deliveryTermsResponse?: TermResponseInput;
};

const supplierQuotationsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listMySupplierQuotations: build.query<SupplierQuotationListItem[], void>({
      query: () => ({ url: "/supplier-quotations/mine" }),
      providesTags: [{ type: "SupplierQuotation", id: "MINE" }],
    }),
    getSupplierQuotation: build.query<SupplierQuotationDetail, string>({
      query: (quotationId) => ({ url: `/supplier-quotations/${quotationId}` }),
      providesTags: (_result, _error, quotationId) => [
        { type: "SupplierQuotation", id: quotationId },
      ],
    }),
    listSupplierQuotationsByEvent: build.query<
      SupplierQuotationsByEvent,
      string
    >({
      query: (eventId) => ({ url: `/supplier-quotations/by-event/${eventId}` }),
      providesTags: (_result, _error, eventId) => [
        { type: "SupplierQuotation", id: `EVENT:${eventId}` },
      ],
    }),
    buyerDecisionQuotation: build.mutation<
      SupplierQuotationDetail,
      {
        quotationId: string;
        eventId?: string;
        decision: "accepted" | "rejected";
        note?: string;
      }
    >({
      query: ({ quotationId, decision, note }) => ({
        url: `/supplier-quotations/${quotationId}/buyer-decision`,
        method: "POST",
        body: { decision, note: note?.trim() ? note.trim() : undefined },
      }),
      invalidatesTags: (_result, _error, { quotationId, eventId }) => [
        { type: "SupplierQuotation", id: quotationId },
        { type: "SupplierQuotation", id: "MINE" },
        ...(eventId
          ? [{ type: "SupplierQuotation" as const, id: `EVENT:${eventId}` }]
          : []),
      ],
    }),
    createSupplierQuotation: build.mutation<
      SupplierQuotationDetail,
      CreateQuotationBody
    >({
      query: (body) => ({ url: "/supplier-quotations", method: "POST", body }),
      invalidatesTags: [{ type: "SupplierQuotation", id: "MINE" }],
    }),
    createQuotationOnBehalf: build.mutation<
      SupplierQuotationDetail,
      CreateQuotationBody
    >({
      query: (body) => ({
        url: "/supplier-quotations/on-behalf",
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "SupplierQuotation", id: "MINE" }],
    }),
    updateQuotationOnBehalf: build.mutation<
      SupplierQuotationDetail,
      { quotationId: string; body: UpdateQuotationBody }
    >({
      query: ({ quotationId, body }) => ({
        url: `/supplier-quotations/${quotationId}/on-behalf`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: [{ type: "SupplierQuotation", id: "MINE" }],
    }),
    updateSupplierQuotationDraft: build.mutation<
      SupplierQuotationDetail,
      { quotationId: string; body: UpdateQuotationBody }
    >({
      query: ({ quotationId, body }) => ({
        url: `/supplier-quotations/${quotationId}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (_result, _error, { quotationId }) => [
        { type: "SupplierQuotation", id: "MINE" },
        { type: "SupplierQuotation", id: quotationId },
      ],
    }),
    negotiateSupplierQuotation: build.mutation<
      SupplierQuotationDetail,
      {
        quotationId: string;
        eventId?: string;
        lines: {
          sourcingEventLineId: string;
          targetUnitPrice?: string;
          deliveryFeeTargets?: {
            deliveryLocationId: string;
            targetFeeAmount: string;
          }[];
        }[];
        note?: string;
        terms?: Array<{
          termType: string;
          fieldKey: string;
          proposedValue: unknown;
          remark?: string;
        }>;
      }
    >({
      query: ({ quotationId, lines, note, terms }) => ({
        url: `/supplier-quotations/${quotationId}/negotiate`,
        method: "POST",
        body: {
          lines: lines.map((line) => ({
            sourcingEventLineId: line.sourcingEventLineId,
            targetUnitPrice: line.targetUnitPrice || undefined,
            deliveryFeeTargets: line.deliveryFeeTargets?.length
              ? line.deliveryFeeTargets
              : undefined,
          })),
          terms,
          note: note?.trim() ? note.trim() : undefined,
        },
      }),
      invalidatesTags: (_result, _error, { quotationId, eventId }) => [
        { type: "SupplierQuotation", id: quotationId },
        { type: "SupplierQuotation", id: "MINE" },
        ...(eventId
          ? [{ type: "SupplierQuotation" as const, id: `EVENT:${eventId}` }]
          : []),
      ],
    }),
    respondNegotiationQuotation: build.mutation<
      SupplierQuotationDetail,
      {
        quotationId: string;
        lines: {
          sourcingEventLineId: string;
          acceptedTarget: boolean;
          counterUnitPrice?: string;
          deliveryFeeTargets?: {
            deliveryLocationId: string;
            counterFeeAmount?: string;
          }[];
        }[];
        note?: string;
        termDecisions?: Array<{
          revisionId: string;
          accepted: boolean;
          counterValue?: unknown;
        }>;
        terms?: unknown;
      }
    >({
      query: ({ quotationId, lines, note, termDecisions }) => ({
        url: `/supplier-quotations/${quotationId}/negotiation-response`,
        method: "POST",
        body: {
          lines,
          termDecisions,
          note: note?.trim() ? note.trim() : undefined,
        },
      }),
      invalidatesTags: (_result, _error, { quotationId }) => [
        { type: "SupplierQuotation", id: quotationId },
        { type: "SupplierQuotation", id: "MINE" },
      ],
    }),
    reviseSupplierQuotation: build.mutation<unknown, string>({
      query: (quotationId) => ({
        url: `/supplier-quotations/${quotationId}/revise`,
        method: "POST",
        body: {},
      }),
      invalidatesTags: (_result, _error, quotationId) => [
        { type: "SupplierQuotation", id: "MINE" },
        { type: "SupplierQuotation", id: quotationId },
      ],
    }),
    submitQuotationOnBehalf: build.mutation<
      unknown,
      { quotationId: string; idempotencyKey: string }
    >({
      query: ({ quotationId, idempotencyKey }) => ({
        url: `/supplier-quotations/${quotationId}/on-behalf/submit`,
        method: "POST",
        body: { idempotencyKey },
      }),
      invalidatesTags: (_result, _error, { quotationId }) => [
        { type: "SupplierQuotation", id: "MINE" },
        { type: "SupplierQuotation", id: quotationId },
        { type: "SourcingEvent", id: "LIST" },
      ],
    }),
    respondNegotiationOnBehalf: build.mutation<
      SupplierQuotationDetail,
      {
        quotationId: string;
        lines: {
          sourcingEventLineId: string;
          acceptedTarget: boolean;
          counterUnitPrice?: string;
          deliveryFeeTargets?: {
            deliveryLocationId: string;
            counterFeeAmount?: string;
          }[];
        }[];
        note?: string;
        termDecisions?: Array<{
          revisionId: string;
          accepted: boolean;
          counterValue?: unknown;
        }>;
      }
    >({
      query: ({ quotationId, lines, note, termDecisions }) => ({
        url: `/supplier-quotations/${quotationId}/on-behalf/negotiation-response`,
        method: "POST",
        body: {
          lines,
          termDecisions,
          note: note?.trim() ? note.trim() : undefined,
        },
      }),
      invalidatesTags: (_result, _error, { quotationId }) => [
        { type: "SupplierQuotation", id: quotationId },
        { type: "SupplierQuotation", id: "MINE" },
      ],
    }),
    reviseQuotationOnBehalf: build.mutation<unknown, string>({
      query: (quotationId) => ({
        url: `/supplier-quotations/${quotationId}/on-behalf/revise`,
        method: "POST",
        body: {},
      }),
      invalidatesTags: (_result, _error, quotationId) => [
        { type: "SupplierQuotation", id: "MINE" },
        { type: "SupplierQuotation", id: quotationId },
      ],
    }),
    submitSupplierQuotation: build.mutation<unknown, string>({
      query: (quotationId) => ({
        url: `/supplier-quotations/${quotationId}/submit`,
        method: "POST",
        body: { idempotencyKey: `fe-submit-${quotationId}-${Date.now()}` },
      }),
      invalidatesTags: (_result, _error, quotationId) => [
        { type: "SupplierQuotation", id: "MINE" },
        { type: "SupplierQuotation", id: quotationId },
        { type: "SourcingEvent", id: "LIST" },
      ],
    }),
  }),
});

export const { useGetSupplierQuotationQuery } = supplierQuotationsApi;

export function useSupplierQuotationsApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listMySupplierQuotations: () =>
        settle(
          dispatch(
            supplierQuotationsApi.endpoints.listMySupplierQuotations.initiate(),
          ),
        ),
      getSupplierQuotation: (quotationId: string) =>
        settle(
          dispatch(
            supplierQuotationsApi.endpoints.getSupplierQuotation.initiate(
              quotationId,
            ),
          ),
        ),
      createSupplierQuotation: (body: CreateQuotationBody) =>
        settle(
          dispatch(
            supplierQuotationsApi.endpoints.createSupplierQuotation.initiate(
              body,
            ),
          ),
        ),
      createQuotationOnBehalf: (body: CreateQuotationBody) =>
        settle(
          dispatch(
            supplierQuotationsApi.endpoints.createQuotationOnBehalf.initiate(
              body,
            ),
          ),
        ),
      updateQuotationOnBehalf: (
        quotationId: string,
        body: UpdateQuotationBody,
      ) =>
        settle(
          dispatch(
            supplierQuotationsApi.endpoints.updateQuotationOnBehalf.initiate({
              quotationId,
              body,
            }),
          ),
        ),
      updateSupplierQuotationDraft: (
        quotationId: string,
        body: UpdateQuotationBody,
      ) =>
        settle(
          dispatch(
            supplierQuotationsApi.endpoints.updateSupplierQuotationDraft.initiate(
              {
                quotationId,
                body,
              },
            ),
          ),
        ),
      negotiateSupplierQuotation: (args: {
        quotationId: string;
        eventId?: string;
        lines: {
          sourcingEventLineId: string;
          targetUnitPrice?: string;
          deliveryFeeTargets?: {
            deliveryLocationId: string;
            targetFeeAmount: string;
          }[];
        }[];
        note?: string;
        terms?: Array<{
          termType: string;
          fieldKey: string;
          proposedValue: unknown;
          remark?: string;
        }>;
      }) =>
        settle(
          dispatch(
            supplierQuotationsApi.endpoints.negotiateSupplierQuotation.initiate(
              args,
            ),
          ),
        ),
      respondNegotiationQuotation: (args: {
        quotationId: string;
        lines: {
          sourcingEventLineId: string;
          acceptedTarget: boolean;
          counterUnitPrice?: string;
          deliveryFeeTargets?: {
            deliveryLocationId: string;
            counterFeeAmount?: string;
          }[];
        }[];
        note?: string;
        termDecisions?: Array<{
          revisionId: string;
          accepted: boolean;
          counterValue?: unknown;
        }>;
      }) =>
        settle(
          dispatch(
            supplierQuotationsApi.endpoints.respondNegotiationQuotation.initiate(
              args,
            ),
          ),
        ),
      reviseSupplierQuotation: (quotationId: string) =>
        settle(
          dispatch(
            supplierQuotationsApi.endpoints.reviseSupplierQuotation.initiate(
              quotationId,
            ),
          ),
        ),
      listSupplierQuotationsByEvent: (eventId: string) =>
        settle(
          dispatch(
            supplierQuotationsApi.endpoints.listSupplierQuotationsByEvent.initiate(
              eventId,
            ),
          ),
        ),
      buyerDecisionQuotation: (args: {
        quotationId: string;
        eventId?: string;
        decision: "accepted" | "rejected";
        note?: string;
      }) =>
        settle(
          dispatch(
            supplierQuotationsApi.endpoints.buyerDecisionQuotation.initiate(
              args,
            ),
          ),
        ),
      submitQuotationOnBehalf: (args: {
        quotationId: string;
        idempotencyKey: string;
      }) =>
        settle(
          dispatch(
            supplierQuotationsApi.endpoints.submitQuotationOnBehalf.initiate(
              args,
            ),
          ),
        ),
      respondNegotiationOnBehalf: (args: {
        quotationId: string;
        lines: {
          sourcingEventLineId: string;
          acceptedTarget: boolean;
          counterUnitPrice?: string;
          deliveryFeeTargets?: {
            deliveryLocationId: string;
            counterFeeAmount?: string;
          }[];
        }[];
        note?: string;
        termDecisions?: Array<{
          revisionId: string;
          accepted: boolean;
          counterValue?: unknown;
        }>;
      }) =>
        settle(
          dispatch(
            supplierQuotationsApi.endpoints.respondNegotiationOnBehalf.initiate(
              args,
            ),
          ),
        ),
      reviseQuotationOnBehalf: (quotationId: string) =>
        settle(
          dispatch(
            supplierQuotationsApi.endpoints.reviseQuotationOnBehalf.initiate(
              quotationId,
            ),
          ),
        ),
      submitSupplierQuotation: (quotationId: string) =>
        settle(
          dispatch(
            supplierQuotationsApi.endpoints.submitSupplierQuotation.initiate(
              quotationId,
            ),
          ),
        ),
    }),
    [dispatch],
  );
}
