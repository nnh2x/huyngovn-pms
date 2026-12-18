import { useMemo } from "react";
import type { Paginated } from "../types/purchase-requisition";
import type {
  DeliveryShipment,
  GoodsReceipt,
  PoChangeHistory,
  PoConfirmationEvent,
  PurchaseOrderDetail,
  PurchaseOrderListItem,
  SupplierPoConfirmationAction,
} from "../types/purchase-order";
import { baseApi, settle, withQuery } from "./baseApi";
import { useAppDispatch } from "../store/hooks";

type PageParams = { page?: number; limit?: number; search?: string };
export type PurchaseOrderSourceDocument = {
  purchaseOrderLineId: string;
  purchaseRequisitionId: string | null;
  purchaseRequisitionLineId: string;
  sourcingEventLineId: string | null;
  awardLineId: string | null;
  quotationId: string | null;
  quotationLineId: string | null;
  quantity: string | null;
  unitPrice: string;
  /** Display fields enriched by the backend (document numbers, item/UoM). */
  itemCode?: string | null;
  itemName?: string | null;
  uom?: string | null;
  prNumber?: string | null;
  prLineNumber?: number | null;
  rfqNumber?: string | null;
  awardNumber?: string | null;
  quotationNumber?: string | null;
  estimatedUnitPrice?: string | null;
  priceVariance?: string | null;
  shippingAmount: string;
  taxAmount: string;
  totalAmount: string;
};
export type PurchaseOrderDeliverySchedule = {
  id: string;
  purchaseOrderLineId: string;
  deliveryLocationId: string;
  deliveryLocationName: string | null;
  deliveryAddressSnapshot: string | null;
  scheduledQuantity: string;
  shippingAmount: string;
  requestedDeliveryDate: string | null;
};
export type CreatePurchaseOrderFromPrBody = {
  supplierId: string;
  idempotencyKey: string;
  poDate?: string;
  poType?: string;
  paymentTerms?: string;
  deliveryLocationId?: string;
  lines: {
    prLineId: string;
    quantity: string;
    unitPrice: string;
    taxAmount?: string;
    shippingAmount?: string;
  }[];
};

type SupplierConfirmationBody = {
  action: SupplierPoConfirmationAction;
  idempotencyKey: string;
  message?: string;
  proposedDeliveryDate?: string;
};

type BuyerRespondBody = { idempotencyKey: string; message: string };
type CancelPoBody = { idempotencyKey: string; reason: string };
type CreateGrnBody = {
  idempotencyKey: string;
  deliveryLocationId: string;
  deliveryShipmentId?: string;
  lines: {
    purchaseOrderLineId: string;
    quantityAccepted: string;
    quantityRejected?: string;
  }[];
};

const poTags = (id: string) => [
  { type: "PurchaseOrder" as const, id: "LIST" },
  { type: "PurchaseOrder" as const, id: "MINE" },
  { type: "PurchaseOrder" as const, id },
  { type: "ProcurementDashboard" as const, id: "CURRENT" },
];

const purchaseOrdersApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    createPurchaseOrderFromPr: build.mutation<
      { purchaseOrders: PurchaseOrderDetail[] },
      { prId: string; body: CreatePurchaseOrderFromPrBody }
    >({
      query: ({ prId, body }) => ({
        url: `/purchase-orders/from-pr/${prId}`,
        method: "POST",
        body,
      }),
      invalidatesTags: [
        { type: "PurchaseOrder", id: "LIST" },
        { type: "PurchaseRequisition", id: "LIST" },
        { type: "ProcurementDashboard", id: "CURRENT" },
      ],
    }),
    listPurchaseOrders: build.query<
      Paginated<PurchaseOrderListItem>,
      PageParams
    >({
      query: (params) => ({
        url: withQuery("/purchase-orders", params),
      }),
      providesTags: [{ type: "PurchaseOrder", id: "LIST" }],
    }),
    listMyPurchaseOrders: build.query<PurchaseOrderListItem[], void>({
      query: () => ({ url: "/purchase-orders/mine" }),
      providesTags: [{ type: "PurchaseOrder", id: "MINE" }],
    }),
    getPurchaseOrder: build.query<PurchaseOrderDetail, string>({
      query: (id) => ({ url: `/purchase-orders/${id}` }),
      providesTags: (_result, _error, id) => [{ type: "PurchaseOrder", id }],
    }),
    getPoChangeHistory: build.query<PoChangeHistory, string>({
      query: (id) => ({ url: `/purchase-orders/${id}/change-history` }),
      providesTags: (_result, _error, id) => [
        { type: "PurchaseOrder", id: `${id}:history` },
      ],
    }),
    getPoSourceDocuments: build.query<PurchaseOrderSourceDocument[], string>({
      query: (id) => ({ url: `/purchase-orders/${id}/source-documents` }),
      providesTags: (_result, _error, id) => [
        { type: "PurchaseOrder", id: `${id}:sources` },
      ],
    }),
    getPoDeliverySchedules: build.query<
      PurchaseOrderDeliverySchedule[],
      string
    >({
      query: (id) => ({ url: `/purchase-orders/${id}/delivery-schedules` }),
      providesTags: (_result, _error, id) => [
        { type: "PurchaseOrder", id: `${id}:schedules` },
      ],
    }),
    listPoDeliveryShipments: build.query<DeliveryShipment[], string>({
      query: (purchaseOrderId) => ({
        url: `/purchase-orders/${purchaseOrderId}/delivery-shipments`,
      }),
      providesTags: (_result, _error, id) => [
        { type: "PurchaseOrder", id: `${id}:shipments` },
      ],
    }),
    listPoGoodsReceipts: build.query<GoodsReceipt[], string>({
      query: (purchaseOrderId) => ({
        url: `/purchase-orders/${purchaseOrderId}/goods-receipts`,
      }),
      providesTags: (_result, _error, id) => [
        { type: "GoodsReceipt", id: `PO:${id}` },
      ],
    }),
    listPoConfirmationEvents: build.query<PoConfirmationEvent[], string>({
      query: (purchaseOrderId) => ({
        url: `/purchase-orders/${purchaseOrderId}/confirmation-events`,
      }),
      providesTags: (_result, _error, id) => [
        { type: "PurchaseOrder", id: `${id}:confirmations` },
      ],
    }),
    submitSupplierPoConfirmation: build.mutation<
      PoConfirmationEvent,
      { purchaseOrderId: string; body: SupplierConfirmationBody }
    >({
      query: ({ purchaseOrderId, body }) => ({
        url: `/purchase-orders/${purchaseOrderId}/supplier-confirmation`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_result, _error, { purchaseOrderId }) => [
        ...poTags(purchaseOrderId),
        { type: "PurchaseOrder", id: `${purchaseOrderId}:confirmations` },
      ],
    }),
    submitBuyerPoConfirmationRespond: build.mutation<
      PoConfirmationEvent,
      { purchaseOrderId: string; body: BuyerRespondBody }
    >({
      query: ({ purchaseOrderId, body }) => ({
        url: `/purchase-orders/${purchaseOrderId}/confirmation/respond`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_result, _error, { purchaseOrderId }) => [
        ...poTags(purchaseOrderId),
        { type: "PurchaseOrder", id: `${purchaseOrderId}:confirmations` },
      ],
    }),
    cancelPurchaseOrder: build.mutation<
      PurchaseOrderDetail,
      { purchaseOrderId: string; body: CancelPoBody }
    >({
      query: ({ purchaseOrderId, body }) => ({
        url: `/purchase-orders/${purchaseOrderId}/cancel`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_result, _error, { purchaseOrderId }) =>
        poTags(purchaseOrderId),
    }),
    commitPurchaseOrderBudget: build.mutation<
      unknown,
      { purchaseOrderId: string; idempotencyKey: string }
    >({
      query: ({ purchaseOrderId, idempotencyKey }) => ({
        url: `/purchase-orders/${purchaseOrderId}/commit-budget`,
        method: "POST",
        body: { idempotencyKey },
      }),
      invalidatesTags: (_result, _error, { purchaseOrderId }) =>
        poTags(purchaseOrderId),
    }),
    submitPurchaseOrder: build.mutation<
      PurchaseOrderDetail,
      { purchaseOrderId: string; idempotencyKey: string }
    >({
      query: ({ purchaseOrderId, idempotencyKey }) => ({
        url: `/purchase-orders/${purchaseOrderId}/submit`,
        method: "POST",
        body: { idempotencyKey },
      }),
      invalidatesTags: (_result, _error, { purchaseOrderId }) => [
        ...poTags(purchaseOrderId),
        { type: "ApprovalInstance", id: "INBOX" },
        {
          type: "ApprovalInstance",
          id: `purchase_order:${purchaseOrderId}`,
        },
      ],
    }),
    createPoGoodsReceipt: build.mutation<
      { id: string; documentNumber: string; status: string },
      { purchaseOrderId: string; body: CreateGrnBody }
    >({
      query: ({ purchaseOrderId, body }) => ({
        url: `/purchase-orders/${purchaseOrderId}/goods-receipts`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_result, _error, { purchaseOrderId }) => [
        ...poTags(purchaseOrderId),
        { type: "GoodsReceipt", id: "LIST" },
        { type: "GoodsReceipt", id: `PO:${purchaseOrderId}` },
      ],
    }),
  }),
});

export function usePurchaseOrdersApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      createPurchaseOrderFromPr: (
        prId: string,
        body: CreatePurchaseOrderFromPrBody,
      ) =>
        settle(
          dispatch(
            purchaseOrdersApi.endpoints.createPurchaseOrderFromPr.initiate({
              prId,
              body,
            }),
          ),
        ),
      listPurchaseOrders: (params: PageParams = {}) =>
        settle(
          dispatch(
            purchaseOrdersApi.endpoints.listPurchaseOrders.initiate(params),
          ),
        ),
      listMyPurchaseOrders: () =>
        settle(
          dispatch(purchaseOrdersApi.endpoints.listMyPurchaseOrders.initiate()),
        ),
      getPurchaseOrder: (id: string) =>
        settle(
          dispatch(
            purchaseOrdersApi.endpoints.getPurchaseOrder.initiate(id, {
              forceRefetch: true,
            }),
          ),
        ),
      commitPurchaseOrderBudget: (
        purchaseOrderId: string,
        idempotencyKey: string,
      ) =>
        settle(
          dispatch(
            purchaseOrdersApi.endpoints.commitPurchaseOrderBudget.initiate({
              purchaseOrderId,
              idempotencyKey,
            }),
          ),
        ),
      submitPurchaseOrder: (purchaseOrderId: string, idempotencyKey: string) =>
        settle(
          dispatch(
            purchaseOrdersApi.endpoints.submitPurchaseOrder.initiate({
              purchaseOrderId,
              idempotencyKey,
            }),
          ),
        ),
      getPoChangeHistory: (id: string) =>
        settle(
          dispatch(purchaseOrdersApi.endpoints.getPoChangeHistory.initiate(id)),
        ),
      getPoSourceDocuments: (id: string) =>
        settle(
          dispatch(
            purchaseOrdersApi.endpoints.getPoSourceDocuments.initiate(id, {
              forceRefetch: true,
            }),
          ),
        ),
      getPoDeliverySchedules: (id: string) =>
        settle(
          dispatch(
            purchaseOrdersApi.endpoints.getPoDeliverySchedules.initiate(id, {
              forceRefetch: true,
            }),
          ),
        ),
      listPoDeliveryShipments: (purchaseOrderId: string) =>
        settle(
          dispatch(
            purchaseOrdersApi.endpoints.listPoDeliveryShipments.initiate(
              purchaseOrderId,
            ),
          ),
        ),
      listPoGoodsReceipts: (purchaseOrderId: string) =>
        settle(
          dispatch(
            purchaseOrdersApi.endpoints.listPoGoodsReceipts.initiate(
              purchaseOrderId,
            ),
          ),
        ),
      listPoConfirmationEvents: (purchaseOrderId: string) =>
        settle(
          dispatch(
            purchaseOrdersApi.endpoints.listPoConfirmationEvents.initiate(
              purchaseOrderId,
            ),
          ),
        ),
      submitSupplierPoConfirmation: (
        purchaseOrderId: string,
        body: SupplierConfirmationBody,
      ) =>
        settle(
          dispatch(
            purchaseOrdersApi.endpoints.submitSupplierPoConfirmation.initiate({
              purchaseOrderId,
              body,
            }),
          ),
        ),
      submitBuyerPoConfirmationRespond: (
        purchaseOrderId: string,
        body: BuyerRespondBody,
      ) =>
        settle(
          dispatch(
            purchaseOrdersApi.endpoints.submitBuyerPoConfirmationRespond.initiate(
              {
                purchaseOrderId,
                body,
              },
            ),
          ),
        ),
      cancelPurchaseOrder: (purchaseOrderId: string, body: CancelPoBody) =>
        settle(
          dispatch(
            purchaseOrdersApi.endpoints.cancelPurchaseOrder.initiate({
              purchaseOrderId,
              body,
            }),
          ),
        ),
      createPoGoodsReceipt: (purchaseOrderId: string, body: CreateGrnBody) =>
        settle(
          dispatch(
            purchaseOrdersApi.endpoints.createPoGoodsReceipt.initiate({
              purchaseOrderId,
              body,
            }),
          ),
        ),
    }),
    [dispatch],
  );
}
