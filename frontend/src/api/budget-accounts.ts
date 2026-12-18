import { useMemo } from "react";
import { baseApi, settle, withQuery } from "./baseApi";
import type { Paginated } from "../types/purchase-requisition";
import { useAppDispatch } from "../store/hooks";

export type BudgetAccount = {
  id: string;
  code: string;
  name: string;
  fiscalPeriodId: string;
  costCenterId?: string | null;
  orgUnitId?: string | null;
  allocatedAmount?: string;
  reservedAmount?: string;
  committedAmount?: string;
  consumedAmount?: string;
  approvalThresholdAmount?: string;
  overspendPolicy?: "block" | "warn" | "allow_with_approval";
  status?: string;
  itemCategoryId?: string | null;
};

type CreateBudgetAccountBody = {
  fiscalPeriodId: string;
  code: string;
  name: string;
  approvalThresholdAmount: string;
  overspendPolicy: "block" | "warn" | "allow_with_approval";
  costCenterId?: string;
  orgUnitId?: string;
  itemCategoryId?: string;
};

const budgetAccountsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listBudgetAccounts: build.query<BudgetAccount[], string | undefined>({
      query: (fiscalPeriodId) => ({
        url: withQuery("/budget-accounts", { fiscalPeriodId }),
      }),
      providesTags: [{ type: "BudgetAccount", id: "LIST" }],
    }),
    listBudgetAccountsPaged: build.query<
      Paginated<BudgetAccount>,
      { fiscalPeriodId?: string; page: number; limit: number; search?: string }
    >({
      query: (params) => ({
        url: withQuery("/budget-accounts", {
          fiscalPeriodId: params.fiscalPeriodId,
          page: params.page,
          limit: params.limit,
          search: params.search,
        }),
      }),
      providesTags: [{ type: "BudgetAccount", id: "LIST" }],
    }),
    updateBudgetAccount: build.mutation<
      BudgetAccount,
      {
        id: string;
        body: {
          code?: string;
          name?: string;
          approvalThresholdAmount?: string;
          overspendPolicy?: "block" | "warn" | "allow_with_approval";
          orgUnitId?: string | null;
          costCenterId?: string | null;
        };
      }
    >({
      query: ({ id, body }) => ({
        url: `/budget-accounts/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: [{ type: "BudgetAccount", id: "LIST" }],
    }),
    deleteBudgetAccount: build.mutation<unknown, string>({
      query: (id) => ({ url: `/budget-accounts/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "BudgetAccount", id: "LIST" }],
    }),
    allocateBudgetAccount: build.mutation<
      BudgetAccount,
      { id: string; amount: string }
    >({
      query: ({ id, amount }) => ({
        url: `/budget-accounts/${id}/allocate`,
        method: "POST",
        body: { amount },
      }),
      invalidatesTags: [
        { type: "BudgetAccount", id: "LIST" },
        { type: "BudgetReport", id: "SUMMARY" },
      ],
    }),
    createBudgetAccount: build.mutation<BudgetAccount, CreateBudgetAccountBody>(
      {
        query: (body) => ({ url: "/budget-accounts", method: "POST", body }),
        invalidatesTags: [
          { type: "BudgetAccount", id: "LIST" },
          { type: "BudgetReport", id: "SUMMARY" },
        ],
      },
    ),
  }),
});

export function useBudgetAccountsApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listBudgetAccounts: (fiscalPeriodId?: string) =>
        settle(
          dispatch(
            budgetAccountsApi.endpoints.listBudgetAccounts.initiate(
              fiscalPeriodId,
            ),
          ),
        ),
      listBudgetAccountsPaged: (params: {
        fiscalPeriodId?: string;
        page: number;
        limit: number;
        search?: string;
      }) =>
        settle(
          dispatch(
            budgetAccountsApi.endpoints.listBudgetAccountsPaged.initiate(
              params,
            ),
          ),
        ),
      allocateBudgetAccount: (id: string, amount: string) =>
        settle(
          dispatch(
            budgetAccountsApi.endpoints.allocateBudgetAccount.initiate({
              id,
              amount,
            }),
          ),
        ),
      createBudgetAccount: (body: CreateBudgetAccountBody) =>
        settle(
          dispatch(
            budgetAccountsApi.endpoints.createBudgetAccount.initiate(body),
          ),
        ),
      updateBudgetAccount: (
        id: string,
        body: {
          code?: string;
          name?: string;
          approvalThresholdAmount?: string;
          overspendPolicy?: "block" | "warn" | "allow_with_approval";
          orgUnitId?: string | null;
          costCenterId?: string | null;
        },
      ) =>
        settle(
          dispatch(
            budgetAccountsApi.endpoints.updateBudgetAccount.initiate({
              id,
              body,
            }),
          ),
        ),
      deleteBudgetAccount: (id: string) =>
        settle(
          dispatch(
            budgetAccountsApi.endpoints.deleteBudgetAccount.initiate(id),
          ),
        ),
    }),
    [dispatch],
  );
}
