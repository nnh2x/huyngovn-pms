import { apiFetch } from './client';

export type DeliveryLocationListItem = {
  id: string;
  name: string;
  status: string;
};

export function listActiveDeliveryLocations(
  token: string,
): Promise<DeliveryLocationListItem[]> {
  return apiFetch('/delivery-locations/active', { token });
}