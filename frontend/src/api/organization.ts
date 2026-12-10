import { useMemo } from 'react';
import type { Paginated } from '../types/purchase-requisition';
import { baseApi, settle, withQuery } from './baseApi';
import { useAppDispatch } from '../store/hooks';
import type { OrgUnitType } from '../types/enums';

export type OrgUnit = {
  id: string;
  type: OrgUnitType;
  code: string;
  name: string;
  parentId: string | null;
  status: string;
};

type OrgListParams = { page?: number; limit?: number };
type CreateOrgUnitBody = {
  type: OrgUnitType;
  code: string;
  name: string;
  parentId?: string;
};

const organizationApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listOrgUnits: build.query<Paginated<OrgUnit>, OrgListParams>({
      query: (params) => ({
        url: withQuery('/organization/units', {
          page: params.page,
          limit: params.limit,
        }),
      }),
      providesTags: [{ type: 'OrgUnit', id: 'LIST' }],
    }),
    createOrgUnit: build.mutation<OrgUnit, CreateOrgUnitBody>({
      query: (body) => ({ url: '/organization/units', method: 'POST', body }),
      invalidatesTags: [{ type: 'OrgUnit', id: 'LIST' }],
    }),
  }),
});

export function useOrganizationApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listOrgUnits: (params: OrgListParams = {}) =>
        settle(dispatch(organizationApi.endpoints.listOrgUnits.initiate(params))),
      createOrgUnit: (body: CreateOrgUnitBody) =>
        settle(dispatch(organizationApi.endpoints.createOrgUnit.initiate(body))),
    }),
    [dispatch],
  );
}
