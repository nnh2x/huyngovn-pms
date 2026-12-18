import { useMemo } from "react";
import type { ItemMaster } from "../types/item";
import type { Paginated } from "../types/purchase-requisition";
import { baseApi, settle } from "./baseApi";
import { useAppDispatch } from "../store/hooks";

type CreateItemBody = {
  itemCode: string;
  name: string;
  itemType?: "goods" | "service";
  categoryId?: string;
  categoryIds?: string[];
  defaultUomCode?: string;
  nonCatalogRequest?: boolean;
};

type UpdateItemBody = {
  name?: string;
  itemType?: "goods" | "service";
  categoryId?: string | null;
  categoryIds?: string[];
  defaultUomCode?: string | null;
  status?: "active" | "inactive";
};

const itemsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listItems: build.query<ItemMaster[], void>({
      query: () => ({ url: "/items" }),
      providesTags: [{ type: "Item", id: "LIST" }],
    }),
    listItemsPaged: build.query<
      Paginated<ItemMaster>,
      { page: number; limit: number; search?: string }
    >({
      query: (params) => ({ url: "/items", params }),
      providesTags: [{ type: "Item", id: "LIST" }],
    }),
    createItem: build.mutation<ItemMaster, CreateItemBody>({
      query: (body) => ({ url: "/items", method: "POST", body }),
      invalidatesTags: [{ type: "Item", id: "LIST" }],
    }),
    updateItem: build.mutation<
      ItemMaster,
      { id: string; body: UpdateItemBody }
    >({
      query: ({ id, body }) => ({ url: `/items/${id}`, method: "PATCH", body }),
      invalidatesTags: [{ type: "Item", id: "LIST" }],
    }),
    deleteItem: build.mutation<unknown, string>({
      query: (id) => ({ url: `/items/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "Item", id: "LIST" }],
    }),
  }),
});

export function useItemsApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listItems: () =>
        settle(dispatch(itemsApi.endpoints.listItems.initiate())),
      listItemsPaged: (params: {
        page: number;
        limit: number;
        search?: string;
      }) =>
        settle(dispatch(itemsApi.endpoints.listItemsPaged.initiate(params))),
      createItem: (body: CreateItemBody) =>
        settle(dispatch(itemsApi.endpoints.createItem.initiate(body))),
      updateItem: (id: string, body: UpdateItemBody) =>
        settle(dispatch(itemsApi.endpoints.updateItem.initiate({ id, body }))),
      deleteItem: (id: string) =>
        settle(dispatch(itemsApi.endpoints.deleteItem.initiate(id))),
    }),
    [dispatch],
  );
}
