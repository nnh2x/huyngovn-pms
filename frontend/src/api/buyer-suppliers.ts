import { apiFetch } from './client';

export type BuyerSupplierLink = {
  id: string;
  supplierTenantId: string;
  status: string;
  categories: string[];
  createdAt: string;
  updatedAt: string;
};

export function listBuyerSuppliers(token: string): Promise<BuyerSupplierLink[]> {
  return apiFetch('/buyer-suppliers/me/buyer', { token });
}