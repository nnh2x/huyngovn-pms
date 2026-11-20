import { apiFetch } from './client';
import type { Paginated } from '../types/purchase-requisition';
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