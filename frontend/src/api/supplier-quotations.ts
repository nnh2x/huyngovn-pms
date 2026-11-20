import { apiFetch } from './client';
import type { SupplierQuotationListItem } from '../types/sourcing';

export function listMySupplierQuotations(
  token: string,
): Promise<SupplierQuotationListItem[]> {
  return apiFetch('/supplier-quotations/mine', { token });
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