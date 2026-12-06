import { useMemo } from 'react';
import { baseApi, settle, withQuery } from './baseApi';
import { useAppDispatch } from '../store/hooks';

export type BudgetAccount = {
  id: string;
  code: string;
  name: string;
  fiscalPeriodId: string;
};

type CreateBudgetAccountBody = {
  fiscalPeriodId: string;
  code: string;
  name: string;
  approvalThresholdAmount: string;
  overspendPolicy: 'block' | 'warn' | 'allow_with_approval';
  costCenterId?: string;
  itemCategoryId?: string;
};

const budgetAccountsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listBudgetAccounts: build.query<BudgetAccount[], string | undefined>({
      query: (fiscalPeriodId) => ({
        url: withQuery('/budget-accounts', { fiscalPeriodId }),
      }),
      providesTags: [{ type: 'BudgetAccount', id: 'LIST' }],
    }),
    createBudgetAccount: build.mutation<BudgetAccount, CreateBudgetAccountBody>({
      query: (body) => ({ url: '/budget-accounts', method: 'POST', body }),
      invalidatesTags: [
        { type: 'BudgetAccount', id: 'LIST' },
        { type: 'BudgetReport', id: 'SUMMARY' },
      ],
    }),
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
      createBudgetAccount: (body: CreateBudgetAccountBody) =>
        settle(
          dispatch(budgetAccountsApi.endpoints.createBudgetAccount.initiate(body)),
        ),
    }),
    [dispatch],
  );
}
