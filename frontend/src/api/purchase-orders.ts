import { apiFetch } from './client';
import type { Paginated } from '../types/purchase-requisition';
import type {
  DeliveryShipment,
  GoodsReceipt,
  PoChangeHistory,
  PoConfirmationEvent,
  PurchaseOrderDetail,
  PurchaseOrderListItem,
  SupplierPoConfirmationAction,
} from '../types/purchase-order';

export function listPurchaseOrders(
  token: string,
  params: { page?: number; limit?: number } = {},
): Promise<Paginated<PurchaseOrderListItem>> {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  const qs = search.toString();
  return apiFetch(`/purchase-orders${qs ? `?${qs}` : ''}`, { token });
}

export function listMyPurchaseOrders(
  token: string,
): Promise<PurchaseOrderListItem[]> {
  return apiFetch('/purchase-orders/mine', { token });
}

export function getPurchaseOrder(
  token: string,
  id: string,
): Promise<PurchaseOrderDetail> {
  return apiFetch(`/purchase-orders/${id}`, { token });
}

export function getPoChangeHistory(
  token: string,
  id: string,
): Promise<PoChangeHistory> {
  return apiFetch(`/purchase-orders/${id}/change-history`, { token });
}

export function listPoDeliveryShipments(
  token: string,
  purchaseOrderId: string,
): Promise<DeliveryShipment[]> {
  return apiFetch(`/purchase-orders/${purchaseOrderId}/delivery-shipments`, {
    token,
  });
}

export function listPoGoodsReceipts(
  token: string,
  purchaseOrderId: string,
): Promise<GoodsReceipt[]> {
  return apiFetch(`/purchase-orders/${purchaseOrderId}/goods-receipts`, {
    token,
  });
}

export function listPoConfirmationEvents(
  token: string,
  purchaseOrderId: string,
): Promise<PoConfirmationEvent[]> {
  return apiFetch(
    `/purchase-orders/${purchaseOrderId}/confirmation-events`,
    { token },
  );
}

export function submitSupplierPoConfirmation(
  token: string,
  purchaseOrderId: string,
  body: {
    action: SupplierPoConfirmationAction;
    idempotencyKey: string;
    message?: string;
    proposedDeliveryDate?: string;
  },
): Promise<PoConfirmationEvent> {
  return apiFetch(`/purchase-orders/${purchaseOrderId}/supplier-confirmation`, {
    token,
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function submitBuyerPoConfirmationRespond(
  token: string,
  purchaseOrderId: string,
  body: { idempotencyKey: string; message: string },
): Promise<PoConfirmationEvent> {
  return apiFetch(
    `/purchase-orders/${purchaseOrderId}/confirmation/respond`,
    {
      token,
      method: 'POST',
      body: JSON.stringify(body),
    },
  );
}

export function cancelPurchaseOrder(
  token: string,
  purchaseOrderId: string,
  body: { idempotencyKey: string; reason: string },
): Promise<PurchaseOrderDetail> {
  return apiFetch(`/purchase-orders/${purchaseOrderId}/cancel`, {
    token,
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function createPoGoodsReceipt(
  token: string,
  purchaseOrderId: string,
  body: {
    idempotencyKey: string;
    deliveryLocationId: string;
    deliveryShipmentId?: string;
    lines: {
      purchaseOrderLineId: string;
      quantityAccepted: string;
      quantityRejected?: string;
    }[];
  },
): Promise<{ id: string; documentNumber: string; status: string }> {
  return apiFetch(`/purchase-orders/${purchaseOrderId}/goods-receipts`, {
    token,
    method: 'POST',
    body: JSON.stringify(body),
  });
}