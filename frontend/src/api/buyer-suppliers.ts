import { apiFetch } from './client';

export type BuyerSupplierLink = {
  id: string;
  supplierTenantId: string;
  supplierProfileId?: string;
  legalName?: string;
  taxId?: string;
  status: string;
  categories: string[];
  createdAt: string;
  updatedAt: string;
};

export function listBuyerSuppliers(token: string): Promise<BuyerSupplierLink[]> {
  return apiFetch('/buyer-suppliers/me/buyer', { token });
}

export function inviteBuyerSupplier(
  token: string,
  body: {
    supplierTenantId?: string;
    supplierTaxId?: string;
    categories?: string[];
  },
): Promise<BuyerSupplierLink> {
  return apiFetch('/buyer-suppliers/invite', {
    token,
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function updateBuyerSupplierCategories(
  token: string,
  linkId: string,
  categories: string[],
): Promise<BuyerSupplierLink> {
  return apiFetch(`/buyer-suppliers/${linkId}/categories`, {
    token,
    method: 'PATCH',
    body: JSON.stringify({ categories }),
  });
}

export function updateBuyerSupplierStatus(
  token: string,
  linkId: string,
  action: 'suspend' | 'activate' | 'blacklist',
): Promise<BuyerSupplierLink> {
  return apiFetch(`/buyer-suppliers/${linkId}/status`, {
    token,
    method: 'PATCH',
    body: JSON.stringify({ action }),
  });
}