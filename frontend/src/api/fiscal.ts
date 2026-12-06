import { useMemo } from 'react';
import { baseApi, settle } from './baseApi';
import { useAppDispatch } from '../store/hooks';

export type FiscalPeriod = {
  id: string;
  periodNumber: number;
  status: 'open' | 'closed';
  startDate: string;
  endDate: string;
};

export type FiscalYear = {
  id: string;
  code: string;
  name: string;
  periods: FiscalPeriod[];
};

type CreateFiscalYearBody = { code: string; startsOn: string; endsOn: string };

const fiscalApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listFiscalYears: build.query<FiscalYear[], void>({
      query: () => ({ url: '/fiscal/years' }),
      providesTags: [{ type: 'FiscalYear', id: 'LIST' }],
    }),
    createFiscalYear: build.mutation<FiscalYear, CreateFiscalYearBody>({
      query: (body) => ({ url: '/fiscal/years', method: 'POST', body }),
      invalidatesTags: [{ type: 'FiscalYear', id: 'LIST' }],
    }),
  }),
});

export function useFiscalApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listFiscalYears: () =>
        settle(dispatch(fiscalApi.endpoints.listFiscalYears.initiate())),
      createFiscalYear: (body: CreateFiscalYearBody) =>
        settle(dispatch(fiscalApi.endpoints.createFiscalYear.initiate(body))),
    }),
    [dispatch],
  );
}
