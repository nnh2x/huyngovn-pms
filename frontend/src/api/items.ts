import { apiFetch } from './client';
import type { ItemMaster } from '../types/item';

export function listItems(token: string): Promise<ItemMaster[]> {
  return apiFetch('/items', { token });
}

export function createItem(
  token: string,
  body: {
    itemCode: string;
    name: string;
    itemType?: 'goods' | 'service';
    categoryId?: string;
    defaultUomCode?: string;
    nonCatalogRequest?: boolean;
  },
): Promise<ItemMaster> {
  return apiFetch('/items', {
    token,
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function updateItem(
  token: string,
  id: string,
  body: {
    name?: string;
    itemType?: 'goods' | 'service';
    categoryId?: string | null;
    defaultUomCode?: string | null;
    status?: 'active' | 'inactive';
  },
): Promise<ItemMaster> {
  return apiFetch(`/items/${id}`, {
    token,
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}