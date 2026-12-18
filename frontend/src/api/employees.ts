import { useMemo } from "react";
import { baseApi, settle } from "./baseApi";
import type { Paginated } from "../types/purchase-requisition";
import { useAppDispatch } from "../store/hooks";

export type EmployeeProfileRow = {
  id: string;
  userId: string;
  employeeCode: string;
  fullName: string;
  jobTitle: string | null;
  reportsToUserId: string | null;
  email: string;
  role: string;
  accountStatus: "active" | "inactive";
};

export type TenantDirectoryUser = {
  id: string;
  email: string;
  role: string;
  accountStatus: "active" | "inactive";
  lastLoginIp: string | null;
  lastLoginAt: string | null;
};

export type ApprovalDelegationRow = {
  id: string;
  delegatorUserId: string;
  delegateUserId: string;
  delegatorEmail: string;
  delegateEmail: string;
  startsAt: string;
  endsAt: string;
  scope: string;
};

type CreateDirectoryUserBody = {
  email: string;
  password: string;
};

type UpsertEmployeeBody = {
  userId: string;
  /** Omit to let the backend auto-generate (NV-000001, ...). */
  employeeCode?: string;
  fullName: string;
  jobTitle?: string;
  reportsToUserId?: string;
};

type CreateDelegationBody = {
  delegatorUserId: string;
  delegateUserId: string;
  startsAt: string;
  endsAt: string;
  scope?: string;
};

const employeesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listEmployeeProfiles: build.query<EmployeeProfileRow[], void>({
      query: () => ({ url: "/employees/profiles" }),
      providesTags: [{ type: "Employee", id: "LIST" }],
    }),
    listEmployeeProfilesPaged: build.query<
      Paginated<EmployeeProfileRow>,
      { page: number; limit: number; search?: string }
    >({
      query: (params) => ({ url: "/employees/profiles", params }),
      providesTags: [{ type: "Employee", id: "LIST" }],
    }),
    listEmployeeDirectoryUsers: build.query<TenantDirectoryUser[], void>({
      query: () => ({ url: "/employees/directory-users" }),
      providesTags: [{ type: "Employee", id: "DIRECTORY" }],
    }),
    createDirectoryUser: build.mutation<
      TenantDirectoryUser,
      CreateDirectoryUserBody
    >({
      query: (body) => ({
        url: "/employees/directory-users",
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "Employee", id: "DIRECTORY" }],
    }),
    upsertEmployeeProfile: build.mutation<unknown, UpsertEmployeeBody>({
      query: (body) => ({ url: "/employees/profiles", method: "POST", body }),
      invalidatesTags: [{ type: "Employee", id: "LIST" }],
    }),
    listApprovalDelegations: build.query<ApprovalDelegationRow[], void>({
      query: () => ({ url: "/employees/delegations" }),
      providesTags: [{ type: "ApprovalDelegation", id: "LIST" }],
    }),
    listApprovalDelegationsPaged: build.query<
      Paginated<ApprovalDelegationRow>,
      { page: number; limit: number; search?: string }
    >({
      query: (params) => ({ url: "/employees/delegations", params }),
      providesTags: [{ type: "ApprovalDelegation", id: "LIST" }],
    }),
    createApprovalDelegation: build.mutation<unknown, CreateDelegationBody>({
      query: (body) => ({
        url: "/employees/delegations",
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "ApprovalDelegation", id: "LIST" }],
    }),
    updateApprovalDelegation: build.mutation<
      unknown,
      {
        id: string;
        body: {
          delegatorUserId?: string;
          delegateUserId?: string;
          startsAt?: string;
          endsAt?: string;
          scope?: string;
        };
      }
    >({
      query: ({ id, body }) => ({
        url: `/employees/delegations/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: [{ type: "ApprovalDelegation", id: "LIST" }],
    }),
    deleteApprovalDelegation: build.mutation<unknown, string>({
      query: (id) => ({
        url: `/employees/delegations/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: [{ type: "ApprovalDelegation", id: "LIST" }],
    }),
    setEmployeeAccountStatus: build.mutation<
      { id: string; accountStatus: string },
      { userId: string; status: "active" | "inactive" }
    >({
      query: ({ userId, status }) => ({
        url: `/employees/users/${userId}/account-status/${status}`,
        method: "PATCH",
      }),
      invalidatesTags: [
        { type: "Employee", id: "LIST" },
        { type: "Employee", id: "DIRECTORY" },
      ],
    }),
  }),
});

export function useEmployeesApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listEmployeeProfiles: () =>
        settle(
          dispatch(employeesApi.endpoints.listEmployeeProfiles.initiate()),
        ),
      listEmployeeProfilesPaged: (params: {
        page: number;
        limit: number;
        search?: string;
      }) =>
        settle(
          dispatch(
            employeesApi.endpoints.listEmployeeProfilesPaged.initiate(params),
          ),
        ),
      listEmployeeDirectoryUsers: () =>
        settle(
          dispatch(
            employeesApi.endpoints.listEmployeeDirectoryUsers.initiate(),
          ),
        ),
      createDirectoryUser: (body: CreateDirectoryUserBody) =>
        settle(
          dispatch(employeesApi.endpoints.createDirectoryUser.initiate(body)),
        ),
      upsertEmployeeProfile: (body: UpsertEmployeeBody) =>
        settle(
          dispatch(employeesApi.endpoints.upsertEmployeeProfile.initiate(body)),
        ),
      listApprovalDelegations: () =>
        settle(
          dispatch(employeesApi.endpoints.listApprovalDelegations.initiate()),
        ),
      listApprovalDelegationsPaged: (params: {
        page: number;
        limit: number;
        search?: string;
      }) =>
        settle(
          dispatch(
            employeesApi.endpoints.listApprovalDelegationsPaged.initiate(
              params,
            ),
          ),
        ),
      createApprovalDelegation: (body: CreateDelegationBody) =>
        settle(
          dispatch(
            employeesApi.endpoints.createApprovalDelegation.initiate(body),
          ),
        ),
      updateApprovalDelegation: (
        id: string,
        body: {
          delegatorUserId?: string;
          delegateUserId?: string;
          startsAt?: string;
          endsAt?: string;
          scope?: string;
        },
      ) =>
        settle(
          dispatch(
            employeesApi.endpoints.updateApprovalDelegation.initiate({
              id,
              body,
            }),
          ),
        ),
      deleteApprovalDelegation: (id: string) =>
        settle(
          dispatch(
            employeesApi.endpoints.deleteApprovalDelegation.initiate(id),
          ),
        ),
      setEmployeeAccountStatus: (
        userId: string,
        status: "active" | "inactive",
      ) =>
        settle(
          dispatch(
            employeesApi.endpoints.setEmployeeAccountStatus.initiate({
              userId,
              status,
            }),
          ),
        ),
    }),
    [dispatch],
  );
}
