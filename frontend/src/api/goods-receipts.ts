import { apiFetch } from './client';
import type { Paginated } from '../types/purchase-requisition';
import type {
  GoodsReceiptDetail,
  GoodsReceiptListItem,
} from '../types/goods-receipt';

export function listGoodsReceipts(
  token: string,
  params: { page?: number; limit?: number } = {},
): Promise<Paginated<GoodsReceiptListItem>> {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit));
  const qs = search.toString();
  return apiFetch(`/goods-receipts${qs ? `?${qs}` : ''}`, { token });
}

export function getGoodsReceipt(
  token: string,
  id: string,
): Promise<GoodsReceiptDetail> {
  return apiFetch(`/goods-receipts/${id}`, { token });
}

export function postGoodsReceipt(
  token: string,
  id: string,
  idempotencyKey: string,
): Promise<GoodsReceiptDetail> {
  return apiFetch(`/goods-receipts/${id}/post`, {
    token,
    method: 'POST',
    body: JSON.stringify({ idempotencyKey }),
  });
}