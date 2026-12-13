export type PaymentSchedule = {
  id?: string;
  sequence: number;
  milestoneName: string;
  paymentPercentage: string;
  paymentTrigger: string;
  customTriggerDescription?: string | null;
  dueDays: number;
  remark?: string | null;
};

export type PaymentMethod = {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  sortOrder: number;
  status: 'active' | 'inactive';
};

export type ShippingMethod = {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  sortOrder: number;
  status: 'active' | 'inactive';
};

export type PaymentTerm = {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  paymentType: 'single' | 'installment';
  paymentMethodId: string;
  earlyPaymentDiscount?: string | null;
  earlyPaymentDays?: number | null;
  additionalTerms?: string | null;
  isDefault: boolean;
  status: 'active' | 'inactive';
  schedules: PaymentSchedule[];
  createdAt: string;
  updatedAt: string;
};

export type DeliveryTerm = {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  leadTimeDays?: number | null;
  leadTimeUnit?: string | null;
  leadTimeBasis?: string | null;
  leadTimeTrigger?: string | null;
  additionalTerms?: string | null;
  isDefault: boolean;
  status: 'active' | 'inactive';
  createdAt: string;
  updatedAt: string;
};

export type TermConfig = {
  isRequired: boolean;
  isNegotiable: boolean;
  allowDeviation: boolean;
};

export type PaymentTermSnapshot = {
  termId: string;
  code: string;
  name: string;
  paymentType: string;
  paymentMethodId: string;
  paymentMethod?: { code: string; name: string } | null;
  earlyPaymentDiscount?: string | null;
  earlyPaymentDays?: number | null;
  additionalTerms?: string | null;
  schedules: PaymentSchedule[];
} & TermConfig;

export type DeliveryTermSnapshot = {
  termId: string;
  code: string;
  name: string;
  leadTimeDays?: number | null;
  leadTimeUnit?: string | null;
  leadTimeBasis?: string | null;
  leadTimeTrigger?: string | null;
  additionalTerms?: string | null;
} & TermConfig;

export type PaymentTermsSnapshot = {
  terms: PaymentTermSnapshot[];
} & TermConfig;

export type DeliveryTermsSnapshot = {
  terms: DeliveryTermSnapshot[];
} & TermConfig;

export type PaymentTermsSnapshotInput =
  | PaymentTermSnapshot
  | PaymentTermsSnapshot;

export type DeliveryTermsSnapshotInput =
  | DeliveryTermSnapshot
  | DeliveryTermsSnapshot;

export function paymentOptionsOf(
  snapshot: PaymentTermsSnapshotInput | null | undefined,
): PaymentTermSnapshot[] {
  if (!snapshot) return [];
  return Array.isArray((snapshot as PaymentTermsSnapshot).terms)
    ? (snapshot as PaymentTermsSnapshot).terms
    : [snapshot as PaymentTermSnapshot];
}

export function deliveryOptionsOf(
  snapshot: DeliveryTermsSnapshotInput | null | undefined,
): DeliveryTermSnapshot[] {
  if (!snapshot) return [];
  return Array.isArray((snapshot as DeliveryTermsSnapshot).terms)
    ? (snapshot as DeliveryTermsSnapshot).terms
    : [snapshot as DeliveryTermSnapshot];
}

export type TermResponseStatus =
  | 'pending'
  | 'accepted'
  | 'deviation_proposed'
  | 'rejected';

export type PaymentTermResponse = {
  status: TermResponseStatus;
  requestedValue: PaymentTermSnapshot | null;
  proposedValue: unknown;
  agreedValue: unknown;
  remark?: string | null;
  respondedAt?: string;
};

export type DeliveryTermResponse = {
  status: TermResponseStatus;
  requestedValue: DeliveryTermSnapshot | null;
  proposedValue: unknown;
  agreedValue: unknown;
  remark?: string | null;
  respondedAt?: string;
};

export type TermResponseInput = {
  status: TermResponseStatus;
  proposedTermId?: string;
  customSchedules?: PaymentSchedule[];
  proposedLeadTimeDays?: number;
  proposedLeadTimeUnit?: string;
  remark?: string;
};

export type NegotiationTermRevision = {
  id: string;
  supplierQuotationId: string;
  negotiationId?: string | null;
  termType: 'payment' | 'delivery';
  fieldKey: string;
  initialValue: unknown;
  supplierProposedValue: unknown;
  buyerProposedValue: unknown;
  agreedValue: unknown;
  status: 'pending' | 'accepted' | 'rejected' | 'countered';
  remark?: string | null;
  createdAt: string;
  updatedAt: string;
};

export function paymentScheduleSummary(
  schedules: PaymentSchedule[] | undefined | null,
): string {
  if (!schedules?.length) return '—';
  return schedules
    .map((s) => {
      const pct = Number(s.paymentPercentage);
      const pctText = Number.isFinite(pct)
        ? String(Number.isInteger(pct) ? pct : pct)
        : s.paymentPercentage;
      return `${pctText}% ${s.milestoneName}`;
    })
    .join(' / ');
}

export function leadTimeSummary(term: {
  leadTimeDays?: number | null;
  leadTimeUnit?: string | null;
}): string {
  if (term.leadTimeDays == null) return '—';
  const unit =
    term.leadTimeUnit === 'week'
      ? 'tuần'
      : term.leadTimeUnit === 'month'
        ? 'tháng'
        : 'ngày';
  return `${term.leadTimeDays} ${unit}`;
}
