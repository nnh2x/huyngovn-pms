import { useMemo } from "react";
import type {
  ApprovalEvent,
  ApprovalInstance,
  ApprovalTask,
} from "../types/approval";
import { baseApi, settle } from "./baseApi";
import { useAppDispatch } from "../store/hooks";

const approvalInstancesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listApprovalInbox: build.query<ApprovalTask[], void>({
      query: () => ({ url: "/approval-instances/tasks/inbox" }),
      providesTags: [{ type: "ApprovalInstance", id: "INBOX" }],
    }),
    listApprovalHistory: build.query<ApprovalTask[], void>({
      query: () => ({ url: "/approval-instances/tasks/history" }),
      providesTags: [{ type: "ApprovalInstance", id: "HISTORY" }],
    }),
    getApprovalInstance: build.query<ApprovalInstance, string>({
      query: (id) => ({ url: `/approval-instances/${id}` }),
      providesTags: (_result, _error, id) => [{ type: "ApprovalInstance", id }],
    }),
    listApprovalInstancesForDocument: build.query<
      ApprovalInstance[],
      { documentType: string; documentId: string }
    >({
      query: ({ documentType, documentId }) => ({
        url: "/approval-instances",
        params: { documentType, documentId },
      }),
      providesTags: (_result, _error, arg) => [
        {
          type: "ApprovalInstance",
          id: `${arg.documentType}:${arg.documentId}`,
        },
      ],
    }),
    listApprovalInstanceEvents: build.query<ApprovalEvent[], string>({
      query: (id) => ({ url: `/approval-instances/${id}/events` }),
      providesTags: (_result, _error, id) => [
        { type: "ApprovalInstance", id: `${id}:events` },
      ],
    }),
    actOnApprovalTask: build.mutation<
      ApprovalInstance,
      {
        taskId: string;
        action: "approve" | "reject" | "return";
        idempotencyKey: string;
        comment?: string;
      }
    >({
      query: ({ taskId, action, idempotencyKey, comment }) => ({
        url: `/approval-instances/tasks/${taskId}/${action}`,
        method: "POST",
        body: { idempotencyKey, comment },
      }),
      invalidatesTags: [
        { type: "ApprovalInstance", id: "INBOX" },
        { type: "ProcurementDashboard", id: "CURRENT" },
        { type: "PurchaseRequisition", id: "LIST" },
        { type: "PurchaseOrder", id: "LIST" },
      ],
    }),
  }),
});

export function useApprovalInstancesApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listApprovalInbox: (fresh = false) =>
        settle(
          dispatch(
            approvalInstancesApi.endpoints.listApprovalInbox.initiate(
              undefined,
              { forceRefetch: fresh },
            ),
          ),
        ),
      listApprovalHistory: () =>
        settle(
          dispatch(
            approvalInstancesApi.endpoints.listApprovalHistory.initiate(),
          ),
        ),
      getApprovalInstance: (id: string, fresh = false) =>
        settle(
          dispatch(
            approvalInstancesApi.endpoints.getApprovalInstance.initiate(id, {
              forceRefetch: fresh,
            }),
          ),
        ),
      listApprovalInstancesForDocument: (
        documentType: string,
        documentId: string,
        fresh = false,
      ) =>
        settle(
          dispatch(
            approvalInstancesApi.endpoints.listApprovalInstancesForDocument.initiate(
              { documentType, documentId },
              { forceRefetch: fresh },
            ),
          ),
        ),
      listApprovalInstanceEvents: (id: string) =>
        settle(
          dispatch(
            approvalInstancesApi.endpoints.listApprovalInstanceEvents.initiate(
              id,
            ),
          ),
        ),
      actOnApprovalTask: (
        taskId: string,
        action: "approve" | "reject" | "return",
        idempotencyKey: string,
        comment?: string,
      ) =>
        settle(
          dispatch(
            approvalInstancesApi.endpoints.actOnApprovalTask.initiate({
              taskId,
              action,
              idempotencyKey,
              comment,
            }),
          ),
        ),
    }),
    [dispatch],
  );
}
