import type { MessageKey } from "../i18n/messages";
import type { PortalRole } from "../types/auth";

export type NavItem = {
  to: string;
  labelKey: MessageKey;
  groupKey?: MessageKey;
  /** Optional sub-section inside the master-data submenu (e.g. integration tools). */
  sectionKey?: MessageKey;
  /** Decorative glyph for sidebar (Figma nav icons). */
  icon?: string;
  /** Show a live count badge (e.g. pending information assignments). */
  badge?: "pendingAssignments";
};

/**
 * A top-level navigation group. Drives the template's top / two-column /
 * mixed layouts, where the header (or icon rail) selects a group and the
 * sider shows that group's items.
 */
export type NavGroup = {
  key: string;
  labelKey: MessageKey;
  /** Representative route used for the group icon. */
  iconPath: string;
  items: NavItem[];
};

export const MASTER_NAV_ITEMS: NavItem[] = [
  {
    to: "/buyer/master/items",
    labelKey: "nav.items",
    groupKey: "nav.group.master",
    icon: "▦",
  },
  {
    to: "/buyer/master/uom",
    labelKey: "nav.uom",
    groupKey: "nav.group.master",
    icon: "▦",
  },
  {
    to: "/buyer/master/currencies",
    labelKey: "nav.currencies",
    groupKey: "nav.group.master",
    icon: "¤",
  },
  {
    to: "/buyer/master/locations",
    labelKey: "nav.locations",
    groupKey: "nav.group.master",
    icon: "▦",
  },
  {
    to: "/buyer/master/cost-centers",
    labelKey: "nav.costCenters",
    groupKey: "nav.group.master",
    icon: "▦",
  },
  {
    to: "/buyer/master/organization",
    labelKey: "nav.organization",
    groupKey: "nav.group.master",
    icon: "▦",
  },
  {
    to: "/buyer/master/fiscal-budget",
    labelKey: "nav.fiscal",
    groupKey: "nav.group.master",
    icon: "▦",
  },
  {
    to: "/buyer/master/company",
    labelKey: "nav.company",
    groupKey: "nav.group.master",
    icon: "▦",
  },
  {
    to: "/buyer/master/procurement",
    labelKey: "nav.procurement",
    groupKey: "nav.group.master",
    icon: "▦",
  },
  {
    to: "/buyer/master/approvals",
    labelKey: "nav.workflows",
    groupKey: "nav.group.master",
    icon: "▦",
  },
  {
    to: "/buyer/master/employees",
    labelKey: "nav.employees",
    groupKey: "nav.group.master",
    icon: "▦",
  },
  {
    to: "/buyer/master/employee-delegations",
    labelKey: "nav.employeeDelegations",
    groupKey: "nav.group.master",
    icon: "↪",
  },
  {
    to: "/buyer/master/suppliers",
    labelKey: "nav.suppliers",
    groupKey: "nav.group.master",
    icon: "▦",
  },
  {
    to: "/buyer/master/payment-terms",
    labelKey: "nav.paymentTerms",
    groupKey: "nav.group.master",
    sectionKey: "nav.group.procurementTerms",
    icon: "▦",
  },
  {
    to: "/buyer/master/delivery-terms",
    labelKey: "nav.deliveryTerms",
    groupKey: "nav.group.master",
    sectionKey: "nav.group.procurementTerms",
    icon: "▦",
  },
  {
    to: "/buyer/master/import-history",
    labelKey: "nav.importHistory",
    groupKey: "nav.group.master",
    sectionKey: "nav.group.integration",
    icon: "▤",
  },
];

export function navForPortal(portal: PortalRole): NavItem[] {
  if (portal === "supplier") {
    return [
      {
        to: "/supplier/dashboard",
        labelKey: "nav.overview",
        groupKey: "nav.group.workspace",
        icon: "▣",
      },
      {
        to: "/supplier/invitations",
        labelKey: "nav.invitations",
        groupKey: "nav.group.workspace",
        icon: "◎",
      },
      {
        to: "/supplier/quotations",
        labelKey: "nav.quotations",
        groupKey: "nav.group.workspace",
        icon: "⇄",
      },
      {
        to: "/supplier/purchase-orders",
        labelKey: "nav.po",
        groupKey: "nav.group.workspace",
        icon: "▤",
      },
      {
        to: "/supplier/information-survey",
        labelKey: "nav.myAssignments",
        groupKey: "nav.group.workspace",
        icon: "✉",
        badge: "pendingAssignments",
      },
    ];
  }
  return [
    {
      to: "/buyer/dashboard",
      labelKey: "nav.overview",
      groupKey: "nav.group.workspace",
      icon: "▣",
    },
    {
      to: "/buyer/purchase-requisitions",
      labelKey: "nav.pr",
      groupKey: "nav.group.procure",
      icon: "▤",
    },
    {
      to: "/buyer/approvals",
      labelKey: "nav.approvals",
      groupKey: "nav.group.procure",
      icon: "✓",
    },
    {
      to: "/buyer/rfq",
      labelKey: "nav.rfq",
      groupKey: "nav.group.procure",
      icon: "⌕",
    },
    {
      to: "/buyer/rfp",
      labelKey: "nav.rfp",
      groupKey: "nav.group.procure",
      icon: "✎",
    },
    {
      to: "/buyer/supplier-quotations",
      labelKey: "nav.supplierQuotes",
      groupKey: "nav.group.procure",
      icon: "◎",
    },
    {
      to: "/buyer/evaluation",
      labelKey: "nav.evaluation",
      groupKey: "nav.group.procure",
      icon: "★",
    },
    {
      to: "/buyer/purchase-orders",
      labelKey: "nav.po",
      groupKey: "nav.group.procure",
      icon: "▥",
    },
    {
      to: "/buyer/goods-receipts",
      labelKey: "nav.grn",
      groupKey: "nav.group.procure",
      icon: "▦",
    },
    {
      to: "/buyer/invoice-matching",
      labelKey: "nav.invoice",
      groupKey: "nav.group.procure",
      icon: "▧",
    },
    {
      to: "/buyer/information-survey/overview",
      labelKey: "nav.informationOverview",
      groupKey: "nav.group.surveys",
      icon: "▣",
    },
    {
      to: "/buyer/information-survey/templates",
      labelKey: "nav.templates",
      groupKey: "nav.group.forms",
      icon: "▤",
    },
    {
      to: "/buyer/information-survey/requests",
      labelKey: "nav.informationRequests",
      groupKey: "nav.group.surveys",
      icon: "✎",
    },
    {
      to: "/buyer/information-survey/surveys",
      labelKey: "nav.surveys",
      groupKey: "nav.group.surveys",
      icon: "◎",
    },
    {
      to: "/buyer/information-survey/my-assignments",
      labelKey: "nav.myAssignments",
      groupKey: "nav.group.surveys",
      icon: "✉",
      badge: "pendingAssignments",
    },
    {
      to: "/buyer/information-survey/analytics",
      labelKey: "nav.responseAnalytics",
      groupKey: "nav.group.surveys",
      icon: "▨",
    },
    {
      to: "/buyer/budget",
      labelKey: "nav.budget",
      groupKey: "nav.group.finance",
      icon: "◎",
    },
    {
      to: "/buyer/reports",
      labelKey: "nav.reports",
      groupKey: "nav.group.finance",
      icon: "▨",
    },
    {
      to: "/buyer/storage",
      labelKey: "nav.bucket",
      groupKey: "nav.group.finance",
      icon: "▤",
    },
    {
      to: "/buyer/master",
      labelKey: "nav.group.master",
      groupKey: "nav.group.master",
      icon: "▦",
    },
    {
      to: "/buyer/master/integration",
      labelKey: "nav.group.integration",
      groupKey: "nav.group.integration",
      icon: "⚿",
    },
  ];
}

export function searchableNavForPortal(portal: PortalRole): NavItem[] {
  if (portal === "supplier") return navForPortal("supplier");
  return [
    ...navForPortal("buyer").filter(
      (item) =>
        item.to !== "/buyer/master" && item.to !== "/buyer/master/integration",
    ),
    ...MASTER_NAV_ITEMS,
  ];
}

/** Grouped navigation for the top / two-column / mixed layout modes. */
export function navGroupsForPortal(portal: PortalRole): NavGroup[] {
  const items = searchableNavForPortal(portal);
  const order: { key: string; labelKey: MessageKey }[] =
    portal === "supplier"
      ? [{ key: "workspace", labelKey: "nav.group.workspace" }]
      : [
          { key: "workspace", labelKey: "nav.group.workspace" },
          { key: "procure", labelKey: "nav.group.procure" },
          { key: "surveys", labelKey: "nav.group.surveys" },
          { key: "forms", labelKey: "nav.group.forms" },
          { key: "finance", labelKey: "nav.group.finance" },
          { key: "master", labelKey: "nav.group.master" },
          { key: "procurementTerms", labelKey: "nav.group.procurementTerms" },
          { key: "integration", labelKey: "nav.group.integration" },
        ];

  return order
    .map((group) => {
      const groupItems =
        portal === "buyer" && group.key === "master"
          ? MASTER_NAV_ITEMS.filter((item) => !item.sectionKey)
          : portal === "buyer" && group.key === "integration"
            ? MASTER_NAV_ITEMS.filter(
                (item) => item.sectionKey === "nav.group.integration",
              )
            : portal === "buyer" && group.key === "procurementTerms"
              ? MASTER_NAV_ITEMS.filter(
                  (item) => item.sectionKey === "nav.group.procurementTerms",
                )
              : items.filter((item) => groupKeyOf(item, portal) === group.key);
      return {
        key: group.key,
        labelKey: group.labelKey,
        iconPath: groupItems[0]?.to ?? "",
        items: groupItems,
      };
    })
    .filter((group) => group.items.length > 0);
}

function groupKeyOf(item: NavItem, portal: PortalRole): string {
  if (portal === "supplier") return "workspace";
  if (item.sectionKey === "nav.group.integration") return "integration";
  if (item.sectionKey === "nav.group.procurementTerms")
    return "procurementTerms";
  if (item.to.startsWith("/buyer/information-survey/templates")) return "forms";
  if (item.to.startsWith("/buyer/information-survey")) return "surveys";
  if (item.to.startsWith("/buyer/master")) return "master";
  if (
    item.to === "/buyer/budget" ||
    item.to === "/buyer/reports" ||
    item.to === "/buyer/storage"
  )
    return "finance";
  if (item.to === "/buyer/dashboard") return "workspace";
  return "procure";
}

/** Longest-prefix nav match for a pathname (list route of a detail page). */
export function matchNavItem(
  portal: PortalRole,
  pathname: string,
): NavItem | undefined {
  const items = searchableNavForPortal(portal);
  return [...items]
    .sort((a, b) => b.to.length - a.to.length)
    .find((item) => pathname === item.to || pathname.startsWith(`${item.to}/`));
}

/** Group key owning a pathname, for two-column/mixed sider derivation. */
export function groupKeyForPath(portal: PortalRole, pathname: string): string {
  const groups = navGroupsForPortal(portal);
  for (const group of groups) {
    const hit = group.items.some(
      (item) => pathname === item.to || pathname.startsWith(`${item.to}/`),
    );
    if (hit) return group.key;
  }
  return groups[0]?.key ?? "workspace";
}
