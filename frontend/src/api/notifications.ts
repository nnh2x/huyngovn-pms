import { useMemo } from "react";
import type { Paginated } from "../types/purchase-requisition";
import { baseApi, settle, withQuery } from "./baseApi";
import { useAppDispatch } from "../store/hooks";

export type NotificationStatusFilter = "all" | "unread";

export type InAppNotification = {
  id: string;
  tenantId?: string;
  recipientUserId?: string | null;
  eventType: string;
  title: string;
  body: string;
  payload?: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
};

export type NotificationListParams = {
  page?: number;
  limit?: number;
  search?: string;
  /** Business-domain filter key (approval, sourcing, purchase_order,
   * finance, information, system) — resolved server-side by event_type. */
  type?: string;
  status?: NotificationStatusFilter;
};

export type UnreadCountResult = { unreadCount: number };

export const notificationsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listNotificationInbox: build.query<
      Paginated<InAppNotification>,
      NotificationListParams
    >({
      query: (params) => ({ url: withQuery("/notifications/inbox", params) }),
      providesTags: [{ type: "Notification", id: "LIST" }],
    }),
    unreadNotificationCount: build.query<UnreadCountResult, undefined>({
      query: () => ({ url: "/notifications/inbox/unread-count" }),
      providesTags: [{ type: "Notification", id: "UNREAD_COUNT" }],
    }),
    markNotificationRead: build.mutation<InAppNotification, string>({
      query: (id) => ({
        url: `/notifications/inbox/${id}/read`,
        method: "PATCH",
      }),
      // No tag invalidation: callers patch the cache optimistically so a
      // single-item update never refetches the whole list.
    }),
    markAllNotificationsRead: build.mutation<{ updated: number }, void>({
      query: () => ({ url: "/notifications/inbox/read-all", method: "POST" }),
    }),
    processNotificationOutbox: build.mutation<
      { processed: number; sent: number; failed: number },
      void
    >({
      query: () => ({ url: "/notifications/process-outbox", method: "POST" }),
      invalidatesTags: [{ type: "Notification", id: "LIST" }],
    }),
  }),
});

/** Global unread count for the header badge; polls so new notifications
 * surface without a page reload (no WS/SSE infra exists for inbox). */
export function useUnreadNotificationCount() {
  return notificationsApi.endpoints.unreadNotificationCount.useQuery(
    undefined,
    {
      pollingInterval: 30_000,
      refetchOnFocus: true,
    },
  );
}

type Dispatch = ReturnType<typeof useAppDispatch>;

/**
 * Optimistically stamps `readAt` on one row across every cached list page
 * for the given filters, and decrements the cached unread count when the
 * row was unread. Returns an undo function for rollback on mutation error.
 */
export function patchNotificationRead(
  dispatch: Dispatch,
  filters: Omit<NotificationListParams, "page">,
  loadedPages: number,
  id: string,
  readAtIso: string,
  wasUnread: boolean,
): () => void {
  const undos: Array<() => void> = [];
  for (let page = 1; page <= loadedPages; page += 1) {
    const patch = dispatch(
      notificationsApi.util.updateQueryData(
        "listNotificationInbox",
        { ...filters, page },
        (draft) => {
          const row = draft.data.find((n) => n.id === id);
          if (row && !row.readAt) row.readAt = readAtIso;
        },
      ),
    );
    undos.push(() => patch.undo());
  }
  if (wasUnread) {
    const patch = dispatch(
      notificationsApi.util.updateQueryData(
        "unreadNotificationCount",
        undefined,
        (draft) => {
          draft.unreadCount = Math.max(0, draft.unreadCount - 1);
        },
      ),
    );
    undos.push(() => patch.undo());
  }
  return () => undos.forEach((undo) => undo());
}

/** Optimistic mark-all-read across cached list pages + the unread count. */
export function patchAllNotificationsRead(
  dispatch: Dispatch,
  filters: Omit<NotificationListParams, "page">,
  loadedPages: number,
  readAtIso: string,
): () => void {
  const undos: Array<() => void> = [];
  for (let page = 1; page <= loadedPages; page += 1) {
    const patch = dispatch(
      notificationsApi.util.updateQueryData(
        "listNotificationInbox",
        { ...filters, page },
        (draft) => {
          draft.data.forEach((row) => {
            if (!row.readAt) row.readAt = readAtIso;
          });
        },
      ),
    );
    undos.push(() => patch.undo());
  }
  const countPatch = dispatch(
    notificationsApi.util.updateQueryData(
      "unreadNotificationCount",
      undefined,
      (draft) => {
        draft.unreadCount = 0;
      },
    ),
  );
  undos.push(() => countPatch.undo());
  return () => undos.forEach((undo) => undo());
}

export function useNotificationsApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listNotificationInbox: (
        params: NotificationListParams = {},
        forceRefetch = false,
      ) =>
        settle(
          dispatch(
            notificationsApi.endpoints.listNotificationInbox.initiate(params, {
              forceRefetch,
            }),
          ),
        ),
      markNotificationRead: (id: string) =>
        settle(
          dispatch(
            notificationsApi.endpoints.markNotificationRead.initiate(id),
          ),
        ),
      markAllNotificationsRead: () =>
        settle(
          dispatch(
            notificationsApi.endpoints.markAllNotificationsRead.initiate(),
          ),
        ),
      processNotificationOutbox: () =>
        settle(
          dispatch(
            notificationsApi.endpoints.processNotificationOutbox.initiate(),
          ),
        ),
    }),
    [dispatch],
  );
}
