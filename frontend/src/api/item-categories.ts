import { useMemo } from 'react';
import type { ItemCategory } from '../types/item';
import { baseApi, settle } from './baseApi';
import { useAppDispatch } from '../store/hooks';

type CreateItemCategoryBody = { code: string; name: string; parentId?: string };

const itemCategoriesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listItemCategories: build.query<ItemCategory[], void>({
      query: () => ({ url: '/item-categories' }),
      providesTags: [{ type: 'ItemCategory', id: 'LIST' }],
    }),
    createItemCategory: build.mutation<ItemCategory, CreateItemCategoryBody>({
      query: (body) => ({ url: '/item-categories', method: 'POST', body }),
      invalidatesTags: [{ type: 'ItemCategory', id: 'LIST' }],
    }),
  }),
});

export function useItemCategoriesApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listItemCategories: () =>
        settle(dispatch(itemCategoriesApi.endpoints.listItemCategories.initiate())),
      createItemCategory: (body: CreateItemCategoryBody) =>
        settle(
          dispatch(itemCategoriesApi.endpoints.createItemCategory.initiate(body)),
        ),
    }),
    [dispatch],
  );
}
