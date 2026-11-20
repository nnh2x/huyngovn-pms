import { apiFetch } from './client';
import type { Paginated } from '../types/purchase-requisition';
import type { PurchaseOrderListItem } from '../types/purchase-order';
import type {
  EligiblePrLine,
  QuotationComparison,
  SourcingAward,
  SourcingAwardAllocation,
  SourcingEvaluationResult,
  SourcingEventDetail,
  SourcingEventListItem,
} from '../types/sourcing';

export function listSourcingEvents(
  token: string,
  params: { page?: number; limit?: number } = {},
): Promise<Paginated<SourcingEventListItem>> {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  const qs = search.toString();
  return apiFetch(`/sourcing-events${qs ? `?${qs}` : ''}`, { token });
}

export function getSourcingEvent(
  token: string,
  id: string,
): Promise<SourcingEventDetail> {
  return apiFetch(`/sourcing-events/${id}`, { token });
}

export function getQuotationComparison(
  token: string,
  eventId: string,
): Promise<QuotationComparison> {
  return apiFetch(`/sourcing-events/${eventId}/quotation-comparison`, { token });
}

export function getEvaluationResults(
  token: string,
  eventId: string,
): Promise<SourcingEvaluationResult[]> {
  return apiFetch(`/sourcing-events/${eventId}/evaluation-results`, { token });
}

export function getSourcingAward(
  token: string,
  eventId: string,
): Promise<SourcingAward> {
  return apiFetch(`/sourcing-events/${eventId}/award`, { token });
}

export function listEligiblePrLines(
  token: string,
  purchaseRequisitionId: string,
): Promise<EligiblePrLine[]> {
  const qs = new URLSearchParams({ purchaseRequisitionId });
  return apiFetch(`/sourcing-events/eligible-lines?${qs}`, { token });
}

export type CreateSourcingEventBody = {
  eventType: 'rfq' | 'rfp';
  title: string;
  responseDeadline: string;
  idempotencyKey: string;
  evaluationCriteria?: string;
  sourcingCriteria?: string;
  lines: { purchaseRequisitionLineId: string; amount: string }[];
};

export function createSourcingEvent(
  token: string,
  body: CreateSourcingEventBody,
): Promise<SourcingEventDetail> {
  return apiFetch('/sourcing-events', {
    token,
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function upsertSourcingAward(
  token: string,
  eventId: string,
  allocations: SourcingAwardAllocation[],
): Promise<SourcingAward> {
  return apiFetch(`/sourcing-events/${eventId}/award`, {
    token,
    method: 'PUT',
    body: JSON.stringify({ allocations }),
  });
}

export function approveSourcingAward(
  token: string,
  eventId: string,
  idempotencyKey: string,
): Promise<SourcingAward> {
  return apiFetch(`/sourcing-events/${eventId}/award/approve`, {
    token,
    method: 'POST',
    body: JSON.stringify({ idempotencyKey }),
  });
}

export function openSourcingQuotations(
  token: string,
  eventId: string,
): Promise<SourcingEventDetail> {
  return apiFetch(`/sourcing-events/${eventId}/open-quotations`, {
    token,
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export type CreatePosFromAwardResult = {
  generationId: string;
  purchaseOrders: PurchaseOrderListItem[];
};

export function createPurchaseOrdersFromAward(
  token: string,
  eventId: string,
  body: { idempotencyKey: string; paymentTerms?: string },
): Promise<CreatePosFromAwardResult> {
  return apiFetch(`/sourcing-events/${eventId}/purchase-orders`, {
    token,
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function listPurchaseOrdersForSourcingEvent(
  token: string,
  eventId: string,
): Promise<PurchaseOrderListItem[]> {
  return apiFetch(`/sourcing-events/${eventId}/purchase-orders`, { token });
}