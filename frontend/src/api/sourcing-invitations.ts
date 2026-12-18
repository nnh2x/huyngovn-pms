import { useMemo } from "react";
import type {
  QuoteFormContext,
  SourcingEventInvitation,
  SourcingInvitationInboxItem,
  SupplierManagement,
} from "../types/sourcing";
import { baseApi, settle } from "./baseApi";
import { useAppDispatch } from "../store/hooks";

const sourcingInvitationsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listSupplierInvitationInbox: build.query<
      SourcingInvitationInboxItem[],
      void
    >({
      query: () => ({ url: "/sourcing-event-invitations/inbox" }),
      providesTags: [{ type: "SourcingInvitation", id: "INBOX" }],
    }),
    acceptSourcingInvitation: build.mutation<
      SourcingInvitationInboxItem,
      string
    >({
      query: (invitationId) => ({
        url: `/sourcing-event-invitations/${invitationId}/accept`,
        method: "POST",
        body: {},
      }),
      invalidatesTags: [{ type: "SourcingInvitation", id: "INBOX" }],
    }),
    declineSourcingInvitation: build.mutation<
      SourcingInvitationInboxItem,
      string
    >({
      query: (invitationId) => ({
        url: `/sourcing-event-invitations/${invitationId}/decline`,
        method: "POST",
        body: {},
      }),
      invalidatesTags: [{ type: "SourcingInvitation", id: "INBOX" }],
    }),
    getInvitationQuoteForm: build.query<QuoteFormContext, string>({
      query: (invitationId) => ({
        url: `/sourcing-event-invitations/${invitationId}/quote-form`,
      }),
      providesTags: (_result, _error, invitationId) => [
        { type: "SourcingInvitation", id: invitationId },
      ],
    }),
    getSupplierManagement: build.query<SupplierManagement, string>({
      query: (sourcingEventId) => ({
        url: `/sourcing-events/${sourcingEventId}/supplier-management`,
      }),
      providesTags: (_result, _error, sourcingEventId) => [
        { type: "SourcingInvitation", id: `MGMT:${sourcingEventId}` },
      ],
    }),
    resendSourcingInvitation: build.mutation<SourcingEventInvitation, string>({
      query: (invitationId) => ({
        url: `/sourcing-event-invitations/${invitationId}/resend`,
        method: "POST",
        body: {},
      }),
      invalidatesTags: [{ type: "SourcingInvitation", id: "INBOX" }],
    }),
    revokeSourcingInvitation: build.mutation<SourcingEventInvitation, string>({
      query: (invitationId) => ({
        url: `/sourcing-event-invitations/${invitationId}/revoke`,
        method: "POST",
        body: {},
      }),
      invalidatesTags: [{ type: "SourcingInvitation", id: "INBOX" }],
    }),
    listSourcingEventInvitations: build.query<
      SourcingEventInvitation[],
      string
    >({
      query: (sourcingEventId) => ({
        url: `/sourcing-events/${sourcingEventId}/supplier-invitations`,
      }),
      providesTags: (_result, _error, sourcingEventId) => [
        { type: "SourcingInvitation", id: `EVENT:${sourcingEventId}` },
      ],
    }),
    inviteSuppliersToSourcingEvent: build.mutation<
      SourcingEventInvitation[],
      {
        sourcingEventId: string;
        buyerSupplierRelationshipIds: string[];
        supplierProfileIds?: string[];
      }
    >({
      query: ({
        sourcingEventId,
        buyerSupplierRelationshipIds,
        supplierProfileIds,
      }) => ({
        url: `/sourcing-events/${sourcingEventId}/supplier-invitations`,
        method: "POST",
        body: {
          buyerSupplierRelationshipIds,
          supplierProfileIds,
          idempotencyKey: crypto.randomUUID(),
        },
      }),
      invalidatesTags: (_result, _error, { sourcingEventId }) => [
        { type: "SourcingInvitation", id: `EVENT:${sourcingEventId}` },
        { type: "SourcingEvent", id: sourcingEventId },
      ],
    }),
  }),
});

export function useSourcingInvitationsApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listSupplierInvitationInbox: () =>
        settle(
          dispatch(
            sourcingInvitationsApi.endpoints.listSupplierInvitationInbox.initiate(),
          ),
        ),
      acceptSourcingInvitation: (invitationId: string) =>
        settle(
          dispatch(
            sourcingInvitationsApi.endpoints.acceptSourcingInvitation.initiate(
              invitationId,
            ),
          ),
        ),
      declineSourcingInvitation: (invitationId: string) =>
        settle(
          dispatch(
            sourcingInvitationsApi.endpoints.declineSourcingInvitation.initiate(
              invitationId,
            ),
          ),
        ),
      getInvitationQuoteForm: (invitationId: string) =>
        settle(
          dispatch(
            sourcingInvitationsApi.endpoints.getInvitationQuoteForm.initiate(
              invitationId,
            ),
          ),
        ),
      getSupplierManagement: (sourcingEventId: string) =>
        settle(
          dispatch(
            sourcingInvitationsApi.endpoints.getSupplierManagement.initiate(
              sourcingEventId,
            ),
          ),
        ),
      resendSourcingInvitation: (invitationId: string) =>
        settle(
          dispatch(
            sourcingInvitationsApi.endpoints.resendSourcingInvitation.initiate(
              invitationId,
            ),
          ),
        ),
      revokeSourcingInvitation: (invitationId: string) =>
        settle(
          dispatch(
            sourcingInvitationsApi.endpoints.revokeSourcingInvitation.initiate(
              invitationId,
            ),
          ),
        ),
      listSourcingEventInvitations: (sourcingEventId: string) =>
        settle(
          dispatch(
            sourcingInvitationsApi.endpoints.listSourcingEventInvitations.initiate(
              sourcingEventId,
            ),
          ),
        ),
      inviteSuppliersToSourcingEvent: (
        sourcingEventId: string,
        buyerSupplierRelationshipIds: string[],
        supplierProfileIds: string[] = [],
      ) =>
        settle(
          dispatch(
            sourcingInvitationsApi.endpoints.inviteSuppliersToSourcingEvent.initiate(
              {
                sourcingEventId,
                buyerSupplierRelationshipIds,
                supplierProfileIds,
              },
            ),
          ),
        ),
    }),
    [dispatch],
  );
}
