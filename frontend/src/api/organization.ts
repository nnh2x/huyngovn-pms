import { apiFetch } from './client';
import type { Paginated } from '../types/purchase-requisition';

export type OrgUnit = {
  id: string;
  type: 'branch' | 'department';
  code: string;
  name: string;
  parentId: string | null;
  status: string;
};

export function listOrgUnits(
  token: string,
  params: { page?: number; limit?: number } = {},
): Promise<Paginated<OrgUnit>> {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.limit) search.set('limit', String(params.limit ?? 100));
  const qs = search.toString();
  return apiFetch(`/organization/units${qs ? `?${qs}` : ''}`, { token });
}

export function createOrgUnit(
  token: string,
  body: {
    type: 'branch' | 'department';
    code: string;
    name: string;
    parentId?: string;
  },
): Promise<OrgUnit> {
  return apiFetch('/organization/units', {
    token,
    method: 'POST',
    body: JSON.stringify(body),
  });
}