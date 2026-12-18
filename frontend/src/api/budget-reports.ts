import { useMemo } from "react";
import { baseApi, settle, withQuery } from "./baseApi";
import { useAppDispatch } from "../store/hooks";

export type BudgetReportRow = {
  budgetAccountId: string;
  code: string;
  name: string;
  fiscalPeriodId: string;
  status: string;
  actualAmount: string;
  availability: {
    allocatedAmount: string;
    reservedAmount: string;
    committedAmount: string;
    consumedAmount: string;
    availableAmount: string;
  };
};

export type BudgetReportLedgerEntry = {
  id: string;
  budgetAccountId: string;
  eventType: string;
  sourceType: string;
  sourceId: string;
  allocatedDelta: string;
  reservedDelta: string;
  committedDelta: string;
  consumedDelta: string;
  createdAt: string;
};

type SummaryParams = { fiscalPeriodId?: string };
type LedgerParams = {
  budgetAccountId?: string;
  fiscalPeriodId?: string;
  createdFrom?: string;
  createdTo?: string;
};

const budgetReportsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getBudgetReportSummary: build.query<BudgetReportRow[], SummaryParams>({
      query: (params) => ({
        url: withQuery("/budget-reports/summary", {
          fiscalPeriodId: params.fiscalPeriodId,
        }),
      }),
      providesTags: [{ type: "BudgetReport", id: "SUMMARY" }],
    }),
    getBudgetReportLedger: build.query<BudgetReportLedgerEntry[], LedgerParams>(
      {
        query: (params) => ({
          url: withQuery("/budget-reports/ledger", params),
        }),
        providesTags: [{ type: "BudgetReport", id: "LEDGER" }],
      },
    ),
  }),
});

export function useBudgetReportsApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      getBudgetReportSummary: (params: SummaryParams = {}) =>
        settle(
          dispatch(
            budgetReportsApi.endpoints.getBudgetReportSummary.initiate(params),
          ),
        ),
      getBudgetReportLedger: (params: LedgerParams = {}) =>
        settle(
          dispatch(
            budgetReportsApi.endpoints.getBudgetReportLedger.initiate(params),
          ),
        ),
    }),
    [dispatch],
  );
}
