import { apiFetch } from './client';

export type CostCenter = {
  id: string;
  code: string;
  name: string;
  parentId: string | null;
  status: string;
};

export function listCostCenters(token: string): Promise<CostCenter[]> {
  return apiFetch('/cost-centers', { token });
}

export function createCostCenter(
  token: string,
  body: { code: string; name: string; parentId?: string },
): Promise<CostCenter> {
  return apiFetch('/cost-centers', {
    token,
    method: 'POST',
    body: JSON.stringify(body),
  });
}