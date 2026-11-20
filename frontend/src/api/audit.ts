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

export type AuditListParams = {
  page?: number;
  limit?: number;
  resourceType?: string;
  resourceId?: string;
  action?: string;
  createdFrom?: string;
  createdTo?: string;
};

export function listAuditEvents(
  token: string,
  params: AuditListParams = {},
): Promise<Paginated<AuditEvent>> {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  if (params.resourceType) search.set('resourceType', params.resourceType);
  if (params.resourceId) search.set('resourceId', params.resourceId);
  if (params.action) search.set('action', params.action);
  if (params.createdFrom) search.set('createdFrom', params.createdFrom);
  if (params.createdTo) search.set('createdTo', params.createdTo);
  const qs = search.toString();
  return apiFetch(`/common/audit-events${qs ? `?${qs}` : ''}`, { token });
}

export function getDocumentHistory(
  token: string,
  resourceType: string,
  resourceId: string,
): Promise<AuditEvent[]> {
  return apiFetch(
    `/common/document-history/${encodeURIComponent(resourceType)}/${encodeURIComponent(resourceId)}`,
    { token },
  );
}