import { useMemo } from "react";
import { baseApi, settle } from "./baseApi";
import { useAppDispatch } from "../store/hooks";

export type PaymentRequest = {
  id: string;
  status: string;
  paymentAmount: string;
  paymentReference: string | null;
  createdAt: string;
};

type CreatePaymentBody = {
  idempotencyKey: string;
  paymentAmount: string;
  paymentReference?: string;
};

const paymentRequestsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listInvoicePaymentRequests: build.query<PaymentRequest[], string>({
      query: (invoiceId) => ({
        url: `/supplier-invoices/${invoiceId}/payment-requests`,
      }),
      providesTags: (_result, _error, invoiceId) => [
        { type: "PaymentRequest", id: `INVOICE:${invoiceId}` },
      ],
    }),
    createInvoicePaymentRequest: build.mutation<
      PaymentRequest,
      { invoiceId: string; body: CreatePaymentBody }
    >({
      query: ({ invoiceId, body }) => ({
        url: `/supplier-invoices/${invoiceId}/payment-requests`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_result, _error, { invoiceId }) => [
        { type: "PaymentRequest", id: `INVOICE:${invoiceId}` },
        { type: "SupplierInvoice", id: invoiceId },
      ],
    }),
    postPaymentRequest: build.mutation<
      PaymentRequest,
      { paymentRequestId: string; idempotencyKey: string; invoiceId?: string }
    >({
      query: ({ paymentRequestId, idempotencyKey }) => ({
        url: `/payment-requests/${paymentRequestId}/post`,
        method: "POST",
        body: { idempotencyKey },
      }),
      invalidatesTags: [
        { type: "PaymentRequest" },
        { type: "SupplierInvoice" },
      ],
    }),
  }),
});

export function usePaymentRequestsApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listInvoicePaymentRequests: (invoiceId: string) =>
        settle(
          dispatch(
            paymentRequestsApi.endpoints.listInvoicePaymentRequests.initiate(
              invoiceId,
            ),
          ),
        ),
      createInvoicePaymentRequest: (
        invoiceId: string,
        body: CreatePaymentBody,
      ) =>
        settle(
          dispatch(
            paymentRequestsApi.endpoints.createInvoicePaymentRequest.initiate({
              invoiceId,
              body,
            }),
          ),
        ),
      postPaymentRequest: (paymentRequestId: string, idempotencyKey: string) =>
        settle(
          dispatch(
            paymentRequestsApi.endpoints.postPaymentRequest.initiate({
              paymentRequestId,
              idempotencyKey,
            }),
          ),
        ),
    }),
    [dispatch],
  );
}
