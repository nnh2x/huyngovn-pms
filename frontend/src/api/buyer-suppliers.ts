import { useMemo } from 'react';
import { baseApi, settle } from './baseApi';
import { useAppDispatch } from '../store/hooks';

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

type InviteBuyerSupplierBody = {
  supplierTenantId?: string;
  supplierTaxId?: string;
  categories?: string[];
};

const buyerSuppliersApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listBuyerSuppliers: build.query<BuyerSupplierLink[], void>({
      query: () => ({ url: '/buyer-suppliers/me/buyer' }),
      providesTags: [{ type: 'BuyerSupplier', id: 'LIST' }],
    }),
    inviteBuyerSupplier: build.mutation<BuyerSupplierLink, InviteBuyerSupplierBody>({
      query: (body) => ({ url: '/buyer-suppliers/invite', method: 'POST', body }),
      invalidatesTags: [{ type: 'BuyerSupplier', id: 'LIST' }],
    }),
    updateBuyerSupplierCategories: build.mutation<
      BuyerSupplierLink,
      { linkId: string; categories: string[] }
    >({
      query: ({ linkId, categories }) => ({
        url: `/buyer-suppliers/${linkId}/categories`,
        method: 'PATCH',
        body: { categories },
      }),
      invalidatesTags: [{ type: 'BuyerSupplier', id: 'LIST' }],
    }),
    updateBuyerSupplierStatus: build.mutation<
      BuyerSupplierLink,
      { linkId: string; action: 'suspend' | 'activate' | 'blacklist' }
    >({
      query: ({ linkId, action }) => ({
        url: `/buyer-suppliers/${linkId}/status`,
        method: 'PATCH',
        body: { action },
      }),
      invalidatesTags: [{ type: 'BuyerSupplier', id: 'LIST' }],
    }),
  }),
});

export function useBuyerSuppliersApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listBuyerSuppliers: () =>
        settle(dispatch(buyerSuppliersApi.endpoints.listBuyerSuppliers.initiate())),
      inviteBuyerSupplier: (body: InviteBuyerSupplierBody) =>
        settle(
          dispatch(buyerSuppliersApi.endpoints.inviteBuyerSupplier.initiate(body)),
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
        action: 'suspend' | 'activate' | 'blacklist',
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
