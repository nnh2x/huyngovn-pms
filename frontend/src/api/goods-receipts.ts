import { useMemo } from "react";
import type { Paginated } from "../types/purchase-requisition";
import type {
  GoodsReceiptDetail,
  GoodsReceiptListItem,
} from "../types/goods-receipt";
import { baseApi, settle, withQuery } from "./baseApi";
import { useAppDispatch } from "../store/hooks";

type PageParams = { page?: number; limit?: number; search?: string };

const goodsReceiptsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listGoodsReceipts: build.query<Paginated<GoodsReceiptListItem>, PageParams>(
      {
        query: (params) => ({ url: withQuery("/goods-receipts", params) }),
        providesTags: [{ type: "GoodsReceipt", id: "LIST" }],
      },
    ),
    getGoodsReceipt: build.query<GoodsReceiptDetail, string>({
      query: (id) => ({ url: `/goods-receipts/${id}` }),
      providesTags: (_result, _error, id) => [{ type: "GoodsReceipt", id }],
    }),
    postGoodsReceipt: build.mutation<
      GoodsReceiptDetail,
      { id: string; idempotencyKey: string }
    >({
      query: ({ id, idempotencyKey }) => ({
        url: `/goods-receipts/${id}/post`,
        method: "POST",
        body: { idempotencyKey },
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "GoodsReceipt", id: "LIST" },
        { type: "GoodsReceipt", id },
        { type: "ProcurementDashboard", id: "CURRENT" },
      ],
    }),
  }),
});

export function useGoodsReceiptsApi() {
  const dispatch = useAppDispatch();
  return useMemo(
    () => ({
      listGoodsReceipts: (params: PageParams = {}) =>
        settle(
          dispatch(
            goodsReceiptsApi.endpoints.listGoodsReceipts.initiate(params),
          ),
        ),
      getGoodsReceipt: (id: string) =>
        settle(
          dispatch(goodsReceiptsApi.endpoints.getGoodsReceipt.initiate(id)),
        ),
      postGoodsReceipt: (id: string, idempotencyKey: string) =>
        settle(
          dispatch(
            goodsReceiptsApi.endpoints.postGoodsReceipt.initiate({
              id,
              idempotencyKey,
            }),
          ),
        ),
    }),
    [dispatch],
  );
}
