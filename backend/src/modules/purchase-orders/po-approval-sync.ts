import type { ApprovalInstance } from '../../database/entities/approval-instance.entity';
import type {
  PurchaseOrder,
  PurchaseOrderApprovalStatus,
  PurchaseOrderStatus,
} from '../../database/entities/purchase-order.entity';

export type PoApprovalSyncTarget = {
  status: PurchaseOrderStatus;
  approvalStatus: PurchaseOrderApprovalStatus;
};

export function mapApprovalInstanceToPo(
  order: PurchaseOrder,
  instance: ApprovalInstance,
): PoApprovalSyncTarget | null {
  if (!order.approvalInstanceId || order.approvalStatus !== 'pending') {
    return null;
  }
  if (instance.status === 'in_progress') return null;

  if (instance.status === 'approved') {
    return { status: 'approved', approvalStatus: 'approved' };
  }
  if (instance.status === 'rejected') {
    return { status: 'cancelled', approvalStatus: 'rejected' };
  }
  if (instance.status === 'returned') {
    return { status: 'draft', approvalStatus: 'returned' };
  }
  if (instance.status === 'cancelled') {
    return { status: 'cancelled', approvalStatus: 'rejected' };
  }
  return null;
}
