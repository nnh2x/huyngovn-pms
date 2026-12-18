import type { BuyerSupplierLink } from "../api/buyer-suppliers";
import type { MessageKey } from "../i18n/messages";

export type LocaleCode = "vi" | "en";

function intlLocale(locale: LocaleCode): string {
  return locale === "en" ? "en-US" : "vi-VN";
}

export function formatMoney(
  value: string | number | null | undefined,
  currency = "VND",
  locale: LocaleCode = "vi",
): string {
  if (value == null || value === "") return "—";
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  const code = currency || "VND";
  const fractionDigits = code.toUpperCase() === "VND" ? 0 : 2;
  try {
    return new Intl.NumberFormat(intlLocale(locale), {
      style: "currency",
      currency: code,
      maximumFractionDigits: fractionDigits,
    }).format(num);
  } catch {
    return `${num.toLocaleString(intlLocale(locale))} ${code}`;
  }
}

export function formatDate(
  iso: string | null | undefined,
  locale: LocaleCode = "vi",
  withTime = false,
): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat(intlLocale(locale), {
      dateStyle: "medium",
      ...(withTime ? { timeStyle: "short" as const } : {}),
    }).format(date);
  } catch {
    return iso;
  }
}

/**
 * Quantity formatting: locale-grouped, trailing zeros trimmed so a
 * stored `10.0000` reads as `10` while real precision (up to the
 * 4-decimal storage scale) is preserved for display.
 */
export function formatQuantity(
  value: string | number | null | undefined,
  locale: LocaleCode = "vi",
): string {
  if (value == null || value === "") return "—";
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  try {
    return new Intl.NumberFormat(intlLocale(locale), {
      maximumFractionDigits: 4,
      minimumFractionDigits: 0,
    }).format(num);
  } catch {
    return String(num);
  }
}

/** Whole-number display. `10.0000` and `168000.0` read as integers. */
export function formatInteger(
  value: string | number | null | undefined,
  locale: LocaleCode = "vi",
): string {
  if (value == null || value === "") return "—";
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  try {
    return new Intl.NumberFormat(intlLocale(locale), {
      maximumFractionDigits: 0,
    }).format(num);
  } catch {
    return String(Math.round(num));
  }
}

/** Compact relative timestamp for notification lists ("just now", "5m ago",
 * "3h ago"); older stamps fall back to the medium date format. */
export function formatRelativeTime(
  iso: string,
  locale: LocaleCode,
  t: (key: MessageKey) => string,
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const diffMs = Date.now() - date.getTime();
  if (diffMs < 60_000) return t("notify.timeJustNow");
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 60) return `${minutes} ${t("notify.timeMinutes")}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${t("notify.timeHours")}`;
  return formatDate(iso, locale);
}

/** Antd InputNumber formatter for money entry: groups thousands per
 * locale (VI `1.234.567,5`, EN `1,234,567.5`) while typing. */
export function moneyInputFormatter(
  value: string | number | undefined,
  locale: LocaleCode,
): string {
  if (value == null || value === "") return "";
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return new Intl.NumberFormat(intlLocale(locale), {
    maximumFractionDigits: 2,
  }).format(n);
}

/** Inverse of {@link moneyInputFormatter} for Antd InputNumber's parser. */
export function moneyInputParser(
  value: string | undefined,
  locale: LocaleCode,
): number {
  const cleaned =
    locale === "vi"
      ? String(value ?? "")
          .replace(/\./g, "")
          .replace(",", ".")
      : String(value ?? "").replace(/,/g, "");
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatSupplierName(
  supplier: Partial<BuyerSupplierLink> | null | undefined,
  fallbackId?: string,
): string {
  if (supplier) {
    const label =
      supplier.legalName?.trim() ||
      supplier.supplierTenantName?.trim() ||
      supplier.supplierTenantSlug?.trim() ||
      (supplier.taxId ? `MST ${supplier.taxId}` : "");
    if (label) return label;
  }
  if (fallbackId) return `#${fallbackId.slice(0, 8)}`;
  return "—";
}
