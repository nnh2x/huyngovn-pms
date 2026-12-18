import { useMemo } from "react";
import { baseApi, settle } from "./baseApi";
import type { Paginated } from "../types/purchase-requisition";
import { useAppDispatch } from "../store/hooks";

export type ApprovalWorkflowRow = {
  id: string;
  documentType: string;
  name: string;
  version: number;
  status: "draft" | "active" | "retired";
  orgUnitId: string | null;
  costCenterId: string | null;
  minAmount: string | null;
  maxAmount: string | null;
};

import {
  APPROVAL_DOCUMENT_TYPE_VALUES,
  type ApprovalDocumentType,
} from "../types/enums";

export type { ApprovalDocumentType };

const DOC_TYPES = APPROVAL_DOCUMENT_TYPE_VALUES;

export type ApprovalWorkflowDetail = ApprovalWorkflowRow & {
  steps: {
    stepIndex: number;
    approverRole: string;
    approverUserId?: string | null;
  }[];
};

type CreateApprovalWorkflowBody = {
  documentType: ApprovalDocumentType;
  name: string;
  steps: { stepIndex: number; approverRole: string; approverUserId?: string }[];
  orgUnitId?: string;
  costCenterId?: string;
  minAmount?: string;
  maxAmount?: string;
};

type UpdateApprovalWorkflowBody = {
  documentType?: ApprovalDocumentType;
  name?: string;
  orgUnitId?: string | null;
  costCenterId?: string | null;
  minAmount?: string | null;
  maxAmount?: string | null;
  steps?: {
    stepIndex: number;
    approverRole: string;
    approverUserId?: string;
  }[];
};

type MatchApprovalWorkflowBody = {
  documentType: ApprovalDocumentType;
  amount: string;
  orgUnitId?: string;
  costCenterId?: string;
};

const approvalWorkflowsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listApprovalWorkflows: build.query<ApprovalWorkflowRow[], void>({
      query: () => ({ url: "/approval-workflows" }),
      providesTags: [{ type: "ApprovalWorkflow", id: "LIST" }],
    }),
    listApprovalWorkflowsPaged: build.query<
      Paginated<ApprovalWorkflowRow>,
      { page: number; limit: number; status?: string; search?: string }
    >({
      query: (params) => ({ url: "/approval-workflows", params }),
      providesTags: [{ type: "ApprovalWorkflow", id: "LIST" }],
    }),
    getApprovalWorkflow: build.query<ApprovalWorkflowDetail, string>({
      query: (id) => ({ url: `/approval-workflows/${id}` }),
      providesTags: (_result, _error, id) => [{ type: "ApprovalWorkflow", id }],
    }),
    createApprovalWorkflow: build.mutation<
      ApprovalWorkflowRow,
      CreateApprovalWorkflowBody
    >({
      query: (body) => ({ url: "/approval-workflows", method: "POST", body }),
      invalidatesTags: [{ type: "ApprovalWorkflow", id: "LIST" }],
    }),
    activateApprovalWorkflow: build.mutation<ApprovalWorkflowRow, string>({
      query: (id) => ({
        url: `/approval-workflows/${id}/activate`,
        method: "POST",
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: "ApprovalWorkflow", id: "LIST" },
        { type: "ApprovalWorkflow", id },
      ],
    }),
    newVersionApprovalWorkflow: build.mutation<ApprovalWorkflowDetail, string>({
      query: (id) => ({
        url: `/approval-workflows/${id}/new-version`,
        method: "POST",
      }),
      invalidatesTags: [{ type: "ApprovalWorkflow", id: "LIST" }],
    }),
    updateApprovalWorkflow: build.mutation<
      ApprovalWorkflowDetail,
      { id: string; body: UpdateApprovalWorkflowBody }
    >({
      query: ({ id, body }) => ({
        url: `/approval-workflows/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "ApprovalWorkflow", id: "LIST" },
        { type: "ApprovalWorkflow", id },
      ],
    }),
    matchApprovalWorkflow: build.mutation<
      ApprovalWorkflowDetail | null,
      MatchApprovalWorkflowBody
    >({
      query: (body) => ({
        url: "/approval-workflows/match",
        method: "POST",
        body,
      }),
    }),
  }),
});

export { DOC_TYPES as APPROVAL_DOCUMENT_TYPES };

export function useApprovalWorkflowsApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listApprovalWorkflows: () =>
        settle(
          dispatch(
            approvalWorkflowsApi.endpoints.listApprovalWorkflows.initiate(),
          ),
        ),
      listApprovalWorkflowsPaged: (params: {
        page: number;
        limit: number;
        status?: string;
        search?: string;
      }) =>
        settle(
          dispatch(
            approvalWorkflowsApi.endpoints.listApprovalWorkflowsPaged.initiate(
              params,
            ),
          ),
        ),
      createApprovalWorkflow: (body: CreateApprovalWorkflowBody) =>
        settle(
          dispatch(
            approvalWorkflowsApi.endpoints.createApprovalWorkflow.initiate(
              body,
            ),
          ),
        ),
      activateApprovalWorkflow: (id: string) =>
        settle(
          dispatch(
            approvalWorkflowsApi.endpoints.activateApprovalWorkflow.initiate(
              id,
            ),
          ),
        ),
      getApprovalWorkflow: (id: string) =>
        settle(
          dispatch(
            approvalWorkflowsApi.endpoints.getApprovalWorkflow.initiate(id),
          ),
        ),
      newVersionApprovalWorkflow: (id: string) =>
        settle(
          dispatch(
            approvalWorkflowsApi.endpoints.newVersionApprovalWorkflow.initiate(
              id,
            ),
          ),
        ),
      updateApprovalWorkflow: (id: string, body: UpdateApprovalWorkflowBody) =>
        settle(
          dispatch(
            approvalWorkflowsApi.endpoints.updateApprovalWorkflow.initiate({
              id,
              body,
            }),
          ),
        ),
      matchApprovalWorkflow: (body: MatchApprovalWorkflowBody) =>
        settle(
          dispatch(
            approvalWorkflowsApi.endpoints.matchApprovalWorkflow.initiate(body),
          ),
        ),
    }),
    [dispatch],
  );
}
