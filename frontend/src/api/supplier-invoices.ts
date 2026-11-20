import { apiFetch } from './client';
import type { Paginated } from '../types/purchase-requisition';
import type {
  InvoiceMatchRun,
  SupplierInvoiceDetail,
  SupplierInvoiceListItem,
} from '../types/supplier-invoice';

export function listSupplierInvoices(
  token: string,
  params: { page?: number; limit?: number } = {},
): Promise<Paginated<SupplierInvoiceListItem>> {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  const qs = search.toString();
  return apiFetch(`/supplier-invoices${qs ? `?${qs}` : ''}`, { token });
}

export function getSupplierInvoice(
  token: string,
  id: string,
): Promise<SupplierInvoiceDetail> {
  return apiFetch(`/supplier-invoices/${id}`, { token });
}

export function listInvoiceMatchRuns(
  token: string,
  invoiceId: string,
): Promise<InvoiceMatchRun[]> {
  return apiFetch(`/supplier-invoices/${invoiceId}/match-runs`, { token });
}

export function runInvoiceMatch(
  token: string,
  invoiceId: string,
  idempotencyKey: string,
): Promise<InvoiceMatchRun> {
  return apiFetch(`/supplier-invoices/${invoiceId}/match-runs`, {
    token,
    method: 'POST',
    body: JSON.stringify({ idempotencyKey }),
  });
}