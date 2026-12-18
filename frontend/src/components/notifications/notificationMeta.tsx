import type { ReactNode } from "react";
import {
  AccountBookOutlined,
  AuditOutlined,
  BellOutlined,
  FileSearchOutlined,
  FormOutlined,
  SettingOutlined,
  ShoppingOutlined,
} from "@ant-design/icons";
import type { InAppNotification } from "../../api/notifications";
import type { MessageKey } from "../../i18n/messages";
import { PortalRole } from "../../types/enums";

export type NotificationDomain =
  | "approval"
  | "sourcing"
  | "purchase_order"
  | "finance"
  | "information"
  | "system";

export const NOTIFICATION_DOMAINS: NotificationDomain[] = [
  "approval",
  "sourcing",
  "purchase_order",
  "finance",
  "information",
  "system",
];

const DOMAIN_ICONS: Record<NotificationDomain, ReactNode> = {
  approval: <AuditOutlined aria-hidden="true" />,
  sourcing: <FileSearchOutlined aria-hidden="true" />,
  purchase_order: <ShoppingOutlined aria-hidden="true" />,
  finance: <AccountBookOutlined aria-hidden="true" />,
  information: <FormOutlined aria-hidden="true" />,
  system: <SettingOutlined aria-hidden="true" />,
};

const DOMAIN_LABEL_KEYS: Record<NotificationDomain, MessageKey> = {
  approval: "notify.domain.approval",
  sourcing: "notify.domain.sourcing",
  purchase_order: "notify.domain.purchase_order",
  finance: "notify.domain.finance",
  information: "notify.domain.information",
  system: "notify.domain.system",
};

/** Maps the backend `eventType` (dot-namespaced) to a business domain. */
export function domainOf(eventType: string): NotificationDomain {
  if (eventType.startsWith("approval.")) return "approval";
  if (
    eventType.startsWith("sourcing_event.") ||
    eventType.startsWith("supplier_quotation.")
  ) {
    return "sourcing";
  }
  if (
    eventType.startsWith("purchase_order.") ||
    eventType.startsWith("goods_receipt.") ||
    eventType.startsWith("goods_return.")
  ) {
    return "purchase_order";
  }
  if (
    eventType.startsWith("payment_request.") ||
    eventType.startsWith("supplier_invoice.")
  ) {
    return "finance";
  }
  if (eventType.startsWith("information_survey.")) return "information";
  return "system";
}

export function domainIcon(domain: NotificationDomain): ReactNode {
  return DOMAIN_ICONS[domain] ?? <BellOutlined aria-hidden="true" />;
}

export function domainLabelKey(domain: NotificationDomain): MessageKey {
  return DOMAIN_LABEL_KEYS[domain];
}

function payloadString(
  payload: Record<string, unknown> | null | undefined,
  key: string,
): string | null {
  const value = payload?.[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** Human document reference shown under the title (PO number, quotation
 * number, survey code…) when the backend payload carries one. */
export function documentRefOf(notification: InAppNotification): string | null {
  const payload = notification.payload;
  return (
    payloadString(payload, "documentNumber") ??
    payloadString(payload, "supplierInvoiceNumber") ??
    payloadString(payload, "requestCode")
  );
}

/**
 * Resolves the in-app destination for a notification from its event type
 * and payload. Tenant isolation is already enforced server-side (inbox
 * rows are tenant-scoped); the target routes run their own access checks.
 * Returns null when there is nothing meaningful to open.
 */
export function targetPathOf(
  notification: InAppNotification,
  portal: PortalRole,
): string | null {
  const payload = notification.payload ?? {};
  const eventType = notification.eventType;
  const isSupplier = portal === PortalRole.Supplier;
  const str = (key: string) => payloadString(payload, key);

  const jobId = str("jobId");
  if (jobId && !isSupplier) {
    return `/buyer/master/import-history?jobId=${encodeURIComponent(jobId)}`;
  }

  if (eventType.startsWith("supplier_quotation.")) {
    if (isSupplier) {
      const quotationId = str("quotationId");
      return quotationId
        ? `/supplier/quotations/${quotationId}`
        : "/supplier/quotations";
    }
    const eventId = str("sourcingEventId");
    return eventId ? `/buyer/rfq/${eventId}` : "/buyer/supplier-quotations";
  }

  if (eventType.startsWith("sourcing_event.")) {
    if (isSupplier) return "/supplier/invitations";
    const eventId = str("sourcingEventId");
    return eventId ? `/buyer/rfq/${eventId}` : "/buyer/rfq";
  }

  if (eventType.startsWith("goods_receipt.") && !isSupplier) {
    const goodsReceiptId = str("goodsReceiptId");
    if (goodsReceiptId) return `/buyer/goods-receipts/${goodsReceiptId}`;
  }

  if (
    eventType.startsWith("purchase_order.") ||
    eventType.startsWith("goods_receipt.") ||
    eventType.startsWith("goods_return.")
  ) {
    const purchaseOrderId = str("purchaseOrderId");
    if (isSupplier) {
      return purchaseOrderId
        ? `/supplier/purchase-orders/${purchaseOrderId}`
        : "/supplier/purchase-orders";
    }
    return purchaseOrderId
      ? `/buyer/purchase-orders/${purchaseOrderId}`
      : "/buyer/purchase-orders";
  }

  if (eventType.startsWith("approval.")) {
    return isSupplier ? null : "/buyer/approvals";
  }

  if (
    eventType.startsWith("payment_request.") ||
    eventType.startsWith("supplier_invoice.")
  ) {
    if (isSupplier) return null;
    const invoiceId = str("supplierInvoiceId");
    return invoiceId
      ? `/buyer/invoice-matching/${invoiceId}`
      : "/buyer/invoice-matching";
  }

  if (eventType.startsWith("information_survey.")) {
    if (isSupplier) return "/supplier/information-survey";
    const requestId = str("requestId");
    return requestId
      ? `/buyer/information-survey/requests/${requestId}`
      : "/buyer/information-survey/requests";
  }

  return null;
}
