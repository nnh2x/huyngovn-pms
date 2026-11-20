import { apiFetch } from './client';
import type {
  SupplierQuotationDetail,
  SupplierQuotationListItem,
} from '../types/sourcing';

export function listMySupplierQuotations(
  token: string,
): Promise<SupplierQuotationListItem[]> {
  return apiFetch('/supplier-quotations/mine', { token });
}

export function getSupplierQuotation(
  token: string,
  quotationId: string,
): Promise<SupplierQuotationDetail> {
  return apiFetch(`/supplier-quotations/${quotationId}`, { token });
}

export type QuotationLineInput = {
  sourcingEventLineId: string;
  unitPrice: string;
  lineTotal?: string;
  taxAmount?: string;
};

export function createSupplierQuotation(
  token: string,
  body: {
    sourcingEventSupplierInvitationId: string;
    currency?: string;
    validityDate: string;
    leadTimeDays?: number;
    lines: QuotationLineInput[];
  },
): Promise<SupplierQuotationDetail> {
  return apiFetch('/supplier-quotations', {
    token,
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function updateSupplierQuotationDraft(
  token: string,
  quotationId: string,
  body: {
    currency?: string;
    validityDate?: string;
    leadTimeDays?: number;
    lines?: QuotationLineInput[];
  },
): Promise<SupplierQuotationDetail> {
  return apiFetch(`/supplier-quotations/${quotationId}`, {
    token,
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function submitSupplierQuotation(
  token: string,
  quotationId: string,
): Promise<unknown> {
  return apiFetch(`/supplier-quotations/${quotationId}/submit`, {
    method: 'POST',
    token,
    body: JSON.stringify({
      idempotencyKey: `fe-submit-${quotationId}-${Date.now()}`,
    }),
  });
}