import { useMemo } from "react";
import { baseApi, settle } from "./baseApi";
import { useAppDispatch } from "../store/hooks";

export type Currency = {
  id: string;
  code: string;
  name: string;
  symbol: string | null;
  decimalPlaces: number;
  status: "active" | "inactive";
};
export type CurrencyExchangeRate = {
  id: string;
  fromCurrencyId: string;
  toCurrencyId: string;
  rate: string;
  rateDate: string;
  source: string;
};
export type PageResult<T> = {
  data: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
};
export type ListParams = { page: number; limit: number; search?: string };
type CurrencyBody = {
  code: string;
  name: string;
  symbol?: string;
  decimalPlaces?: number;
};
type CurrencyUpdate = Partial<Omit<CurrencyBody, "code">> & {
  status?: "active" | "inactive";
};
type RateBody = { fromCurrencyId: string; toCurrencyId: string; rate: number };

const currenciesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listCurrencies: build.query<PageResult<Currency>, ListParams>({
      query: (params) => ({ url: "/currencies", params }),
      providesTags: [{ type: "Currency", id: "LIST" }],
    }),
    createCurrency: build.mutation<Currency, CurrencyBody>({
      query: (body) => ({ url: "/currencies", method: "POST", body }),
      invalidatesTags: [{ type: "Currency", id: "LIST" }],
    }),
    updateCurrency: build.mutation<
      Currency,
      { id: string; body: CurrencyUpdate }
    >({
      query: ({ id, body }) => ({
        url: `/currencies/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: [{ type: "Currency", id: "LIST" }],
    }),
    listCurrencyRates: build.query<
      PageResult<CurrencyExchangeRate>,
      { currencyId: string; page: number; limit: number; search?: string }
    >({
      query: (params) => ({ url: "/currencies/exchange-rates", params }),
      providesTags: [{ type: "CurrencyRate", id: "LIST" }],
    }),
    createCurrencyRate: build.mutation<CurrencyExchangeRate, RateBody>({
      query: (body) => ({
        url: "/currencies/exchange-rates",
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "CurrencyRate", id: "LIST" }],
    }),
    updateCurrencyRate: build.mutation<
      CurrencyExchangeRate,
      { id: string; body: RateBody }
    >({
      query: ({ id, body }) => ({
        url: `/currencies/exchange-rates/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: [{ type: "CurrencyRate", id: "LIST" }],
    }),
    syncCurrencies: build.mutation<
      {
        provider: string;
        currencyCount: number;
        rateCount: number;
        rateDate?: string;
      },
      { baseCurrencyCode: string }
    >({
      query: (body) => ({ url: "/currencies/sync", method: "POST", body }),
      invalidatesTags: [
        { type: "Currency", id: "LIST" },
        { type: "CurrencyRate", id: "LIST" },
      ],
    }),
  }),
});

export function useCurrenciesApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      list: (params: ListParams) =>
        settle(
          dispatch(currenciesApi.endpoints.listCurrencies.initiate(params)),
        ),
      create: (body: CurrencyBody) =>
        settle(dispatch(currenciesApi.endpoints.createCurrency.initiate(body))),
      update: (id: string, body: CurrencyUpdate) =>
        settle(
          dispatch(
            currenciesApi.endpoints.updateCurrency.initiate({ id, body }),
          ),
        ),
      listRates: (params: {
        currencyId: string;
        page: number;
        limit: number;
        search?: string;
      }) =>
        settle(
          dispatch(currenciesApi.endpoints.listCurrencyRates.initiate(params)),
        ),
      createRate: (body: RateBody) =>
        settle(
          dispatch(currenciesApi.endpoints.createCurrencyRate.initiate(body)),
        ),
      updateRate: (id: string, body: RateBody) =>
        settle(
          dispatch(
            currenciesApi.endpoints.updateCurrencyRate.initiate({ id, body }),
          ),
        ),
      sync: (baseCurrencyCode: string) =>
        settle(
          dispatch(
            currenciesApi.endpoints.syncCurrencies.initiate({
              baseCurrencyCode,
            }),
          ),
        ),
    }),
    [dispatch],
  );
}
