import { apiFetch } from './client';
import type { ItemCategory } from '../types/item';

export function listItemCategories(token: string): Promise<ItemCategory[]> {
  return apiFetch('/item-categories', { token });
}

export function createItemCategory(
  token: string,
  body: { code: string; name: string; parentId?: string },
): Promise<ItemCategory> {
  return apiFetch('/item-categories', {
    token,
    method: 'POST',
    body: JSON.stringify(body),
  });
}