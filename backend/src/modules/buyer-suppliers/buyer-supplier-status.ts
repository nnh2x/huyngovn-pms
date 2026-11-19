import type { BuyerSupplierLinkStatus } from '../../database/entities/buyer-supplier-relationship.entity';

const BUYER_STATUS_TARGETS: Record<string, BuyerSupplierLinkStatus[]> = {
  suspend: ['active'],
  activate: ['suspended'],
  blacklist: ['active', 'suspended', 'invited'],
};

export function assertBuyerStatusTransition(
  action: keyof typeof BUYER_STATUS_TARGETS,
  current: BuyerSupplierLinkStatus,
): BuyerSupplierLinkStatus {
  const allowedFrom = BUYER_STATUS_TARGETS[action];
  if (!allowedFrom?.includes(current)) {
    throw new Error(`Cannot ${action} from status ${current}`);
  }
  if (action === 'suspend') return 'suspended';
  if (action === 'activate') return 'active';
  return 'blacklisted';
}

export function canSupplierAccept(status: BuyerSupplierLinkStatus): boolean {
  return status === 'invited';
}
