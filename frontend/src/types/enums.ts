// Enum-like const objects for every fixed-value Select/Segmented control.
// Values must stay identical to the strings the backend API expects; each
// const is paired with a union type of the same name. Dynamic option lists
// fetched from the API (POs, suppliers, UOMs, periods, ...) are intentionally
// not modelled here — only hardcoded option sets belong in this file.

export const PortalRole = {
  Buyer: "buyer",
  Supplier: "supplier",
} as const;
export type PortalRole = (typeof PortalRole)[keyof typeof PortalRole];
export const PORTAL_ROLE_VALUES = Object.values(PortalRole);

export const AppLocale = {
  En: "en",
  Vi: "vi",
} as const;
export type AppLocale = (typeof AppLocale)[keyof typeof AppLocale];
export const APP_LOCALE_VALUES = Object.values(AppLocale);

export const ThemeId = {
  Light: "light",
  Dark: "dark",
} as const;
export type ThemeId = (typeof ThemeId)[keyof typeof ThemeId];
export const THEME_ID_VALUES = Object.values(ThemeId);

export const ThemeMode = {
  Light: "light",
  Dark: "dark",
  Auto: "auto",
} as const;
export type ThemeMode = (typeof ThemeMode)[keyof typeof ThemeMode];
export const THEME_MODE_VALUES = Object.values(ThemeMode);

export const NavigationStyle = {
  Side: "side",
  Top: "top",
  TwoColumn: "two-column",
  Mixed: "mixed",
} as const;
export type NavigationStyle =
  (typeof NavigationStyle)[keyof typeof NavigationStyle];
export const NAVIGATION_STYLE_VALUES = Object.values(NavigationStyle);

export const TabbarStyle = {
  Chrome: "chrome",
  Card: "card",
  Plain: "plain",
  Brisk: "brisk",
} as const;
export type TabbarStyle = (typeof TabbarStyle)[keyof typeof TabbarStyle];
export const TABBAR_STYLE_VALUES = Object.values(TabbarStyle);

export const TransitionName = {
  FadeSlide: "fade-slide",
  Fade: "fade",
  FadeUp: "fade-up",
  FadeDown: "fade-down",
} as const;
export type TransitionName =
  (typeof TransitionName)[keyof typeof TransitionName];
export const TRANSITION_NAME_VALUES = Object.values(TransitionName);

export const PurchaseRequisitionStatus = {
  Draft: "draft",
  PendingApproval: "pending_approval",
  Approved: "approved",
  Closed: "closed",
  Cancelled: "cancelled",
} as const;
export type PurchaseRequisitionStatus =
  (typeof PurchaseRequisitionStatus)[keyof typeof PurchaseRequisitionStatus];
export const PURCHASE_REQUISITION_STATUS_VALUES = Object.values(
  PurchaseRequisitionStatus,
);

export const ItemType = {
  Goods: "goods",
  Service: "service",
} as const;
export type ItemType = (typeof ItemType)[keyof typeof ItemType];
export const ITEM_TYPE_VALUES = Object.values(ItemType);

export const OrgUnitType = {
  Department: "department",
  Branch: "branch",
} as const;
export type OrgUnitType = (typeof OrgUnitType)[keyof typeof OrgUnitType];
export const ORG_UNIT_TYPE_VALUES = Object.values(OrgUnitType);

export const ApprovalDocumentType = {
  PurchaseRequisition: "purchase_requisition",
  PurchaseOrder: "purchase_order",
  BudgetAdjustment: "budget_adjustment",
  Cancellation: "cancellation",
} as const;
export type ApprovalDocumentType =
  (typeof ApprovalDocumentType)[keyof typeof ApprovalDocumentType];
export const APPROVAL_DOCUMENT_TYPE_VALUES =
  Object.values(ApprovalDocumentType);

export const SupplierPoConfirmationAction = {
  Acknowledge: "acknowledge",
  Reject: "reject",
  RequestDateChange: "request_date_change",
} as const;
export type SupplierPoConfirmationAction =
  (typeof SupplierPoConfirmationAction)[keyof typeof SupplierPoConfirmationAction];
export const SUPPLIER_PO_CONFIRMATION_ACTION_VALUES = Object.values(
  SupplierPoConfirmationAction,
);

// --- UI-only tab enums (Segmented/TabStrip/Tabs keys; never sent to the API
// except SourcingEventTab, which travels as the `?tab=` query param) ---

export const PurchaseRequisitionTab = {
  All: "all",
  Drafts: "drafts",
  Approval: "approval",
} as const;
export type PurchaseRequisitionTab =
  (typeof PurchaseRequisitionTab)[keyof typeof PurchaseRequisitionTab];
export const PURCHASE_REQUISITION_TAB_VALUES = Object.values(
  PurchaseRequisitionTab,
);

export const PurchaseOrderTab = {
  All: "all",
  Issued: "issued",
  Draft: "draft",
} as const;
export type PurchaseOrderTab =
  (typeof PurchaseOrderTab)[keyof typeof PurchaseOrderTab];
export const PURCHASE_ORDER_TAB_VALUES = Object.values(PurchaseOrderTab);

export const DashboardTab = {
  Overview: "overview",
  MyWork: "my-work",
  Exceptions: "exceptions",
} as const;
export type DashboardTab = (typeof DashboardTab)[keyof typeof DashboardTab];
export const DASHBOARD_TAB_VALUES = Object.values(DashboardTab);

export const BudgetTab = {
  Summary: "summary",
  Ledger: "ledger",
} as const;
export type BudgetTab = (typeof BudgetTab)[keyof typeof BudgetTab];
export const BUDGET_TAB_VALUES = Object.values(BudgetTab);

export const ApprovalInboxTab = {
  Pending: "pending",
  Delegated: "delegated",
  History: "history",
} as const;
export type ApprovalInboxTab =
  (typeof ApprovalInboxTab)[keyof typeof ApprovalInboxTab];
export const APPROVAL_INBOX_TAB_VALUES = Object.values(ApprovalInboxTab);

export const ItemMasterTab = {
  Items: "items",
  Categories: "categories",
} as const;
export type ItemMasterTab = (typeof ItemMasterTab)[keyof typeof ItemMasterTab];
export const ITEM_MASTER_TAB_VALUES = Object.values(ItemMasterTab);

export const SourcingEventTab = {
  Overview: "overview",
  Suppliers: "suppliers",
  SupplierQuotes: "supplier-quotes",
  NegotiationHistory: "negotiation-history",
  Quotes: "quotes",
  Evaluation: "evaluation",
  Award: "award",
  BuyerRequirements: "buyer-requirements",
} as const;
export type SourcingEventTab =
  (typeof SourcingEventTab)[keyof typeof SourcingEventTab];
export const SOURCING_EVENT_TAB_VALUES = Object.values(SourcingEventTab);
