import { useMemo } from "react";
import { baseApi, settle } from "./baseApi";
import type { Paginated } from "../types/purchase-requisition";
import { useAppDispatch } from "../store/hooks";

export type DeliveryLocationListItem = {
  id: string;
  code?: string;
  name: string;
  addressLine1?: string;
  addressLine2?: string | null;
  city?: string;
  postalCode?: string | null;
  country?: string;
  status: string;
};

type UpdateDeliveryLocationBody = {
  name?: string;
  addressLine1?: string;
  city?: string;
  country?: string;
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
      query: () => ({ url: "/delivery-locations" }),
      providesTags: [{ type: "DeliveryLocation", id: "LIST" }],
    }),
    listDeliveryLocationsPaged: build.query<
      Paginated<DeliveryLocationListItem>,
      { page: number; limit: number; search?: string }
    >({
      query: (params) => ({ url: "/delivery-locations", params }),
      providesTags: [{ type: "DeliveryLocation", id: "LIST" }],
    }),
    listActiveDeliveryLocations: build.query<DeliveryLocationListItem[], void>({
      query: () => ({ url: "/delivery-locations/active" }),
      providesTags: [{ type: "DeliveryLocation", id: "ACTIVE" }],
    }),
    updateDeliveryLocation: build.mutation<
      DeliveryLocationListItem,
      { id: string; body: UpdateDeliveryLocationBody }
    >({
      query: ({ id, body }) => ({
        url: `/delivery-locations/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: [
        { type: "DeliveryLocation", id: "LIST" },
        { type: "DeliveryLocation", id: "ACTIVE" },
      ],
    }),
    deleteDeliveryLocation: build.mutation<unknown, string>({
      query: (id) => ({ url: `/delivery-locations/${id}`, method: "DELETE" }),
      invalidatesTags: [
        { type: "DeliveryLocation", id: "LIST" },
        { type: "DeliveryLocation", id: "ACTIVE" },
      ],
    }),
    createDeliveryLocation: build.mutation<
      DeliveryLocationListItem,
      CreateDeliveryLocationBody
    >({
      query: (body) => ({ url: "/delivery-locations", method: "POST", body }),
      invalidatesTags: [
        { type: "DeliveryLocation", id: "LIST" },
        { type: "DeliveryLocation", id: "ACTIVE" },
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
      listDeliveryLocationsPaged: (params: {
        page: number;
        limit: number;
        search?: string;
      }) =>
        settle(
          dispatch(
            deliveryLocationsApi.endpoints.listDeliveryLocationsPaged.initiate(
              params,
            ),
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
            deliveryLocationsApi.endpoints.createDeliveryLocation.initiate(
              body,
            ),
          ),
        ),
      updateDeliveryLocation: (id: string, body: UpdateDeliveryLocationBody) =>
        settle(
          dispatch(
            deliveryLocationsApi.endpoints.updateDeliveryLocation.initiate({
              id,
              body,
            }),
          ),
        ),
      deleteDeliveryLocation: (id: string) =>
        settle(
          dispatch(
            deliveryLocationsApi.endpoints.deleteDeliveryLocation.initiate(id),
          ),
        ),
    }),
    [dispatch],
  );
}
