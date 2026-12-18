import { useMemo } from "react";
import { baseApi, settle } from "./baseApi";
import { useAppDispatch } from "../store/hooks";
import type { Paginated } from "../types/purchase-requisition";
import type { BuyerSupplierDirectoryEntry } from "./buyer-supplier-directory";

export type BuyerSupplierLink = {
  id: string;
  supplierTenantId: string;
  supplierProfileId?: string;
  legalName?: string;
  taxId?: string;
  supplierTenantName?: string;
  supplierTenantSlug?: string;
  status: string;
  categories: string[];
  createdAt: string;
  updatedAt: string;
};

/**
 * One row of the merged Suppliers master table (server-side union of
 * buyer-supplier links + unlinked directory entries).
 */
export type MergedBuyerSupplierRow =
  | (BuyerSupplierLink &
      Omit<Partial<BuyerSupplierDirectoryEntry>, "status"> & {
        rowType: "link";
        directoryProfileId?: string;
        directoryStatus?: string;
      })
  | (BuyerSupplierDirectoryEntry & { rowType: "directory" });

type InviteBuyerSupplierBody = {
  supplierTenantId?: string;
  supplierTaxId?: string;
  categories?: string[];
};

const buyerSuppliersApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listBuyerSuppliers: build.query<BuyerSupplierLink[], void>({
      query: () => ({ url: "/buyer-suppliers/me/buyer" }),
      providesTags: [{ type: "BuyerSupplier", id: "LIST" }],
    }),
    listMergedBuyerSuppliers: build.query<
      Paginated<MergedBuyerSupplierRow>,
      { page: number; limit: number; search?: string }
    >({
      query: (params) => ({ url: "/buyer-suppliers/merged", params }),
      providesTags: [{ type: "BuyerSupplier", id: "LIST" }],
    }),
    getMergedBuyerSupplier: build.query<MergedBuyerSupplierRow, string>({
      query: (id) => ({ url: `/buyer-suppliers/merged/${id}` }),
      providesTags: (_result, _error, id) => [{ type: "BuyerSupplier", id }],
    }),
    inviteBuyerSupplier: build.mutation<
      BuyerSupplierLink,
      InviteBuyerSupplierBody
    >({
      query: (body) => ({
        url: "/buyer-suppliers/invite",
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "BuyerSupplier", id: "LIST" }],
    }),
    updateBuyerSupplierCategories: build.mutation<
      BuyerSupplierLink,
      { linkId: string; categories: string[] }
    >({
      query: ({ linkId, categories }) => ({
        url: `/buyer-suppliers/${linkId}/categories`,
        method: "PATCH",
        body: { categories },
      }),
      invalidatesTags: [{ type: "BuyerSupplier", id: "LIST" }],
    }),
    updateBuyerSupplierStatus: build.mutation<
      BuyerSupplierLink,
      { linkId: string; action: "suspend" | "activate" | "blacklist" }
    >({
      query: ({ linkId, action }) => ({
        url: `/buyer-suppliers/${linkId}/status`,
        method: "PATCH",
        body: { action },
      }),
      invalidatesTags: [{ type: "BuyerSupplier", id: "LIST" }],
    }),
  }),
});

export function useBuyerSuppliersApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listBuyerSuppliers: () =>
        settle(
          dispatch(buyerSuppliersApi.endpoints.listBuyerSuppliers.initiate()),
        ),
      listMergedBuyerSuppliers: (params: {
        page: number;
        limit: number;
        search?: string;
      }) =>
        settle(
          dispatch(
            buyerSuppliersApi.endpoints.listMergedBuyerSuppliers.initiate(
              params,
            ),
          ),
        ),
      getMergedBuyerSupplier: (id: string) =>
        settle(
          dispatch(
            buyerSuppliersApi.endpoints.getMergedBuyerSupplier.initiate(id),
          ),
        ),
      inviteBuyerSupplier: (body: InviteBuyerSupplierBody) =>
        settle(
          dispatch(
            buyerSuppliersApi.endpoints.inviteBuyerSupplier.initiate(body),
          ),
        ),
      updateBuyerSupplierCategories: (linkId: string, categories: string[]) =>
        settle(
          dispatch(
            buyerSuppliersApi.endpoints.updateBuyerSupplierCategories.initiate({
              linkId,
              categories,
            }),
          ),
        ),
      updateBuyerSupplierStatus: (
        linkId: string,
        action: "suspend" | "activate" | "blacklist",
      ) =>
        settle(
          dispatch(
            buyerSuppliersApi.endpoints.updateBuyerSupplierStatus.initiate({
              linkId,
              action,
            }),
          ),
        ),
    }),
    [dispatch],
  );
}
