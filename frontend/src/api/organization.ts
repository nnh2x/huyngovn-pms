import { useMemo } from "react";
import type { Paginated } from "../types/purchase-requisition";
import { baseApi, settle, withQuery } from "./baseApi";
import { useAppDispatch } from "../store/hooks";
import type { OrgUnitType } from "../types/enums";

export type OrgUnit = {
  id: string;
  type: OrgUnitType;
  code: string;
  name: string;
  parentId: string | null;
  status: string;
};

export type OrgMembership = {
  id: string;
  orgUnitId: string;
  userId: string;
  managerUserId: string | null;
  email: string | null;
  role: string | null;
  accountStatus: string | null;
  fullName: string | null;
  employeeCode: string | null;
};

type OrgListParams = { page?: number; limit?: number; search?: string };
type CreateOrgUnitBody = {
  type: OrgUnitType;
  code: string;
  name: string;
  parentId?: string;
};

const organizationApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listOrgUnits: build.query<Paginated<OrgUnit>, OrgListParams>({
      query: (params) => ({
        url: withQuery("/organization/units", {
          page: params.page,
          limit: params.limit,
          search: params.search,
        }),
      }),
      providesTags: [{ type: "OrgUnit", id: "LIST" }],
    }),
    createOrgUnit: build.mutation<OrgUnit, CreateOrgUnitBody>({
      query: (body) => ({ url: "/organization/units", method: "POST", body }),
      invalidatesTags: [{ type: "OrgUnit", id: "LIST" }],
    }),
    listMemberships: build.query<OrgMembership[], string | undefined>({
      query: (orgUnitId) => ({
        url: withQuery("/organization/memberships", { orgUnitId }),
      }),
      providesTags: [{ type: "OrgUnit", id: "LIST" }],
    }),
    updateOrgUnit: build.mutation<
      OrgUnit,
      {
        id: string;
        body: {
          type?: "department" | "branch";
          code?: string;
          name?: string;
          parentId?: string | null;
        };
      }
    >({
      query: ({ id, body }) => ({
        url: `/organization/units/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: [{ type: "OrgUnit", id: "LIST" }],
    }),
    deleteOrgUnit: build.mutation<unknown, string>({
      query: (id) => ({ url: `/organization/units/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "OrgUnit", id: "LIST" }],
    }),
    assignMembership: build.mutation<
      unknown,
      { orgUnitId: string; userId: string; managerUserId?: string }
    >({
      query: (body) => ({
        url: "/organization/memberships",
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "OrgUnit", id: "LIST" }],
    }),
    removeMembership: build.mutation<unknown, string>({
      query: (id) => ({
        url: `/organization/memberships/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: [{ type: "OrgUnit", id: "LIST" }],
    }),
  }),
});

export function useOrganizationApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listOrgUnits: (params: OrgListParams = {}) =>
        settle(
          dispatch(organizationApi.endpoints.listOrgUnits.initiate(params)),
        ),
      createOrgUnit: (body: CreateOrgUnitBody) =>
        settle(
          dispatch(organizationApi.endpoints.createOrgUnit.initiate(body)),
        ),
      listMemberships: (orgUnitId?: string) =>
        settle(
          dispatch(
            organizationApi.endpoints.listMemberships.initiate(orgUnitId),
          ),
        ),
      updateOrgUnit: (
        id: string,
        body: {
          type?: "department" | "branch";
          code?: string;
          name?: string;
          parentId?: string | null;
        },
      ) =>
        settle(
          dispatch(
            organizationApi.endpoints.updateOrgUnit.initiate({ id, body }),
          ),
        ),
      deleteOrgUnit: (id: string) =>
        settle(dispatch(organizationApi.endpoints.deleteOrgUnit.initiate(id))),
      assignMembership: (body: {
        orgUnitId: string;
        userId: string;
        managerUserId?: string;
      }) =>
        settle(
          dispatch(organizationApi.endpoints.assignMembership.initiate(body)),
        ),
      removeMembership: (id: string) =>
        settle(
          dispatch(organizationApi.endpoints.removeMembership.initiate(id)),
        ),
    }),
    [dispatch],
  );
}
