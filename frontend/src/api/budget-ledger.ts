import { useMemo } from "react";
import { baseApi, settle, withQuery } from "./baseApi";
import { useAppDispatch } from "../store/hooks";

export type BudgetLedgerEntry = {
  id: string;
  budgetAccountId: string;
  eventType: string;
  sourceType: string;
  sourceId: string;
  allocatedDelta: string;
  createdAt: string;
};

const budgetLedgerApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listBudgetLedger: build.query<BudgetLedgerEntry[], string | undefined>({
      query: (budgetAccountId) => ({
        url: withQuery("/budget-ledger", { budgetAccountId }),
      }),
      providesTags: [{ type: "BudgetLedger", id: "LIST" }],
    }),
  }),
});

export function useBudgetLedgerApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listBudgetLedger: (budgetAccountId?: string) =>
        settle(
          dispatch(
            budgetLedgerApi.endpoints.listBudgetLedger.initiate(
              budgetAccountId,
            ),
          ),
        ),
    }),
    [dispatch],
  );
}
