import { useMemo } from "react";
import { baseApi, settle } from "./baseApi";
import type { Paginated } from "../types/purchase-requisition";
import { useAppDispatch } from "../store/hooks";

export type FiscalPeriod = {
  id: string;
  code?: string;
  granularity?: string;
  periodIndex: number;
  status: "open" | "closed";
  startsOn: string;
  endsOn: string;
};

export type FiscalYear = {
  id: string;
  code: string;
  name: string;
  startsOn: string;
  endsOn: string;
  periods: FiscalPeriod[];
};

type CreateFiscalYearBody = { code: string; startsOn: string; endsOn: string };

const fiscalApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listFiscalYears: build.query<FiscalYear[], void>({
      query: () => ({ url: "/fiscal/years" }),
      providesTags: [{ type: "FiscalYear", id: "LIST" }],
    }),
    listFiscalYearsPaged: build.query<
      Paginated<FiscalYear>,
      { page: number; limit: number; search?: string }
    >({
      query: (params) => ({ url: "/fiscal/years", params }),
      providesTags: [{ type: "FiscalYear", id: "LIST" }],
    }),
    createFiscalYear: build.mutation<FiscalYear, CreateFiscalYearBody>({
      query: (body) => ({ url: "/fiscal/years", method: "POST", body }),
      invalidatesTags: [{ type: "FiscalYear", id: "LIST" }],
    }),
    updateFiscalYear: build.mutation<
      FiscalYear,
      {
        id: string;
        body: { code?: string; startsOn?: string; endsOn?: string };
      }
    >({
      query: ({ id, body }) => ({
        url: `/fiscal/years/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: [{ type: "FiscalYear", id: "LIST" }],
    }),
    deleteFiscalYear: build.mutation<unknown, string>({
      query: (id) => ({ url: `/fiscal/years/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "FiscalYear", id: "LIST" }],
    }),
  }),
});

export function useFiscalApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listFiscalYears: () =>
        settle(dispatch(fiscalApi.endpoints.listFiscalYears.initiate())),
      listFiscalYearsPaged: (params: {
        page: number;
        limit: number;
        search?: string;
      }) =>
        settle(
          dispatch(fiscalApi.endpoints.listFiscalYearsPaged.initiate(params)),
        ),
      createFiscalYear: (body: CreateFiscalYearBody) =>
        settle(dispatch(fiscalApi.endpoints.createFiscalYear.initiate(body))),
      updateFiscalYear: (
        id: string,
        body: { code?: string; startsOn?: string; endsOn?: string },
      ) =>
        settle(
          dispatch(fiscalApi.endpoints.updateFiscalYear.initiate({ id, body })),
        ),
      deleteFiscalYear: (id: string) =>
        settle(dispatch(fiscalApi.endpoints.deleteFiscalYear.initiate(id))),
    }),
    [dispatch],
  );
}
