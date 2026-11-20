import { apiFetch } from './client';

export type PaymentRequest = {
  id: string;
  status: string;
  paymentAmount: string;
  paymentReference: string | null;
  createdAt: string;
};

export function listInvoicePaymentRequests(
  token: string,
  invoiceId: string,
): Promise<PaymentRequest[]> {
  return apiFetch(`/supplier-invoices/${invoiceId}/payment-requests`, { token });
}

export function createInvoicePaymentRequest(
  token: string,
  invoiceId: string,
  body: {
    idempotencyKey: string;
    paymentAmount: string;
    paymentReference?: string;
  },
): Promise<PaymentRequest> {
  return apiFetch(`/supplier-invoices/${invoiceId}/payment-requests`, {
    token,
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function postPaymentRequest(
  token: string,
  paymentRequestId: string,
  idempotencyKey: string,
): Promise<PaymentRequest> {
  return apiFetch(`/payment-requests/${paymentRequestId}/post`, {
    token,
    method: 'POST',
    body: JSON.stringify({ idempotencyKey }),
  });
}