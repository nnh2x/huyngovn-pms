import { useMemo } from 'react';
import type {
  SupplierQuotationDetail,
  SupplierQuotationListItem,
} from '../types/sourcing';
import { baseApi, settle } from './baseApi';
import { useAppDispatch } from '../store/hooks';

export type QuotationLineInput = {
  sourcingEventLineId: string;
  unitPrice: string;
  lineTotal?: string;
  taxAmount?: string;
};

type CreateQuotationBody = {
  sourcingEventSupplierInvitationId: string;
  currency?: string;
  validityDate: string;
  leadTimeDays?: number;
  lines: QuotationLineInput[];
};

type UpdateQuotationBody = {
  currency?: string;
  validityDate?: string;
  leadTimeDays?: number;
  lines?: QuotationLineInput[];
};

const supplierQuotationsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listMySupplierQuotations: build.query<SupplierQuotationListItem[], void>({
      query: () => ({ url: '/supplier-quotations/mine' }),
      providesTags: [{ type: 'SupplierQuotation', id: 'MINE' }],
    }),
    getSupplierQuotation: build.query<SupplierQuotationDetail, string>({
      query: (quotationId) => ({ url: `/supplier-quotations/${quotationId}` }),
      providesTags: (_result, _error, quotationId) => [
        { type: 'SupplierQuotation', id: quotationId },
      ],
    }),
    createSupplierQuotation: build.mutation<SupplierQuotationDetail, CreateQuotationBody>({
      query: (body) => ({ url: '/supplier-quotations', method: 'POST', body }),
      invalidatesTags: [{ type: 'SupplierQuotation', id: 'MINE' }],
    }),
    updateSupplierQuotationDraft: build.mutation<
      SupplierQuotationDetail,
      { quotationId: string; body: UpdateQuotationBody }
    >({
      query: ({ quotationId, body }) => ({
        url: `/supplier-quotations/${quotationId}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_result, _error, { quotationId }) => [
        { type: 'SupplierQuotation', id: 'MINE' },
        { type: 'SupplierQuotation', id: quotationId },
      ],
    }),
    reviseSupplierQuotation: build.mutation<unknown, string>({
      query: (quotationId) => ({
        url: `/supplier-quotations/${quotationId}/revise`,
        method: 'POST',
        body: {},
      }),
      invalidatesTags: (_result, _error, quotationId) => [
        { type: 'SupplierQuotation', id: 'MINE' },
        { type: 'SupplierQuotation', id: quotationId },
      ],
    }),
    submitSupplierQuotation: build.mutation<unknown, string>({
      query: (quotationId) => ({
        url: `/supplier-quotations/${quotationId}/submit`,
        method: 'POST',
        body: { idempotencyKey: `fe-submit-${quotationId}-${Date.now()}` },
      }),
      invalidatesTags: (_result, _error, quotationId) => [
        { type: 'SupplierQuotation', id: 'MINE' },
        { type: 'SupplierQuotation', id: quotationId },
        { type: 'SourcingEvent', id: 'LIST' },
      ],
    }),
  }),
});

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
            supplierQuotationsApi.endpoints.createSupplierQuotation.initiate(body),
          ),
        ),
      updateSupplierQuotationDraft: (
        quotationId: string,
        body: UpdateQuotationBody,
      ) =>
        settle(
          dispatch(
            supplierQuotationsApi.endpoints.updateSupplierQuotationDraft.initiate({
              quotationId,
              body,
            }),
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
