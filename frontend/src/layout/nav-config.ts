import type { PortalRole } from '../types/auth';

export type NavItem = {
  to: string;
  label: string;
  group?: string;
};

export function navForPortal(portal: PortalRole): NavItem[] {
  if (portal === 'supplier') {
    return [
      { to: '/supplier/dashboard', label: 'Tổng quan', group: 'Tổng quan' },
      { to: '/supplier/invitations', label: 'Lời mời sourcing', group: 'Giao dịch' },
      { to: '/supplier/quotations', label: 'Báo giá', group: 'Giao dịch' },
      { to: '/supplier/purchase-orders', label: 'Đơn mua hàng', group: 'Giao dịch' },
    ];
  }
  return [
    { to: '/buyer/dashboard', label: 'Tổng quan', group: 'Tổng quan' },
    { to: '/buyer/purchase-requisitions', label: 'Purchase Requisition', group: 'Mua sắm' },
    { to: '/buyer/approvals', label: 'Phê duyệt', group: 'Mua sắm' },
    { to: '/buyer/sourcing', label: 'RFQ / RFP', group: 'Mua sắm' },
    { to: '/buyer/purchase-orders', label: 'Purchase Order', group: 'Mua sắm' },
    { to: '/buyer/budget', label: 'Ngân sách', group: 'Quản trị' },
    { to: '/buyer/suppliers', label: 'Nhà cung cấp', group: 'Quản trị' },
  ];
}
