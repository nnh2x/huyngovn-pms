import { useMemo } from "react";
import { baseApi, settle } from "./baseApi";
import { useAppDispatch } from "../store/hooks";

export type CompanyProfile = {
  id: string;
  tenantId: string;
  legalName: string;
  taxId: string;
  legalAddressLine1: string;
  legalCity: string;
  legalCountry: string;
  locale: string;
};

type CreateCompanyProfileBody = {
  legalName: string;
  taxId: string;
  legalAddressLine1: string;
  legalCity: string;
  legalCountry?: string;
};

type UpdateCompanyProfileBody = Partial<
  Pick<
    CompanyProfile,
    "legalName" | "taxId" | "legalAddressLine1" | "legalCity" | "legalCountry"
  >
>;

const companyProfileApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getCompanyProfile: build.query<CompanyProfile, void>({
      query: () => ({ url: "/company-profile/me" }),
      providesTags: [{ type: "CompanyProfile", id: "ME" }],
    }),
    createCompanyProfile: build.mutation<
      CompanyProfile,
      CreateCompanyProfileBody
    >({
      query: (body) => ({ url: "/company-profile", method: "POST", body }),
      invalidatesTags: [{ type: "CompanyProfile", id: "ME" }],
    }),
    deleteCompanyProfile: build.mutation<unknown, string>({
      query: (id) => ({ url: `/company-profile/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "CompanyProfile", id: "ME" }],
    }),
    updateCompanyProfile: build.mutation<
      CompanyProfile,
      { id: string; body: UpdateCompanyProfileBody }
    >({
      query: ({ id, body }) => ({
        url: `/company-profile/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: [{ type: "CompanyProfile", id: "ME" }],
    }),
  }),
});

export function useCompanyProfileApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      getCompanyProfile: () =>
        settle(
          dispatch(companyProfileApi.endpoints.getCompanyProfile.initiate()),
        ),
      createCompanyProfile: (body: CreateCompanyProfileBody) =>
        settle(
          dispatch(
            companyProfileApi.endpoints.createCompanyProfile.initiate(body),
          ),
        ),
      updateCompanyProfile: (id: string, body: UpdateCompanyProfileBody) =>
        settle(
          dispatch(
            companyProfileApi.endpoints.updateCompanyProfile.initiate({
              id,
              body,
            }),
          ),
        ),
      deleteCompanyProfile: (id: string) =>
        settle(
          dispatch(
            companyProfileApi.endpoints.deleteCompanyProfile.initiate(id),
          ),
        ),
    }),
    [dispatch],
  );
}

export const { useGetCompanyProfileQuery } = companyProfileApi;
