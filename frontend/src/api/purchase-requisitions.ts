import { apiFetch } from './client';
import type {
  Paginated,
  PurchaseRequisitionDetail,
  PurchaseRequisitionListItem,
} from '../types/purchase-requisition';

export type ListPrParams = {
  page?: number;
  limit?: number;
  status?: string;
  q?: string;
};

export function listPurchaseRequisitions(
  token: string,
  params: ListPrParams = {},
): Promise<Paginated<PurchaseRequisitionListItem>> {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  if (params.status) search.set('status', params.status);
  if (params.q) search.set('q', params.q);
  const qs = search.toString();
  return apiFetch(`/purchase-requisitions${qs ? `?${qs}` : ''}`, { token });
}

export function getPurchaseRequisition(
  token: string,
  id: string,
): Promise<PurchaseRequisitionDetail> {
  return apiFetch(`/purchase-requisitions/${id}`, { token });
}