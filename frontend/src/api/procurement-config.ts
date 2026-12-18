import { useMemo } from "react";
import { baseApi, settle } from "./baseApi";
import { useAppDispatch } from "../store/hooks";

export type ProcurementConfig = {
  defaultCurrency: string;
  defaultPaymentTermsDays: number;
  defaultIncoterm: string;
  defaultTaxRatePercent: number;
};

const procurementConfigApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getProcurementConfig: build.query<ProcurementConfig, void>({
      query: () => ({ url: "/procurement-config" }),
      providesTags: [{ type: "ProcurementConfig", id: "CURRENT" }],
    }),
    patchProcurementConfig: build.mutation<
      ProcurementConfig,
      Partial<ProcurementConfig>
    >({
      query: (body) => ({ url: "/procurement-config", method: "PATCH", body }),
      invalidatesTags: [{ type: "ProcurementConfig", id: "CURRENT" }],
    }),
  }),
});

export function useProcurementConfigApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      getProcurementConfig: () =>
        settle(
          dispatch(
            procurementConfigApi.endpoints.getProcurementConfig.initiate(),
          ),
        ),
      patchProcurementConfig: (body: Partial<ProcurementConfig>) =>
        settle(
          dispatch(
            procurementConfigApi.endpoints.patchProcurementConfig.initiate(
              body,
            ),
          ),
        ),
    }),
    [dispatch],
  );
}
