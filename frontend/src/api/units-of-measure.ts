import { useMemo } from "react";
import { baseApi, settle } from "./baseApi";
import type { Paginated } from "../types/purchase-requisition";
import { useAppDispatch } from "../store/hooks";

export type UnitOfMeasure = {
  id: string;
  code: string;
  name: string;
  decimalPrecision: number;
  status: string;
};

export type UomConversion = {
  id: string;
  fromUomId: string;
  toUomId: string;
  factor: string;
};

type CreateUomBody = { code: string; name: string; decimalPrecision?: number };
type UpdateUomBody = { name?: string; status?: "active" | "inactive" };
type CreateConversionBody = {
  fromUomId: string;
  toUomId: string;
  factor: number;
};

const unitsOfMeasureApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listUnitsOfMeasure: build.query<UnitOfMeasure[], void>({
      query: () => ({ url: "/units-of-measure" }),
      providesTags: [{ type: "UnitOfMeasure", id: "LIST" }],
    }),
    listUnitsOfMeasurePaged: build.query<
      Paginated<UnitOfMeasure>,
      { page: number; limit: number; search?: string }
    >({
      query: (params) => ({ url: "/units-of-measure", params }),
      providesTags: [{ type: "UnitOfMeasure", id: "LIST" }],
    }),
    createUnitOfMeasure: build.mutation<UnitOfMeasure, CreateUomBody>({
      query: (body) => ({ url: "/units-of-measure", method: "POST", body }),
      invalidatesTags: [{ type: "UnitOfMeasure", id: "LIST" }],
    }),
    updateUnitOfMeasure: build.mutation<
      UnitOfMeasure,
      { id: string; body: UpdateUomBody }
    >({
      query: ({ id, body }) => ({
        url: `/units-of-measure/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: [{ type: "UnitOfMeasure", id: "LIST" }],
    }),
    listUomConversions: build.query<UomConversion[], void>({
      query: () => ({ url: "/units-of-measure/conversions" }),
      providesTags: [{ type: "UomConversion", id: "LIST" }],
    }),
    listUomConversionsPaged: build.query<
      Paginated<UomConversion>,
      { page: number; limit: number }
    >({
      query: (params) => ({ url: "/units-of-measure/conversions", params }),
      providesTags: [{ type: "UomConversion", id: "LIST" }],
    }),
    createUomConversion: build.mutation<UomConversion, CreateConversionBody>({
      query: (body) => ({
        url: "/units-of-measure/conversions",
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "UomConversion", id: "LIST" }],
    }),
    deleteUnitOfMeasure: build.mutation<unknown, string>({
      query: (id) => ({ url: `/units-of-measure/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "UnitOfMeasure", id: "LIST" }],
    }),
    deleteUomConversion: build.mutation<unknown, string>({
      query: (id) => ({
        url: `/units-of-measure/conversions/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: [{ type: "UomConversion", id: "LIST" }],
    }),
  }),
});

export function useUnitsOfMeasureApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listUnitsOfMeasure: () =>
        settle(
          dispatch(unitsOfMeasureApi.endpoints.listUnitsOfMeasure.initiate()),
        ),
      listUnitsOfMeasurePaged: (params: {
        page: number;
        limit: number;
        search?: string;
      }) =>
        settle(
          dispatch(
            unitsOfMeasureApi.endpoints.listUnitsOfMeasurePaged.initiate(
              params,
            ),
          ),
        ),
      createUnitOfMeasure: (body: CreateUomBody) =>
        settle(
          dispatch(
            unitsOfMeasureApi.endpoints.createUnitOfMeasure.initiate(body),
          ),
        ),
      updateUnitOfMeasure: (id: string, body: UpdateUomBody) =>
        settle(
          dispatch(
            unitsOfMeasureApi.endpoints.updateUnitOfMeasure.initiate({
              id,
              body,
            }),
          ),
        ),
      listUomConversions: () =>
        settle(
          dispatch(unitsOfMeasureApi.endpoints.listUomConversions.initiate()),
        ),
      listUomConversionsPaged: (params: { page: number; limit: number }) =>
        settle(
          dispatch(
            unitsOfMeasureApi.endpoints.listUomConversionsPaged.initiate(
              params,
            ),
          ),
        ),
      createUomConversion: (body: CreateConversionBody) =>
        settle(
          dispatch(
            unitsOfMeasureApi.endpoints.createUomConversion.initiate(body),
          ),
        ),
      deleteUnitOfMeasure: (id: string) =>
        settle(
          dispatch(
            unitsOfMeasureApi.endpoints.deleteUnitOfMeasure.initiate(id),
          ),
        ),
      deleteUomConversion: (id: string) =>
        settle(
          dispatch(
            unitsOfMeasureApi.endpoints.deleteUomConversion.initiate(id),
          ),
        ),
    }),
    [dispatch],
  );
}
