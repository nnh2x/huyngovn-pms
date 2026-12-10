export type ApprovalTask = {
  id: string;
  instanceId: string;
  stepIndex: number;
  approverRole: string;
  approverUserId?: string | null;
  delegatedToRole?: string | null;
  status: string;
  comment?: string | null;
};

export type ApprovalInstance = {
  id: string;
  documentType: string;
  documentId: string;
  workflowName: string;
  status: string;
  currentStepIndex: number;
  amount: string;
  tasks: ApprovalTask[];
};

export type ApprovalEvent = {
  id: string;
  actionType: string;
  actorUserId: string;
  comment?: string | null;
  createdAt: string;
};

export type AuthSession = {
  token: string;
  tenantId: string;
  email: string;
};
