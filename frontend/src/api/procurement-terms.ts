import { useMemo } from "react";
import { baseApi, settle, withQuery } from "./baseApi";
import { useAppDispatch } from "../store/hooks";
import type {
  DeliveryTerm,
  PaymentMethod,
  PaymentTerm,
  ShippingMethod,
} from "../types/procurement-terms";

const BASE = "/procurement-terms";

type ListParams = {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  paymentType?: string;
  activeOnly?: boolean;
};

export type CreatePaymentTermBody = {
  code: string;
  name: string;
  description?: string;
  paymentType: string;
  paymentMethodId: string;
  earlyPaymentDiscount?: string;
  earlyPaymentDays?: number;
  additionalTerms?: string;
  isDefault?: boolean;
  status?: string;
  schedules: Array<{
    sequence?: number;
    milestoneName: string;
    paymentPercentage: string;
    paymentTrigger: string;
    customTriggerDescription?: string;
    dueDays?: number;
    remark?: string;
  }>;
};

export type UpdatePaymentTermBody = Partial<
  Omit<CreatePaymentTermBody, "code">
> & {
  schedules?: CreatePaymentTermBody["schedules"];
};

export type CreateDeliveryTermBody = Omit<
  DeliveryTerm,
  "id" | "createdAt" | "updatedAt"
> & {
  code: string;
  name: string;
};

export type UpdateDeliveryTermBody = Partial<CreateDeliveryTermBody>;

const procurementTermsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listPaymentMethods: build.query<
      PaymentMethod[],
      { activeOnly?: boolean } | void
    >({
      query: (params) => ({
        url: withQuery(`${BASE}/payment-methods`, {
          activeOnly: params?.activeOnly ? "true" : undefined,
        }),
      }),
      providesTags: [{ type: "ProcurementTerm", id: "METHODS" }],
    }),
    listShippingMethods: build.query<
      ShippingMethod[],
      { activeOnly?: boolean } | void
    >({
      query: (params) => ({
        url: withQuery(`${BASE}/shipping-methods`, {
          activeOnly: params?.activeOnly ? "true" : undefined,
        }),
      }),
      providesTags: [{ type: "ProcurementTerm", id: "METHODS" }],
    }),
    listPaymentTerms: build.query<
      {
        data: PaymentTerm[];
        meta: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
        };
      },
      ListParams
    >({
      query: (params) => ({ url: `${BASE}/payment-terms`, params }),
      providesTags: [{ type: "ProcurementTerm", id: "PAYMENT_LIST" }],
    }),
    listActivePaymentTerms: build.query<PaymentTerm[], void>({
      query: () => ({ url: `${BASE}/payment-terms/active` }),
      providesTags: [{ type: "ProcurementTerm", id: "PAYMENT_LIST" }],
    }),
    getPaymentTerm: build.query<PaymentTerm, string>({
      query: (id) => ({ url: `${BASE}/payment-terms/${id}` }),
      providesTags: (_r, _e, id) => [{ type: "ProcurementTerm", id }],
    }),
    createPaymentTerm: build.mutation<PaymentTerm, CreatePaymentTermBody>({
      query: (body) => ({ url: `${BASE}/payment-terms`, method: "POST", body }),
      invalidatesTags: [{ type: "ProcurementTerm", id: "PAYMENT_LIST" }],
    }),
    updatePaymentTerm: build.mutation<
      PaymentTerm,
      { id: string; body: UpdatePaymentTermBody }
    >({
      query: ({ id, body }) => ({
        url: `${BASE}/payment-terms/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (_r, _e, a) => [
        { type: "ProcurementTerm", id: a.id },
        { type: "ProcurementTerm", id: "PAYMENT_LIST" },
      ],
    }),
    duplicatePaymentTerm: build.mutation<
      PaymentTerm,
      { id: string; code?: string; name?: string }
    >({
      query: ({ id, ...body }) => ({
        url: `${BASE}/payment-terms/${id}/duplicate`,
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "ProcurementTerm", id: "PAYMENT_LIST" }],
    }),
    deletePaymentTerm: build.mutation<unknown, string>({
      query: (id) => ({ url: `${BASE}/payment-terms/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "ProcurementTerm", id: "PAYMENT_LIST" }],
    }),
    listDeliveryTerms: build.query<
      {
        data: DeliveryTerm[];
        meta: {
          page: number;
          limit: number;
          total: number;
          totalPages: number;
        };
      },
      ListParams
    >({
      query: (params) => ({ url: `${BASE}/delivery-terms`, params }),
      providesTags: [{ type: "ProcurementTerm", id: "DELIVERY_LIST" }],
    }),
    listActiveDeliveryTerms: build.query<DeliveryTerm[], void>({
      query: () => ({ url: `${BASE}/delivery-terms/active` }),
      providesTags: [{ type: "ProcurementTerm", id: "DELIVERY_LIST" }],
    }),
    getDeliveryTerm: build.query<DeliveryTerm, string>({
      query: (id) => ({ url: `${BASE}/delivery-terms/${id}` }),
      providesTags: (_r, _e, id) => [{ type: "ProcurementTerm", id }],
    }),
    createDeliveryTerm: build.mutation<DeliveryTerm, CreateDeliveryTermBody>({
      query: (body) => ({
        url: `${BASE}/delivery-terms`,
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "ProcurementTerm", id: "DELIVERY_LIST" }],
    }),
    updateDeliveryTerm: build.mutation<
      DeliveryTerm,
      { id: string; body: UpdateDeliveryTermBody }
    >({
      query: ({ id, body }) => ({
        url: `${BASE}/delivery-terms/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (_r, _e, a) => [
        { type: "ProcurementTerm", id: a.id },
        { type: "ProcurementTerm", id: "DELIVERY_LIST" },
      ],
    }),
    duplicateDeliveryTerm: build.mutation<
      DeliveryTerm,
      { id: string; code?: string; name?: string }
    >({
      query: ({ id, ...body }) => ({
        url: `${BASE}/delivery-terms/${id}/duplicate`,
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "ProcurementTerm", id: "DELIVERY_LIST" }],
    }),
    deleteDeliveryTerm: build.mutation<unknown, string>({
      query: (id) => ({
        url: `${BASE}/delivery-terms/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: [{ type: "ProcurementTerm", id: "DELIVERY_LIST" }],
    }),
  }),
});

export function useProcurementTermsApi() {
  const dispatch = useAppDispatch();
  return useMemo(() => {
    const ep = procurementTermsApi.endpoints;
    return {
      listPaymentMethods: (p?: { activeOnly?: boolean }) =>
        settle(dispatch(ep.listPaymentMethods.initiate(p ?? {}))),
      listShippingMethods: (p?: { activeOnly?: boolean }) =>
        settle(dispatch(ep.listShippingMethods.initiate(p ?? {}))),
      listPaymentTerms: (p: ListParams) =>
        settle(dispatch(ep.listPaymentTerms.initiate(p))),
      listActivePaymentTerms: () =>
        settle(dispatch(ep.listActivePaymentTerms.initiate())),
      getPaymentTerm: (id: string) =>
        settle(dispatch(ep.getPaymentTerm.initiate(id))),
      createPaymentTerm: (b: CreatePaymentTermBody) =>
        settle(dispatch(ep.createPaymentTerm.initiate(b))),
      updatePaymentTerm: (a: { id: string; body: UpdatePaymentTermBody }) =>
        settle(dispatch(ep.updatePaymentTerm.initiate(a))),
      duplicatePaymentTerm: (a: { id: string; code?: string; name?: string }) =>
        settle(dispatch(ep.duplicatePaymentTerm.initiate(a))),
      deletePaymentTerm: (id: string) =>
        settle(dispatch(ep.deletePaymentTerm.initiate(id))),
      listDeliveryTerms: (p: ListParams) =>
        settle(dispatch(ep.listDeliveryTerms.initiate(p))),
      listActiveDeliveryTerms: () =>
        settle(dispatch(ep.listActiveDeliveryTerms.initiate())),
      getDeliveryTerm: (id: string) =>
        settle(dispatch(ep.getDeliveryTerm.initiate(id))),
      createDeliveryTerm: (b: CreateDeliveryTermBody) =>
        settle(dispatch(ep.createDeliveryTerm.initiate(b))),
      updateDeliveryTerm: (a: { id: string; body: UpdateDeliveryTermBody }) =>
        settle(dispatch(ep.updateDeliveryTerm.initiate(a))),
      duplicateDeliveryTerm: (a: {
        id: string;
        code?: string;
        name?: string;
      }) => settle(dispatch(ep.duplicateDeliveryTerm.initiate(a))),
      deleteDeliveryTerm: (id: string) =>
        settle(dispatch(ep.deleteDeliveryTerm.initiate(id))),
    };
  }, [dispatch]);
}
