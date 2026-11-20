import { apiFetch } from './client';

export type DeliveryLocationListItem = {
  id: string;
  code?: string;
  name: string;
  city?: string;
  status: string;
};

export function listDeliveryLocations(
  token: string,
): Promise<DeliveryLocationListItem[]> {
  return apiFetch('/delivery-locations', { token });
}

export function listActiveDeliveryLocations(
  token: string,
): Promise<DeliveryLocationListItem[]> {
  return apiFetch('/delivery-locations/active', { token });
}

export function createDeliveryLocation(
  token: string,
  body: {
    code: string;
    name: string;
    addressLine1: string;
    city: string;
    country?: string;
  },
): Promise<DeliveryLocationListItem> {
  return apiFetch('/delivery-locations', {
    token,
    method: 'POST',
    body: JSON.stringify(body),
  });
}