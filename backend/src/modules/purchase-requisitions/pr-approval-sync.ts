import type { EntityManager } from 'typeorm';
import { ApprovalInstance } from '../../database/entities/approval-instance.entity';
import type {
  PurchaseRequisition,
  PurchaseRequisitionApprovalStatus,
  PurchaseRequisitionStatus,
} from '../../database/entities/purchase-requisition.entity';

export type ApprovalSyncTarget = {
  status: PurchaseRequisitionStatus;
  approvalStatus: PurchaseRequisitionApprovalStatus;
  shouldReleaseBudget: boolean;
  releaseReason: 'reject' | 'recall' | null;
};

export function mapApprovalInstanceToPr(
  pr: PurchaseRequisition,
  instance: ApprovalInstance,
): ApprovalSyncTarget | null {
  if (!pr.approvalInstanceId || pr.approvalStatus !== 'pending') {
    return null;
  }
  if (instance.status === 'in_progress') return null;

  if (instance.status === 'approved') {
    return {
      status: 'approved',
      approvalStatus: 'approved',
      shouldReleaseBudget: false,
      releaseReason: null,
    };
  }
  if (instance.status === 'rejected') {
    return {
      status: 'rejected',
      approvalStatus: 'rejected',
      shouldReleaseBudget: true,
      releaseReason: 'reject',
    };
  }
  if (instance.status === 'returned') {
    return {
      status: 'returned',
      approvalStatus: 'returned',
      shouldReleaseBudget: true,
      releaseReason: 'recall',
    };
  }
  if (instance.status === 'cancelled') {
    return {
      status: 'recalled',
      approvalStatus: 'rejected',
      shouldReleaseBudget: true,
      releaseReason: 'recall',
    };
  }
  return null;
}

export async function loadApprovalInstance(
  manager: EntityManager,
  tenantId: string,
  instanceId: string,
): Promise<ApprovalInstance | null> {
  return manager.getRepository(ApprovalInstance).findOne({
    where: { id: instanceId, tenantId },
  });
}
