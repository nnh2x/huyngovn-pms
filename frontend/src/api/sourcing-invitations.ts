import { apiFetch } from './client';
import type {
  QuoteFormContext,
  SourcingEventInvitation,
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

export function listSourcingEventInvitations(
  token: string,
  sourcingEventId: string,
): Promise<SourcingEventInvitation[]> {
  return apiFetch(`/sourcing-events/${sourcingEventId}/supplier-invitations`, {
    token,
  });
}

export function inviteSuppliersToSourcingEvent(
  token: string,
  sourcingEventId: string,
  buyerSupplierRelationshipIds: string[],
): Promise<SourcingEventInvitation[]> {
  return apiFetch(`/sourcing-events/${sourcingEventId}/supplier-invitations`, {
    token,
    method: 'POST',
    body: JSON.stringify({
      buyerSupplierRelationshipIds,
      idempotencyKey: crypto.randomUUID(),
    }),
  });
}