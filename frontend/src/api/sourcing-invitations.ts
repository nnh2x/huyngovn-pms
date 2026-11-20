import { apiFetch } from './client';
import type {
  QuoteFormContext,
  SourcingInvitationInboxItem,
} from '../types/sourcing';

export function listSupplierInvitationInbox(
  token: string,
): Promise<SourcingInvitationInboxItem[]> {
  return apiFetch('/sourcing-event-invitations/inbox', { token });
}

export function acceptSourcingInvitation(
  token: string,
  invitationId: string,
): Promise<SourcingInvitationInboxItem> {
  return apiFetch(`/sourcing-event-invitations/${invitationId}/accept`, {
    method: 'POST',
    token,
    body: JSON.stringify({}),
  });
}

export function declineSourcingInvitation(
  token: string,
  invitationId: string,
): Promise<SourcingInvitationInboxItem> {
  return apiFetch(`/sourcing-event-invitations/${invitationId}/decline`, {
    method: 'POST',
    token,
    body: JSON.stringify({}),
  });
}

export function getInvitationQuoteForm(
  token: string,
  invitationId: string,
): Promise<QuoteFormContext> {
  return apiFetch(`/sourcing-event-invitations/${invitationId}/quote-form`, {
    token,
  });
}