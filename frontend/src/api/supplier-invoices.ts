import { useMemo } from "react";
import type { Paginated } from "../types/purchase-requisition";
import type {
  InvoiceMatchRun,
  SupplierInvoiceDetail,
  SupplierInvoiceListItem,
} from "../types/supplier-invoice";
import { baseApi, settle, withQuery } from "./baseApi";
import { useAppDispatch } from "../store/hooks";

type PageParams = { page?: number; limit?: number; search?: string };

const supplierInvoicesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listSupplierInvoices: build.query<
      Paginated<SupplierInvoiceListItem>,
      PageParams
    >({
      query: (params) => ({ url: withQuery("/supplier-invoices", params) }),
      providesTags: [{ type: "SupplierInvoice", id: "LIST" }],
    }),
    getSupplierInvoice: build.query<SupplierInvoiceDetail, string>({
      query: (id) => ({ url: `/supplier-invoices/${id}` }),
      providesTags: (_result, _error, id) => [{ type: "SupplierInvoice", id }],
    }),
    listInvoiceMatchRuns: build.query<InvoiceMatchRun[], string>({
      query: (invoiceId) => ({
        url: `/supplier-invoices/${invoiceId}/match-runs`,
      }),
      providesTags: (_result, _error, invoiceId) => [
        { type: "SupplierInvoice", id: `${invoiceId}:matches` },
      ],
    }),
    runInvoiceMatch: build.mutation<
      InvoiceMatchRun,
      { invoiceId: string; idempotencyKey: string }
    >({
      query: ({ invoiceId, idempotencyKey }) => ({
        url: `/supplier-invoices/${invoiceId}/match-runs`,
        method: "POST",
        body: { idempotencyKey },
      }),
      invalidatesTags: (_result, _error, { invoiceId }) => [
        { type: "SupplierInvoice", id: "LIST" },
        { type: "SupplierInvoice", id: invoiceId },
        { type: "SupplierInvoice", id: `${invoiceId}:matches` },
      ],
    }),
  }),
});

export function useSupplierInvoicesApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listSupplierInvoices: (params: PageParams = {}) =>
        settle(
          dispatch(
            supplierInvoicesApi.endpoints.listSupplierInvoices.initiate(params),
          ),
        ),
      getSupplierInvoice: (id: string) =>
        settle(
          dispatch(
            supplierInvoicesApi.endpoints.getSupplierInvoice.initiate(id),
          ),
        ),
      listInvoiceMatchRuns: (invoiceId: string) =>
        settle(
          dispatch(
            supplierInvoicesApi.endpoints.listInvoiceMatchRuns.initiate(
              invoiceId,
            ),
          ),
        ),
      runInvoiceMatch: (invoiceId: string, idempotencyKey: string) =>
        settle(
          dispatch(
            supplierInvoicesApi.endpoints.runInvoiceMatch.initiate({
              invoiceId,
              idempotencyKey,
            }),
          ),
        ),
    }),
    [dispatch],
  );
}
