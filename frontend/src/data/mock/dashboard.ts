export type KpiStat = {
  id: string;
  label: string;
  value: string;
  hint: string;
  tone: "neutral" | "success" | "warning";
};

export const buyerKpis: KpiStat[] = [
  {
    id: "pr-open",
    label: "PR đang xử lý",
    value: "18",
    hint: "+3 so với tuần trước",
    tone: "neutral",
  },
  {
    id: "pending-approval",
    label: "Chờ phê duyệt",
    value: "6",
    hint: "2 quá SLA",
    tone: "warning",
  },
  {
    id: "sourcing",
    label: "RFQ/RFP mở",
    value: "4",
    hint: "1 sắp đóng deadline",
    tone: "neutral",
  },
  {
    id: "budget",
    label: "Ngân sách còn lại",
    value: "2.4 tỷ",
    hint: "Q4 · VND",
    tone: "success",
  },
];

export const supplierKpis: KpiStat[] = [
  {
    id: "invites",
    label: "Lời mời mới",
    value: "3",
    hint: "Cần phản hồi",
    tone: "warning",
  },
  {
    id: "quotes-draft",
    label: "Báo giá nháp",
    value: "2",
    hint: "Chưa nộp",
    tone: "neutral",
  },
  {
    id: "quotes-submitted",
    label: "Đã nộp",
    value: "11",
    hint: "Tháng này",
    tone: "success",
  },
  {
    id: "po-active",
    label: "PO đang thực hiện",
    value: "5",
    hint: "2 chờ xác nhận",
    tone: "neutral",
  },
];

export const pipelineStages = [
  { id: "pr", label: "PR", count: 24, pct: 100 },
  { id: "approval", label: "Phê duyệt", count: 16, pct: 67 },
  { id: "sourcing", label: "Sourcing", count: 9, pct: 38 },
  { id: "award", label: "Award", count: 4, pct: 17 },
  { id: "po", label: "PO", count: 3, pct: 12 },
];

export const recentActivity = [
  {
    id: "1",
    time: "10:42",
    text: "PR-000184 submitted — Laptop refresh",
    actor: "Nguyễn A.",
  },
  {
    id: "2",
    time: "09:15",
    text: "RFQ-000031 supplier invited (3)",
    actor: "Procurement",
  },
  {
    id: "3",
    time: "Hôm qua",
    text: "Quotation QT-000088 revised v2",
    actor: "Vendor Delta",
  },
];
