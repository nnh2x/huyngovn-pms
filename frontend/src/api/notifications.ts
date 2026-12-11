import { useMemo } from 'react';
import type { Paginated } from '../types/purchase-requisition';
import { baseApi, settle, withQuery } from './baseApi';
import { useAppDispatch } from '../store/hooks';

export type InAppNotification = {
  id: string;
  eventType: string;
  title: string;
  body: string;
  payload?: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
};

type PageParams = { page?: number; limit?: number; search?: string };

const notificationsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listNotificationInbox: build.query<Paginated<InAppNotification>, PageParams>({
      query: (params) => ({ url: withQuery('/notifications/inbox', params) }),
      providesTags: [{ type: 'Notification', id: 'LIST' }],
    }),
    markNotificationRead: build.mutation<InAppNotification, string>({
      query: (id) => ({
        url: `/notifications/inbox/${id}/read`,
        method: 'PATCH',
      }),
      invalidatesTags: [{ type: 'Notification', id: 'LIST' }],
    }),
    processNotificationOutbox: build.mutation<
      { processed: number; sent: number; failed: number },
      void
    >({
      query: () => ({ url: '/notifications/process-outbox', method: 'POST' }),
      invalidatesTags: [{ type: 'Notification', id: 'LIST' }],
    }),
  }),
});

export function useNotificationsApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listNotificationInbox: (params: PageParams = {}) =>
        settle(
          dispatch(
            notificationsApi.endpoints.listNotificationInbox.initiate(params),
          ),
        ),
      markNotificationRead: (id: string) =>
        settle(
          dispatch(notificationsApi.endpoints.markNotificationRead.initiate(id)),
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
