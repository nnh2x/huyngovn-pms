import type { PurchaseRequisitionStatus } from '../../database/entities/purchase-requisition.entity';

export type PrListBudgetStatus = 'none' | 'reserved' | 'released';

export function derivePrListBudgetStatus(
  status: PurchaseRequisitionStatus,
  activeReservationCount: number,
  totalReservationCount: number,
): PrListBudgetStatus {
  if (activeReservationCount > 0) return 'reserved';
  if (totalReservationCount > 0) return 'released';
  if (status === 'submitted') return 'none';
  return 'none';
}
