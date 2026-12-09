import type { BuyerSupplierLink } from '../api/buyer-suppliers';

export type LocaleCode = 'vi' | 'en';

function intlLocale(locale: LocaleCode): string {
  return locale === 'en' ? 'en-US' : 'vi-VN';
}

export function formatMoney(
  value: string | number | null | undefined,
  currency = 'VND',
  locale: LocaleCode = 'vi',
): string {
  if (value == null || value === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  const code = currency || 'VND';
  const fractionDigits = code.toUpperCase() === 'VND' ? 0 : 2;
  try {
    return new Intl.NumberFormat(intlLocale(locale), {
      style: 'currency',
      currency: code,
      maximumFractionDigits: fractionDigits,
    }).format(num);
  } catch {
    return `${num.toLocaleString(intlLocale(locale))} ${code}`;
  }
}

export function formatDate(
  iso: string | null | undefined,
  locale: LocaleCode = 'vi',
  withTime = false,
): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat(intlLocale(locale), {
      dateStyle: 'medium',
      ...(withTime ? { timeStyle: 'short' as const } : {}),
    }).format(date);
  } catch {
    return iso;
  }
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
      (supplier.taxId ? `MST ${supplier.taxId}` : '');
    if (label) return label;
  }
  if (fallbackId) return `#${fallbackId.slice(0, 8)}`;
  return '—';
}
