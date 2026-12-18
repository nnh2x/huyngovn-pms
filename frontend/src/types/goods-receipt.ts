export type GoodsReceiptListItem = {
  id: string;
  documentNumber: string;
  status: string;
  purchaseOrderId: string;
  deliveryShipmentId: string | null;
  postedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type GoodsReceiptLine = {
  id: string;
  purchaseOrderLineId: string;
  quantityAccepted: string;
  quantityRejected: string;
};

export type GoodsReceiptDetail = GoodsReceiptListItem & {
  deliveryLocationId: string;
  lines: GoodsReceiptLine[];
};
