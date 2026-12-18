import { useMemo } from "react";
import type { ItemCategory } from "../types/item";
import type { Paginated } from "../types/purchase-requisition";
import { baseApi, settle } from "./baseApi";
import { useAppDispatch } from "../store/hooks";

type CreateItemCategoryBody = { code: string; name: string; parentId?: string };

const itemCategoriesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listItemCategories: build.query<ItemCategory[], void>({
      query: () => ({ url: "/item-categories" }),
      providesTags: [{ type: "ItemCategory", id: "LIST" }],
    }),
    listItemCategoriesPaged: build.query<
      Paginated<ItemCategory>,
      { page: number; limit: number; search?: string }
    >({
      query: (params) => ({ url: "/item-categories", params }),
      providesTags: [{ type: "ItemCategory", id: "LIST" }],
    }),
    createItemCategory: build.mutation<ItemCategory, CreateItemCategoryBody>({
      query: (body) => ({ url: "/item-categories", method: "POST", body }),
      invalidatesTags: [{ type: "ItemCategory", id: "LIST" }],
    }),
    updateItemCategory: build.mutation<
      ItemCategory,
      {
        id: string;
        body: { name?: string; status?: string; parentId?: string | null };
      }
    >({
      query: ({ id, body }) => ({
        url: `/item-categories/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: [{ type: "ItemCategory", id: "LIST" }],
    }),
    deleteItemCategory: build.mutation<unknown, string>({
      query: (id) => ({ url: `/item-categories/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "ItemCategory", id: "LIST" }],
    }),
  }),
});

export function useItemCategoriesApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listItemCategories: () =>
        settle(
          dispatch(itemCategoriesApi.endpoints.listItemCategories.initiate()),
        ),
      listItemCategoriesPaged: (params: {
        page: number;
        limit: number;
        search?: string;
      }) =>
        settle(
          dispatch(
            itemCategoriesApi.endpoints.listItemCategoriesPaged.initiate(
              params,
            ),
          ),
        ),
      createItemCategory: (body: CreateItemCategoryBody) =>
        settle(
          dispatch(
            itemCategoriesApi.endpoints.createItemCategory.initiate(body),
          ),
        ),
      updateItemCategory: (
        id: string,
        body: { name?: string; status?: string; parentId?: string | null },
      ) =>
        settle(
          dispatch(
            itemCategoriesApi.endpoints.updateItemCategory.initiate({
              id,
              body,
            }),
          ),
        ),
      deleteItemCategory: (id: string) =>
        settle(
          dispatch(itemCategoriesApi.endpoints.deleteItemCategory.initiate(id)),
        ),
    }),
    [dispatch],
  );
}
