export type SupplierInvoiceListItem = {
  id: string;
  supplierInvoiceNumber: string;
  status: string;
  purchaseOrderId: string;
  invoiceDate: string;
  currency: string;
  totalAmount: string;
  submittedAt: string | null;
  createdAt: string;
};

export type SupplierInvoiceLine = {
  id: string;
  lineNumber: number;
  lineTotal: string;
};

export type SupplierInvoiceDetail = SupplierInvoiceListItem & {
  subtotalAmount: string;
  taxTotalAmount: string;
  lines: SupplierInvoiceLine[];
};

export type InvoiceMatchRunLine = {
  id: string;
  purchaseOrderLineId: string;
  quantityMatch: boolean;
  priceMatch: boolean;
  exceptionReason: string | null;
};

export type InvoiceMatchRun = {
  id: string;
  status: string;
  createdAt: string;
  lines: InvoiceMatchRunLine[];
};
