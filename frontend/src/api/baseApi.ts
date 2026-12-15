import {
  createApi,
  defaultSerializeQueryArgs,
} from '@reduxjs/toolkit/query/react';
import type { BaseQueryFn } from '@reduxjs/toolkit/query';
import type { AxiosRequestConfig } from 'axios';
import { http } from './client';

export type AxiosQueryArgs = {
  url: string;
  method?: AxiosRequestConfig['method'];
  body?: unknown;
  params?: AxiosRequestConfig['params'];
  headers?: AxiosRequestConfig['headers'];
  validateStatus?: AxiosRequestConfig['validateStatus'];
};

const SESSION_KEY = 'pms.session';

export function readTenantId(): string | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { tenantId?: string };
    return parsed.tenantId ?? null;
  } catch {
    return null;
  }
}

function aborted(): Error {
  const error = new Error('Aborted');
  error.name = 'AbortError';
  return error;
}

export const axiosBaseQuery: BaseQueryFn<AxiosQueryArgs, unknown, Error> = async (
  args,
  api,
) => {
  const tenantAtStart = readTenantId();
  try {
    const response = await http.request({
      url: args.url,
      method: args.method ?? 'GET',
      data: args.body,
      params: args.params,
      headers: args.headers,
      signal: api.signal,
      // Only forward validateStatus when the caller set one: passing it
      // explicitly as undefined disables axios's default 2xx check, which
      // made 4xx/5xx error bodies resolve as successful data.
      ...(args.validateStatus ? { validateStatus: args.validateStatus } : {}),
    });
    if (readTenantId() !== tenantAtStart) return { error: aborted() };
    return { data: response.data };
  } catch (error) {
    if (api.signal.aborted || readTenantId() !== tenantAtStart) {
      return { error: aborted() };
    }
    return {
      error: error instanceof Error ? error : new Error('Request failed'),
    };
  }
};

export function withQuery(
  path: string,
  params: Record<string, string | number | boolean | undefined>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '') continue;
    search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `${path}?${qs}` : path;
}

export const API_TAG_TYPES = [
    'DeliveryLocation',
    'CostCenter',
    'OrgUnit',
    'FiscalYear',
    'BudgetAccount',
    'BudgetLedger',
    'BudgetReport',
    'CompanyProfile',
    'ProcurementConfig',
    'ProcurementTerm',
    'UnitOfMeasure',
    'UomConversion',
    'Currency',
    'CurrencyRate',
    'Employee',
    'ApprovalDelegation',
    'ApprovalWorkflow',
    'BuyerSupplier',
    'Item',
    'ItemCategory',
    'PurchaseRequisition',
    'PurchaseOrder',
    'GoodsReceipt',
    'SourcingEvent',
    'SourcingInvitation',
    'SupplierQuotation',
    'SupplierInvoice',
    'PaymentRequest',
    'Notification',
    'MasterDataImportJob',
    'AuditEvent',
    'ProcurementDashboard',
    'ApprovalInstance',
    'Tenant',
    'AiConversation',
    'InformationTemplate',
    'InformationRequest',
    'InformationAssignment',
    'InformationExportJob',
    'RfqRequirement',
  ] as const;

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: axiosBaseQuery,
  // Cache policy: keep data 5 minutes after last unsubscribe and
  // refetch on mount only when the cached copy is older than 60s.
  // The tabbar Refresh button invalidates every tag in AppShell
  // before remounting, so explicit refreshes stay authoritative
  // without paying a refetch on every navigation.
  keepUnusedDataFor: 300,
  refetchOnMountOrArgChange: 60,
  tagTypes: [...API_TAG_TYPES],
  serializeQueryArgs: ({ queryArgs, endpointDefinition, endpointName }) => {
    const tenantId = readTenantId() ?? '';
    const key = defaultSerializeQueryArgs({
      queryArgs,
      endpointDefinition,
      endpointName,
    });
    return `${tenantId}|${key}`;
  },
  endpoints: () => ({}),
});

function asError(error: unknown): Error {
  if (error instanceof Error) return error;
  if (error && typeof error === 'object' && 'message' in error) {
    const message = error.message;
    if (typeof message === 'string' && message) {
      const wrapped = new Error(message);
      if ('name' in error && error.name === 'AbortError') wrapped.name = 'AbortError';
      return wrapped;
    }
  }
  return new Error('Request failed');
}

function release(request: object): void {
  if ('unsubscribe' in request && typeof request.unsubscribe === 'function') {
    request.unsubscribe();
  }
  if ('reset' in request && typeof request.reset === 'function') {
    request.reset();
  }
}

export async function settle<T>(request: {
  unwrap: () => Promise<T>;
}): Promise<T> {
  try {
    return await request.unwrap();
  } catch (error) {
    throw asError(error);
  } finally {
    release(request);
  }
}
