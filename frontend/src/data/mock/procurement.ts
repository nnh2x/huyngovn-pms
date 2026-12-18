export type PrRow = {
  id: string;
  number: string;
  title: string;
  requester: string;
  amount: string;
  status: "draft" | "pending_approval" | "approved" | "closed";
  updated: string;
};

export const mockPurchaseRequisitions: PrRow[] = [
  {
    id: "1",
    number: "PR-000184",
    title: "Laptop refresh — Finance",
    requester: "Trần B.",
    amount: "1,250,000,000",
    status: "pending_approval",
    updated: "2026-11-20",
  },
  {
    id: "2",
    number: "PR-000181",
    title: "Office supplies Q4",
    requester: "Lê C.",
    amount: "45,000,000",
    status: "approved",
    updated: "2026-11-18",
  },
  {
    id: "3",
    number: "PR-000175",
    title: "Cloud subscription",
    requester: "IT Ops",
    amount: "320,000,000",
    status: "draft",
    updated: "2026-11-15",
  },
];

export type SourcingRow = {
  id: string;
  code: string;
  title: string;
  type: "rfq" | "rfp";
  deadline: string;
  suppliers: number;
  status: "draft" | "open" | "closed";
};

export const mockSourcingEvents: SourcingRow[] = [
  {
    id: "a1",
    code: "RFQ-000031",
    title: "Laptop refresh",
    type: "rfq",
    deadline: "2026-11-25",
    suppliers: 3,
    status: "open",
  },
  {
    id: "a2",
    code: "RFP-000004",
    title: "Facility maintenance",
    type: "rfp",
    deadline: "2026-12-02",
    suppliers: 5,
    status: "draft",
  },
];

export type SupplierInviteRow = {
  id: string;
  event: string;
  buyer: string;
  deadline: string;
  status: "invited" | "accepted" | "declined";
};

export const mockInvitations: SupplierInviteRow[] = [
  {
    id: "inv-1",
    event: "RFQ-000031 · Laptop refresh",
    buyer: "Acme Corp",
    deadline: "2026-11-25",
    status: "invited",
  },
  {
    id: "inv-2",
    event: "RFQ-000028 · Toner supply",
    buyer: "Acme Corp",
    deadline: "2026-11-22",
    status: "accepted",
  },
];

export type QuotationRow = {
  id: string;
  doc: string;
  event: string;
  total: string;
  status: "draft" | "submitted" | "withdrawn";
  version: number;
};

export const mockQuotations: QuotationRow[] = [
  {
    id: "q1",
    doc: "QT-000088",
    event: "RFQ-000028",
    total: "720,000,000",
    status: "submitted",
    version: 2,
  },
  {
    id: "q2",
    doc: "QT-000091",
    event: "RFQ-000031",
    total: "—",
    status: "draft",
    version: 0,
  },
];

export type MockPurchaseOrderRow = {
  id: string;
  documentNumber: string;
  status: string;
  totalAmount: string;
  supplierConfirmationStatus: string;
};

export const mockPurchaseOrders: MockPurchaseOrderRow[] = [
  {
    id: "po-mock-1",
    documentNumber: "PO-000047",
    status: "issued",
    totalAmount: "800.00",
    supplierConfirmationStatus: "acknowledged",
  },
  {
    id: "po-mock-2",
    documentNumber: "PO-000042",
    status: "pending_approval",
    totalAmount: "1200000.00",
    supplierConfirmationStatus: "pending",
  },
];
