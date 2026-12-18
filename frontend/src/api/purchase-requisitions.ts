import { useMemo } from "react";
import type {
  CancelPurchaseRequisitionBody,
  CancelPurchaseRequisitionResult,
  Paginated,
  PrBudgetWorkspace,
  PrCancellationHistory,
  PrCancellationImpact,
  PrLineDetail,
  PrRelatedDocuments,
  PurchaseRequisitionDetail,
  PurchaseRequisitionListItem,
  PurchaseRequisitionWorkspace,
} from "../types/purchase-requisition";
import { baseApi, settle, withQuery } from "./baseApi";
import { useAppDispatch } from "../store/hooks";

export type ListPrParams = {
  tenantId?: string;
  page?: number;
  limit?: number;
  status?: string;
  q?: string;
  orgUnitId?: string;
  createdFrom?: string;
  createdTo?: string;
  requesterUserId?: string;
  createdByUserId?: string;
};

export type CreatePurchaseRequisitionBody = {
  fiscalPeriodId: string;
  currency?: string;
  requisitionType: "goods" | "service" | "mixed";
  orgUnitId: string;
  requestedByUserId?: string;
  quotationCurrencies?: string[];
  requireDelivery?: boolean;
  deliveryLocationId?: string;
  neededByDate?: string;
  expiresAt?: string;
  title?: string;
  notes?: string;
  lines: {
    lineNumber: number;
    lineType?: "goods" | "service" | "delivery";
    deliveryLocationId?: string;
    deliveryAllocations?: {
      deliveryLocationId: string;
      quantity: number;
      deliveryFeeAmount?: number;
    }[];
    budgetAccountId: string;
    amount: number;
    quantity?: number;
    unitPrice?: number;
    description?: string;
    itemMasterId?: string;
    neededByDate?: string;
  }[];
};

const purchaseRequisitionsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listPurchaseRequisitions: build.query<
      Paginated<PurchaseRequisitionListItem>,
      ListPrParams
    >({
      query: (params) => ({
        url: withQuery("/purchase-requisitions", params),
      }),
      providesTags: [{ type: "PurchaseRequisition", id: "LIST" }],
    }),
    getPurchaseRequisition: build.query<PurchaseRequisitionDetail, string>({
      query: (id) => ({ url: `/purchase-requisitions/${id}` }),
      providesTags: (_result, _error, id) => [
        { type: "PurchaseRequisition", id },
      ],
    }),
    createPurchaseRequisition: build.mutation<
      PurchaseRequisitionDetail,
      CreatePurchaseRequisitionBody
    >({
      query: (body) => ({
        url: "/purchase-requisitions",
        method: "POST",
        body,
      }),
      invalidatesTags: [
        { type: "PurchaseRequisition", id: "LIST" },
        { type: "ProcurementDashboard", id: "CURRENT" },
      ],
    }),
    getPrCancellationImpact: build.query<PrCancellationImpact, string>({
      query: (id) => ({
        url: `/purchase-requisitions/${id}/cancellation-impact`,
      }),
      providesTags: (_result, _error, id) => [
        { type: "PurchaseRequisition", id },
      ],
    }),
    getPrCancellationHistory: build.query<PrCancellationHistory, string>({
      query: (id) => ({
        url: `/purchase-requisitions/${id}/cancellation-history`,
      }),
      providesTags: (_result, _error, id) => [
        { type: "PurchaseRequisition", id },
      ],
    }),
    cancelPurchaseRequisition: build.mutation<
      CancelPurchaseRequisitionResult,
      { id: string; body: CancelPurchaseRequisitionBody }
    >({
      query: ({ id, body }) => ({
        url: `/purchase-requisitions/${id}/cancel`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_result, _error, arg) => [
        { type: "PurchaseRequisition", id: arg.id },
        { type: "PurchaseRequisition", id: "LIST" },
        { type: "ProcurementDashboard", id: "CURRENT" },
        { type: "ApprovalInstance", id: "INBOX" },
      ],
    }),
    getPrWorkspace: build.query<PurchaseRequisitionWorkspace, string>({
      query: (id) => ({ url: `/purchase-requisitions/${id}/workspace` }),
      providesTags: (_result, _error, id) => [
        { type: "PurchaseRequisition", id },
      ],
    }),
    getPrBudget: build.query<
      PrBudgetWorkspace,
      { id: string; page?: number; limit?: number }
    >({
      query: ({ id, page, limit }) => ({
        url: withQuery(`/purchase-requisitions/${id}/budget`, { page, limit }),
      }),
      providesTags: (_result, _error, arg) => [
        { type: "PurchaseRequisition", id: arg.id },
      ],
    }),
    getPrRelatedDocuments: build.query<PrRelatedDocuments, string>({
      query: (id) => ({
        url: `/purchase-requisitions/${id}/related-documents`,
      }),
      providesTags: (_result, _error, id) => [
        { type: "PurchaseRequisition", id },
      ],
    }),
    getPrLineDetail: build.query<PrLineDetail, { id: string; lineId: string }>({
      query: ({ id, lineId }) => ({
        url: `/purchase-requisitions/${id}/lines/${lineId}`,
      }),
      providesTags: (_result, _error, arg) => [
        { type: "PurchaseRequisition", id: arg.id },
      ],
    }),
    copyPurchaseRequisition: build.mutation<
      PurchaseRequisitionDetail,
      { id: string; title?: string }
    >({
      query: ({ id, title }) => ({
        url: `/purchase-requisitions/${id}/copy`,
        method: "POST",
        body: title ? { title } : {},
      }),
      invalidatesTags: [
        { type: "PurchaseRequisition", id: "LIST" },
        { type: "ProcurementDashboard", id: "CURRENT" },
      ],
    }),
    recallPurchaseRequisition: build.mutation<
      PurchaseRequisitionDetail,
      string
    >({
      query: (id) => ({
        url: `/purchase-requisitions/${id}/recall`,
        method: "POST",
        body: { idempotencyKey: crypto.randomUUID() },
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: "PurchaseRequisition", id: "LIST" },
        { type: "PurchaseRequisition", id },
        { type: "ProcurementDashboard", id: "CURRENT" },
        { type: "ApprovalInstance", id: "INBOX" },
      ],
    }),
    revisePurchaseRequisition: build.mutation<
      PurchaseRequisitionDetail,
      string
    >({
      query: (id) => ({
        url: `/purchase-requisitions/${id}/revise`,
        method: "POST",
        body: { idempotencyKey: crypto.randomUUID() },
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: "PurchaseRequisition", id: "LIST" },
        { type: "PurchaseRequisition", id },
      ],
    }),
    submitPurchaseRequisition: build.mutation<
      PurchaseRequisitionDetail,
      string
    >({
      query: (id) => ({
        url: `/purchase-requisitions/${id}/submit`,
        method: "POST",
        body: { idempotencyKey: crypto.randomUUID() },
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: "PurchaseRequisition", id: "LIST" },
        { type: "PurchaseRequisition", id },
        { type: "ProcurementDashboard", id: "CURRENT" },
        { type: "ApprovalInstance", id: "INBOX" },
      ],
    }),
  }),
});

export function usePurchaseRequisitionsApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listPurchaseRequisitions: (params: ListPrParams = {}) =>
        settle(
          dispatch(
            purchaseRequisitionsApi.endpoints.listPurchaseRequisitions.initiate(
              params,
            ),
          ),
        ),
      getPurchaseRequisition: (id: string) =>
        settle(
          dispatch(
            purchaseRequisitionsApi.endpoints.getPurchaseRequisition.initiate(
              id,
            ),
          ),
        ),
      createPurchaseRequisition: (body: CreatePurchaseRequisitionBody) =>
        settle(
          dispatch(
            purchaseRequisitionsApi.endpoints.createPurchaseRequisition.initiate(
              body,
            ),
          ),
        ),
      getPrCancellationImpact: (id: string) =>
        settle(
          dispatch(
            purchaseRequisitionsApi.endpoints.getPrCancellationImpact.initiate(
              id,
            ),
          ),
        ),
      getPrCancellationHistory: (id: string) =>
        settle(
          dispatch(
            purchaseRequisitionsApi.endpoints.getPrCancellationHistory.initiate(
              id,
            ),
          ),
        ),
      cancelPurchaseRequisition: (
        id: string,
        body: CancelPurchaseRequisitionBody,
      ) =>
        settle(
          dispatch(
            purchaseRequisitionsApi.endpoints.cancelPurchaseRequisition.initiate(
              {
                id,
                body,
              },
            ),
          ),
        ),
      getPrWorkspace: (id: string) =>
        settle(
          dispatch(
            purchaseRequisitionsApi.endpoints.getPrWorkspace.initiate(id),
          ),
        ),
      getPrBudget: (id: string, page?: number, limit?: number) =>
        settle(
          dispatch(
            purchaseRequisitionsApi.endpoints.getPrBudget.initiate({
              id,
              page,
              limit,
            }),
          ),
        ),
      getPrRelatedDocuments: (id: string) =>
        settle(
          dispatch(
            purchaseRequisitionsApi.endpoints.getPrRelatedDocuments.initiate(
              id,
            ),
          ),
        ),
      getPrLineDetail: (id: string, lineId: string) =>
        settle(
          dispatch(
            purchaseRequisitionsApi.endpoints.getPrLineDetail.initiate({
              id,
              lineId,
            }),
          ),
        ),
      copyPurchaseRequisition: (id: string, title?: string) =>
        settle(
          dispatch(
            purchaseRequisitionsApi.endpoints.copyPurchaseRequisition.initiate({
              id,
              title,
            }),
          ),
        ),
      recallPurchaseRequisition: (id: string) =>
        settle(
          dispatch(
            purchaseRequisitionsApi.endpoints.recallPurchaseRequisition.initiate(
              id,
            ),
          ),
        ),
      revisePurchaseRequisition: (id: string) =>
        settle(
          dispatch(
            purchaseRequisitionsApi.endpoints.revisePurchaseRequisition.initiate(
              id,
            ),
          ),
        ),
      submitPurchaseRequisition: (id: string) =>
        settle(
          dispatch(
            purchaseRequisitionsApi.endpoints.submitPurchaseRequisition.initiate(
              id,
            ),
          ),
        ),
    }),
    [dispatch],
  );
}
