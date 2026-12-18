import { useMemo } from "react";
import type { Paginated } from "../types/purchase-requisition";
import { baseApi, settle, withQuery } from "./baseApi";
import { useAppDispatch } from "../store/hooks";

export type AuditEvent = {
  id: string;
  tenantId?: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  actorUserId: string | null;
  metadata?: Record<string, unknown> | null;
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

const auditApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listAuditEvents: build.query<Paginated<AuditEvent>, AuditListParams>({
      query: (params) => ({ url: withQuery("/common/audit-events", params) }),
      providesTags: [{ type: "AuditEvent", id: "LIST" }],
      keepUnusedDataFor: 0,
    }),
    getDocumentHistory: build.query<
      AuditEvent[],
      { resourceType: string; resourceId: string }
    >({
      query: ({ resourceType, resourceId }) => ({
        url: `/common/document-history/${encodeURIComponent(resourceType)}/${encodeURIComponent(resourceId)}`,
      }),
      providesTags: (_result, _error, arg) => [
        { type: "AuditEvent", id: `${arg.resourceType}:${arg.resourceId}` },
      ],
      keepUnusedDataFor: 0,
    }),
  }),
});

export const { useGetDocumentHistoryQuery } = auditApi;

export function useAuditApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listAuditEvents: (params: AuditListParams = {}) =>
        settle(dispatch(auditApi.endpoints.listAuditEvents.initiate(params))),
      getDocumentHistory: (resourceType: string, resourceId: string) =>
        settle(
          dispatch(
            auditApi.endpoints.getDocumentHistory.initiate({
              resourceType,
              resourceId,
            }),
          ),
        ),
    }),
    [dispatch],
  );
}
