import type { MessageKey } from '../i18n/messages';
import type { PortalRole } from '../types/auth';

export type NavItem = {
  to: string;
  labelKey: MessageKey;
  groupKey?: MessageKey;
  /** Decorative glyph for sidebar (Figma nav icons). */
  icon?: string;
};

export const MASTER_NAV_ITEMS: NavItem[] = [
  { to: '/buyer/master/items', labelKey: 'nav.items', groupKey: 'nav.group.master', icon: '▦' },
  { to: '/buyer/master/uom', labelKey: 'nav.uom', groupKey: 'nav.group.master', icon: '▦' },
  { to: '/buyer/master/locations', labelKey: 'nav.locations', groupKey: 'nav.group.master', icon: '▦' },
  { to: '/buyer/master/cost-centers', labelKey: 'nav.costCenters', groupKey: 'nav.group.master', icon: '▦' },
  { to: '/buyer/master/organization', labelKey: 'nav.organization', groupKey: 'nav.group.master', icon: '▦' },
  { to: '/buyer/master/fiscal-budget', labelKey: 'nav.fiscal', groupKey: 'nav.group.master', icon: '▦' },
  { to: '/buyer/master/company', labelKey: 'nav.company', groupKey: 'nav.group.master', icon: '▦' },
  { to: '/buyer/master/procurement', labelKey: 'nav.procurement', groupKey: 'nav.group.master', icon: '▦' },
  { to: '/buyer/master/approvals', labelKey: 'nav.workflows', groupKey: 'nav.group.master', icon: '▦' },
  { to: '/buyer/master/employees', labelKey: 'nav.employees', groupKey: 'nav.group.master', icon: '▦' },
  { to: '/buyer/master/suppliers', labelKey: 'nav.suppliers', groupKey: 'nav.group.master', icon: '▦' },
];

export function navForPortal(portal: PortalRole): NavItem[] {
  if (portal === 'supplier') {
    return [
      { to: '/supplier/dashboard', labelKey: 'nav.overview', groupKey: 'nav.group.workspace', icon: '▣' },
      { to: '/supplier/invitations', labelKey: 'nav.invitations', groupKey: 'nav.group.workspace', icon: '◎' },
      { to: '/supplier/quotations', labelKey: 'nav.quotations', groupKey: 'nav.group.workspace', icon: '⇄' },
      { to: '/supplier/purchase-orders', labelKey: 'nav.po', groupKey: 'nav.group.workspace', icon: '▤' },
    ];
  }
  return [
    { to: '/buyer/dashboard', labelKey: 'nav.overview', groupKey: 'nav.group.workspace', icon: '▣' },
    { to: '/buyer/purchase-requisitions', labelKey: 'nav.pr', groupKey: 'nav.group.procure', icon: '▤' },
    { to: '/buyer/approvals', labelKey: 'nav.approvals', groupKey: 'nav.group.procure', icon: '✓' },
    { to: '/buyer/rfq', labelKey: 'nav.rfq', groupKey: 'nav.group.procure', icon: '⌕' },
    { to: '/buyer/rfp', labelKey: 'nav.rfp', groupKey: 'nav.group.procure', icon: '✎' },
    { to: '/buyer/supplier-quotations', labelKey: 'nav.supplierQuotes', groupKey: 'nav.group.procure', icon: '◎' },
    { to: '/buyer/evaluation', labelKey: 'nav.evaluation', groupKey: 'nav.group.procure', icon: '★' },
    { to: '/buyer/purchase-orders', labelKey: 'nav.po', groupKey: 'nav.group.procure', icon: '▥' },
    { to: '/buyer/goods-receipts', labelKey: 'nav.grn', groupKey: 'nav.group.procure', icon: '▦' },
    { to: '/buyer/invoice-matching', labelKey: 'nav.invoice', groupKey: 'nav.group.procure', icon: '▧' },
    { to: '/buyer/budget', labelKey: 'nav.budget', groupKey: 'nav.group.finance', icon: '◎' },
    { to: '/buyer/reports', labelKey: 'nav.reports', groupKey: 'nav.group.finance', icon: '▨' },
    { to: '/buyer/master', labelKey: 'nav.group.master', groupKey: 'nav.group.master', icon: '▦' },
  ];
}

export function searchableNavForPortal(portal: PortalRole): NavItem[] {
  if (portal === 'supplier') return navForPortal('supplier');
  return [
    ...navForPortal('buyer').filter((item) => item.to !== '/buyer/master'),
    ...MASTER_NAV_ITEMS,
  ];
}
