import type { PortalRole } from '../types/auth';

export type NavItem = {
  to: string;
  label: string;
  group?: string;
};

export function navForPortal(portal: PortalRole): NavItem[] {
  if (portal === 'supplier') {
    return [
      { to: '/supplier/dashboard', label: 'Tổng quan', group: 'Supplier' },
      { to: '/supplier/invitations', label: 'Lời mời sourcing' },
      { to: '/supplier/quotations', label: 'Báo giá' },
      { to: '/supplier/purchase-orders', label: 'Đơn mua hàng' },
    ];
  }
  return [
    { to: '/buyer/dashboard', label: 'Tổng quan', group: 'Buyer' },
    { to: '/buyer/purchase-requisitions', label: 'Purchase Requisition' },
    { to: '/buyer/approvals', label: 'Phê duyệt' },
    { to: '/buyer/sourcing', label: 'RFQ / RFP' },
    { to: '/buyer/budget', label: 'Ngân sách' },
    { to: '/buyer/suppliers', label: 'Nhà cung cấp' },
    { to: '/buyer/purchase-orders', label: 'Purchase Order' },
  ];
}