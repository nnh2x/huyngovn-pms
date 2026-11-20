import { apiFetch } from './client';
import type { Paginated } from '../types/purchase-requisition';
import type { SourcingEventListItem } from '../types/sourcing';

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