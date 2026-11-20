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
  orgUnitId?: string;
  createdFrom?: string;
  createdTo?: string;
  requesterUserId?: string;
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
  if (params.orgUnitId) search.set('orgUnitId', params.orgUnitId);
  if (params.createdFrom) search.set('createdFrom', params.createdFrom);
  if (params.createdTo) search.set('createdTo', params.createdTo);
  if (params.requesterUserId) search.set('requesterUserId', params.requesterUserId);
  const qs = search.toString();
  return apiFetch(`/purchase-requisitions${qs ? `?${qs}` : ''}`, { token });
}

export function getPurchaseRequisition(
  token: string,
  id: string,
): Promise<PurchaseRequisitionDetail> {
  return apiFetch(`/purchase-requisitions/${id}`, { token });
}

export type CreatePurchaseRequisitionBody = {
  fiscalPeriodId: string;
  title?: string;
  notes?: string;
  lines: {
    lineNumber: number;
    budgetAccountId: string;
    amount: string;
    description?: string;
    itemMasterId?: string;
  }[];
};

export function createPurchaseRequisition(
  token: string,
  body: CreatePurchaseRequisitionBody,
): Promise<PurchaseRequisitionDetail> {
  return apiFetch('/purchase-requisitions', {
    token,
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function submitPurchaseRequisition(
  token: string,
  id: string,
): Promise<PurchaseRequisitionDetail> {
  return apiFetch(`/purchase-requisitions/${id}/submit`, {
    token,
    method: 'POST',
    body: JSON.stringify({ idempotencyKey: crypto.randomUUID() }),
  });
}