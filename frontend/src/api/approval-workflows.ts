import { apiFetch } from './client';

export type ApprovalWorkflowRow = {
  id: string;
  documentType: string;
  name: string;
  version: number;
  status: 'draft' | 'active' | 'retired';
  orgUnitId: string | null;
  costCenterId: string | null;
  minAmount: string | null;
  maxAmount: string | null;
};

const DOC_TYPES = [
  'purchase_requisition',
  'purchase_order',
  'budget_adjustment',
  'cancellation',
] as const;

export type ApprovalDocumentType = (typeof DOC_TYPES)[number];

export function listApprovalWorkflows(token: string): Promise<ApprovalWorkflowRow[]> {
  return apiFetch('/approval-workflows', { token });
}

export function createApprovalWorkflow(
  token: string,
  body: {
    documentType: ApprovalDocumentType;
    name: string;
    steps: { stepIndex: number; approverRole: string }[];
    orgUnitId?: string;
    costCenterId?: string;
    minAmount?: string;
    maxAmount?: string;
  },
): Promise<ApprovalWorkflowRow> {
  return apiFetch('/approval-workflows', {
    token,
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function activateApprovalWorkflow(
  token: string,
  id: string,
): Promise<ApprovalWorkflowRow> {
  return apiFetch(`/approval-workflows/${id}/activate`, {
    token,
    method: 'POST',
  });
}

export type ApprovalWorkflowDetail = ApprovalWorkflowRow & {
  steps: { stepIndex: number; approverRole: string }[];
};

export function getApprovalWorkflow(
  token: string,
  id: string,
): Promise<ApprovalWorkflowDetail> {
  return apiFetch(`/approval-workflows/${id}`, { token });
}

export function newVersionApprovalWorkflow(
  token: string,
  id: string,
): Promise<ApprovalWorkflowDetail> {
  return apiFetch(`/approval-workflows/${id}/new-version`, {
    token,
    method: 'POST',
  });
}

export function matchApprovalWorkflow(
  token: string,
  body: {
    documentType: ApprovalDocumentType;
    amount: string;
    orgUnitId?: string;
    costCenterId?: string;
  },
): Promise<ApprovalWorkflowDetail | null> {
  return apiFetch('/approval-workflows/match', {
    token,
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export { DOC_TYPES as APPROVAL_DOCUMENT_TYPES };