import { useMemo } from "react";
import { baseApi, settle } from "./baseApi";
import { useAppDispatch } from "../store/hooks";

export type TenantProfile = {
  id: string;
  slug: string;
  name: string;
  status: string;
};

const tenantsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getMyTenant: build.query<TenantProfile, void>({
      query: () => ({ url: "/tenants/me" }),
      providesTags: [{ type: "Tenant", id: "ME" }],
    }),
  }),
});

export function useTenantsApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      getMyTenant: () =>
        settle(dispatch(tenantsApi.endpoints.getMyTenant.initiate())),
    }),
    [dispatch],
  );
}
