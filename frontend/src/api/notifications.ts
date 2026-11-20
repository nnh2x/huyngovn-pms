import { apiFetch } from './client';
import type { Paginated } from '../types/purchase-requisition';

export type InAppNotification = {
  id: string;
  eventType: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
};

export function listNotificationInbox(
  token: string,
  params: { page?: number; limit?: number } = {},
): Promise<Paginated<InAppNotification>> {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  const qs = search.toString();
  return apiFetch(`/notifications/inbox${qs ? `?${qs}` : ''}`, { token });
}

export function markNotificationRead(
  token: string,
  id: string,
): Promise<InAppNotification> {
  return apiFetch(`/notifications/inbox/${id}/read`, {
    token,
    method: 'PATCH',
  });
}

export function processNotificationOutbox(
  token: string,
): Promise<{ processed: number; sent: number; failed: number }> {
  return apiFetch('/notifications/process-outbox', { token, method: 'POST' });
}