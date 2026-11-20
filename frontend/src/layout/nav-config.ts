import type { PortalRole } from '../types/auth';

export type NavItem = {
  to: string;
  label: string;
  group?: string;
  /** Decorative glyph for sidebar (Figma nav icons). */
  icon?: string;
};

export function navForPortal(portal: PortalRole): NavItem[] {
  if (portal === 'supplier') {
    return [
      { to: '/supplier/dashboard', label: 'Overview', group: 'WORKSPACE', icon: '▣' },
      { to: '/supplier/invitations', label: 'Sourcing invitations', group: 'WORKSPACE', icon: '◎' },
      { to: '/supplier/quotations', label: 'Quotations', group: 'WORKSPACE', icon: '⇄' },
      { to: '/supplier/purchase-orders', label: 'Purchase orders', group: 'WORKSPACE', icon: '▤' },
    ];
  }
  return [
    { to: '/buyer/dashboard', label: 'Overview', group: 'WORKSPACE', icon: '▣' },
    {
      to: '/buyer/purchase-requisitions',
      label: 'Purchase requisitions',
      group: 'WORKSPACE',
      icon: '▤',
    },
    { to: '/buyer/approvals', label: 'Approvals', group: 'WORKSPACE', icon: '✓' },
    { to: '/buyer/sourcing', label: 'RFQ / RFP', group: 'WORKSPACE', icon: '⌕' },
    {
      to: '/buyer/supplier-quotations',
      label: 'Supplier quotations',
      group: 'WORKSPACE',
      icon: '◎',
    },
    {
      to: '/buyer/evaluation',
      label: 'Evaluation & award',
      group: 'WORKSPACE',
      icon: '★',
    },
    {
      to: '/buyer/purchase-orders',
      label: 'Purchase orders',
      group: 'WORKSPACE',
      icon: '▥',
    },
    {
      to: '/buyer/goods-receipts',
      label: 'Goods receipts',
      group: 'WORKSPACE',
      icon: '▦',
    },
    {
      to: '/buyer/invoice-matching',
      label: 'Invoice matching',
      group: 'WORKSPACE',
      icon: '▧',
    },
    {
      to: '/buyer/master/items',
      label: 'Master data',
      group: 'MASTER DATA',
      icon: '▦',
    },
    { to: '/buyer/budget', label: 'Budget control', group: 'WORKSPACE', icon: '◎' },
    {
      to: '/buyer/reports',
      label: 'Reports & audit',
      group: 'WORKSPACE',
      icon: '▨',
    },
  ];
}