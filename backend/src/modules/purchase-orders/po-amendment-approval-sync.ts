import type { ApprovalInstance } from '../../database/entities/approval-instance.entity';
import type {
  PoAmendmentApprovalStatus,
  PoAmendmentRequest,
  PoAmendmentRequestStatus,
} from '../../database/entities/po-amendment-request.entity';

export type PoAmendmentApprovalSyncTarget = {
  status: PoAmendmentRequestStatus;
  approvalStatus: PoAmendmentApprovalStatus;
  supplierStatus: PoAmendmentRequest['supplierStatus'];
};

export function mapApprovalInstanceToPoAmendment(
  amendment: PoAmendmentRequest,
  instance: ApprovalInstance,
): PoAmendmentApprovalSyncTarget | null {
  if (!amendment.approvalInstanceId || amendment.approvalStatus !== 'pending') {
    return null;
  }
  if (instance.status === 'in_progress') return null;

  if (instance.status === 'approved') {
    return {
      status: 'pending_supplier',
      approvalStatus: 'approved',
      supplierStatus: 'pending',
    };
  }
  if (instance.status === 'rejected') {
    return {
      status: 'rejected',
      approvalStatus: 'rejected',
      supplierStatus: 'none',
    };
  }
  if (instance.status === 'returned') {
    return {
      status: 'draft',
      approvalStatus: 'none',
      supplierStatus: 'none',
    };
  }
  if (instance.status === 'cancelled') {
    return {
      status: 'rejected',
      approvalStatus: 'rejected',
      supplierStatus: 'none',
    };
  }
  return null;
}
