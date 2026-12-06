import { useMemo } from 'react';
import { baseApi, settle } from './baseApi';
import { useAppDispatch } from '../store/hooks';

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
  status: 'draft';
  createdAt: string;
  updatedAt: string;
};

export type CreateBuyerSupplierDirectoryEntryBody = Pick<
  BuyerSupplierDirectoryEntry,
  | 'legalName'
  | 'taxId'
  | 'legalAddress'
  | 'contactName'
  | 'contactEmail'
  | 'contactPhone'
  | 'categories'
> & {
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountName?: string;
};

const buyerSupplierDirectoryApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listBuyerSupplierDirectory: build.query<BuyerSupplierDirectoryEntry[], void>({
      query: () => ({ url: '/buyer-suppliers/directory' }),
      providesTags: [{ type: 'BuyerSupplier', id: 'DIRECTORY' }],
    }),
    createBuyerSupplierDirectoryEntry: build.mutation<
      BuyerSupplierDirectoryEntry,
      CreateBuyerSupplierDirectoryEntryBody
    >({
      query: (body) => ({
        url: '/buyer-suppliers/directory',
        method: 'POST',
        body,
      }),
      invalidatesTags: [{ type: 'BuyerSupplier', id: 'DIRECTORY' }],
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
    }),
    [dispatch],
  );
}
