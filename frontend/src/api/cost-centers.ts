import { useMemo } from "react";
import { baseApi, settle } from "./baseApi";
import type { Paginated } from "../types/purchase-requisition";
import { useAppDispatch } from "../store/hooks";

export type CostCenter = {
  id: string;
  code: string;
  name: string;
  parentId: string | null;
  status: string;
  orgUnitIds?: string[];
};

type CreateCostCenterBody = { code: string; name: string; parentId?: string };

const costCentersApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listCostCenters: build.query<CostCenter[], void>({
      query: () => ({ url: "/cost-centers" }),
      providesTags: [{ type: "CostCenter", id: "LIST" }],
    }),
    listCostCentersPaged: build.query<
      Paginated<CostCenter>,
      { page: number; limit: number; search?: string }
    >({
      query: (params) => ({ url: "/cost-centers", params }),
      providesTags: [{ type: "CostCenter", id: "LIST" }],
    }),
    createCostCenter: build.mutation<CostCenter, CreateCostCenterBody>({
      query: (body) => ({ url: "/cost-centers", method: "POST", body }),
      invalidatesTags: [{ type: "CostCenter", id: "LIST" }],
    }),
    updateCostCenter: build.mutation<
      CostCenter,
      {
        id: string;
        body: { name?: string; status?: string; parentId?: string | null };
      }
    >({
      query: ({ id, body }) => ({
        url: `/cost-centers/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: [{ type: "CostCenter", id: "LIST" }],
    }),
    deleteCostCenter: build.mutation<unknown, string>({
      query: (id) => ({ url: `/cost-centers/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "CostCenter", id: "LIST" }],
    }),
  }),
});

export function useCostCentersApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listCostCenters: () =>
        settle(dispatch(costCentersApi.endpoints.listCostCenters.initiate())),
      listCostCentersPaged: (params: {
        page: number;
        limit: number;
        search?: string;
      }) =>
        settle(
          dispatch(
            costCentersApi.endpoints.listCostCentersPaged.initiate(params),
          ),
        ),
      createCostCenter: (body: CreateCostCenterBody) =>
        settle(
          dispatch(costCentersApi.endpoints.createCostCenter.initiate(body)),
        ),
      updateCostCenter: (
        id: string,
        body: { name?: string; status?: string; parentId?: string | null },
      ) =>
        settle(
          dispatch(
            costCentersApi.endpoints.updateCostCenter.initiate({ id, body }),
          ),
        ),
      deleteCostCenter: (id: string) =>
        settle(
          dispatch(costCentersApi.endpoints.deleteCostCenter.initiate(id)),
        ),
    }),
    [dispatch],
  );
}
