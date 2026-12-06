import { useMemo } from 'react';
import { baseApi, settle } from './baseApi';
import { useAppDispatch } from '../store/hooks';

export type CostCenter = {
  id: string;
  code: string;
  name: string;
  parentId: string | null;
  status: string;
};

type CreateCostCenterBody = { code: string; name: string; parentId?: string };

const costCentersApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listCostCenters: build.query<CostCenter[], void>({
      query: () => ({ url: '/cost-centers' }),
      providesTags: [{ type: 'CostCenter', id: 'LIST' }],
    }),
    createCostCenter: build.mutation<CostCenter, CreateCostCenterBody>({
      query: (body) => ({ url: '/cost-centers', method: 'POST', body }),
      invalidatesTags: [{ type: 'CostCenter', id: 'LIST' }],
    }),
  }),
});

export function useCostCentersApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listCostCenters: () =>
        settle(dispatch(costCentersApi.endpoints.listCostCenters.initiate())),
      createCostCenter: (body: CreateCostCenterBody) =>
        settle(dispatch(costCentersApi.endpoints.createCostCenter.initiate(body))),
    }),
    [dispatch],
  );
}
