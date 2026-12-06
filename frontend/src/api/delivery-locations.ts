import { useMemo } from 'react';
import { baseApi, settle } from './baseApi';
import { useAppDispatch } from '../store/hooks';

export type DeliveryLocationListItem = {
  id: string;
  code?: string;
  name: string;
  city?: string;
  status: string;
};

type CreateDeliveryLocationBody = {
  code: string;
  name: string;
  addressLine1: string;
  city: string;
  country?: string;
};

const deliveryLocationsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listDeliveryLocations: build.query<DeliveryLocationListItem[], void>({
      query: () => ({ url: '/delivery-locations' }),
      providesTags: [{ type: 'DeliveryLocation', id: 'LIST' }],
    }),
    listActiveDeliveryLocations: build.query<DeliveryLocationListItem[], void>({
      query: () => ({ url: '/delivery-locations/active' }),
      providesTags: [{ type: 'DeliveryLocation', id: 'ACTIVE' }],
    }),
    createDeliveryLocation: build.mutation<
      DeliveryLocationListItem,
      CreateDeliveryLocationBody
    >({
      query: (body) => ({ url: '/delivery-locations', method: 'POST', body }),
      invalidatesTags: [
        { type: 'DeliveryLocation', id: 'LIST' },
        { type: 'DeliveryLocation', id: 'ACTIVE' },
      ],
    }),
  }),
});

export function useDeliveryLocationsApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listDeliveryLocations: () =>
        settle(
          dispatch(
            deliveryLocationsApi.endpoints.listDeliveryLocations.initiate(),
          ),
        ),
      listActiveDeliveryLocations: () =>
        settle(
          dispatch(
            deliveryLocationsApi.endpoints.listActiveDeliveryLocations.initiate(),
          ),
        ),
      createDeliveryLocation: (body: CreateDeliveryLocationBody) =>
        settle(
          dispatch(
            deliveryLocationsApi.endpoints.createDeliveryLocation.initiate(body),
          ),
        ),
    }),
    [dispatch],
  );
}
