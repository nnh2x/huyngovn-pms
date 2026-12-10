import { useMemo } from "react";
import { baseApi, settle } from "./baseApi";
import { http } from "./client";
import { useAppDispatch } from "../store/hooks";

export type BuyerSupplierDirectoryEntry = {
  id: string;
  legalName: string;
  taxId: string;
  legalAddress: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  bankName: string | null;
  bankAccountNumber: string | null;
  bankAccountName: string | null;
  categories: string[];
  status: "draft" | "pending_review" | "approved" | "rejected";
  initialPasswordPending: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ApprovedBuyerSupplierDirectoryEntry =
  BuyerSupplierDirectoryEntry & {
    supplierEmail: string;
    initialPassword: string;
  };

export type CreateBuyerSupplierDirectoryEntryBody = Pick<
  BuyerSupplierDirectoryEntry,
  | "legalName"
  | "taxId"
  | "legalAddress"
  | "contactName"
  | "contactEmail"
  | "contactPhone"
  | "categories"
> & {
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountName?: string;
};

const buyerSupplierDirectoryApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listBuyerSupplierDirectory: build.query<
      BuyerSupplierDirectoryEntry[],
      void
    >({
      query: () => ({ url: "/buyer-suppliers/directory" }),
      providesTags: [{ type: "BuyerSupplier", id: "DIRECTORY" }],
    }),
    createBuyerSupplierDirectoryEntry: build.mutation<
      BuyerSupplierDirectoryEntry,
      CreateBuyerSupplierDirectoryEntryBody
    >({
      query: (body) => ({
        url: "/buyer-suppliers/directory",
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "BuyerSupplier", id: "DIRECTORY" }],
    }),
    updateBuyerSupplierDirectoryEntry: build.mutation<
      BuyerSupplierDirectoryEntry,
      { id: string; body: Partial<CreateBuyerSupplierDirectoryEntryBody> }
    >({
      query: ({ id, body }) => ({
        url: `/buyer-suppliers/directory/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: [{ type: "BuyerSupplier", id: "DIRECTORY" }],
    }),
    deleteBuyerSupplierDirectoryEntry: build.mutation<unknown, string>({
      query: (id) => ({
        url: `/buyer-suppliers/directory/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: [
        { type: "BuyerSupplier", id: "DIRECTORY" },
        { type: "BuyerSupplier", id: "LIST" },
      ],
    }),
  }),
});

export function useBuyerSupplierDirectoryApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listBuyerSupplierDirectory: () =>
        settle(
          dispatch(
            buyerSupplierDirectoryApi.endpoints.listBuyerSupplierDirectory.initiate(),
          ),
        ),
      createBuyerSupplierDirectoryEntry: (
        body: CreateBuyerSupplierDirectoryEntryBody,
      ) =>
        settle(
          dispatch(
            buyerSupplierDirectoryApi.endpoints.createBuyerSupplierDirectoryEntry.initiate(
              body,
            ),
          ),
        ),
      updateBuyerSupplierDirectoryEntry: (
        id: string,
        body: Partial<CreateBuyerSupplierDirectoryEntryBody>,
      ) =>
        settle(
          dispatch(
            buyerSupplierDirectoryApi.endpoints.updateBuyerSupplierDirectoryEntry.initiate(
              { id, body },
            ),
          ),
        ),
      deleteBuyerSupplierDirectoryEntry: (id: string) =>
        settle(
          dispatch(
            buyerSupplierDirectoryApi.endpoints.deleteBuyerSupplierDirectoryEntry.initiate(
              id,
            ),
          ),
        ),
      approveBuyerSupplierDirectoryEntry: async (id: string) => {
        const response = await http.post<ApprovedBuyerSupplierDirectoryEntry>(
          `/buyer-suppliers/directory/${id}/approve`,
        );
        dispatch(
          baseApi.util.invalidateTags([
            { type: "BuyerSupplier", id: "DIRECTORY" },
          ]),
        );
        return response.data;
      },
      reissueInitialSupplierPassword: async (id: string) => {
        const response = await http.post<ApprovedBuyerSupplierDirectoryEntry>(
          `/buyer-suppliers/directory/${id}/initial-password`,
        );
        dispatch(
          baseApi.util.invalidateTags([
            { type: "BuyerSupplier", id: "DIRECTORY" },
          ]),
        );
        return response.data;
      },
    }),
    [dispatch],
  );
}
