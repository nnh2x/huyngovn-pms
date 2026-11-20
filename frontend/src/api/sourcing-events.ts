import { apiFetch } from './client';
import type { Paginated } from '../types/purchase-requisition';
import type {
  QuotationComparison,
  SourcingAward,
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