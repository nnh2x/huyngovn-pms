import { useMemo } from "react";
import type { ProcurementDashboard } from "../types/procurement-dashboard";
import { baseApi, settle } from "./baseApi";
import { useAppDispatch } from "../store/hooks";

const procurementDashboardApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getProcurementDashboard: build.query<ProcurementDashboard, void>({
      query: () => ({ url: "/procurement-dashboard" }),
      providesTags: [{ type: "ProcurementDashboard", id: "CURRENT" }],
    }),
  }),
});

export function useProcurementDashboardApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      getProcurementDashboard: () =>
        settle(
          dispatch(
            procurementDashboardApi.endpoints.getProcurementDashboard.initiate(),
          ),
        ),
    }),
    [dispatch],
  );
}
