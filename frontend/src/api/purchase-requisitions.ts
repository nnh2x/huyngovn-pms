import { useMemo } from 'react';
import type {
  Paginated,
  PurchaseRequisitionDetail,
  PurchaseRequisitionListItem,
} from '../types/purchase-requisition';
import { baseApi, settle, withQuery } from './baseApi';
import { useAppDispatch } from '../store/hooks';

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
  requisitionType: 'goods' | 'service' | 'mixed';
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
    lineType?: 'goods' | 'service' | 'delivery';
    deliveryLocationId?: string;
    deliveryAllocations?: { deliveryLocationId: string; quantity: number; deliveryFeeAmount?: number }[];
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
        url: withQuery('/purchase-requisitions', params),
      }),
      providesTags: [{ type: 'PurchaseRequisition', id: 'LIST' }],
    }),
    getPurchaseRequisition: build.query<PurchaseRequisitionDetail, string>({
      query: (id) => ({ url: `/purchase-requisitions/${id}` }),
      providesTags: (_result, _error, id) => [
        { type: 'PurchaseRequisition', id },
      ],
    }),
    createPurchaseRequisition: build.mutation<
      PurchaseRequisitionDetail,
      CreatePurchaseRequisitionBody
    >({
      query: (body) => ({ url: '/purchase-requisitions', method: 'POST', body }),
      invalidatesTags: [
        { type: 'PurchaseRequisition', id: 'LIST' },
        { type: 'ProcurementDashboard', id: 'CURRENT' },
      ],
    }),
    submitPurchaseRequisition: build.mutation<PurchaseRequisitionDetail, string>({
      query: (id) => ({
        url: `/purchase-requisitions/${id}/submit`,
        method: 'POST',
        body: { idempotencyKey: crypto.randomUUID() },
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: 'PurchaseRequisition', id: 'LIST' },
        { type: 'PurchaseRequisition', id },
        { type: 'ProcurementDashboard', id: 'CURRENT' },
        { type: 'ApprovalInstance', id: 'INBOX' },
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
            purchaseRequisitionsApi.endpoints.getPurchaseRequisition.initiate(id),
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
