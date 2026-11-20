import { apiFetch } from './client';
import type { Paginated } from '../types/purchase-requisition';

export type AuditEvent = {
  id: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  actorUserId: string | null;
  createdAt: string;
};

export function listAuditEvents(
  token: string,
  params: { page?: number; limit?: number } = {},
): Promise<Paginated<AuditEvent>> {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  const qs = search.toString();
  return apiFetch(`/common/audit-events${qs ? `?${qs}` : ''}`, { token });
}