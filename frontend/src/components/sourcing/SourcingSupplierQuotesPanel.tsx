import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  App as AntApp,
  Button,
  Card,
  Checkbox,
  Descriptions,
  Flex,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { useSupplierQuotationsApi } from '../../api/supplier-quotations';
import { useProcurementTermsApi } from '../../api/procurement-terms';
import { useSourcingInvitationsApi } from '../../api/sourcing-invitations';
import type { PaymentTerm } from '../../types/procurement-terms';
import { paymentOptionsOf } from '../../types/procurement-terms';
import { StatusTag } from '../layout/StatusTag';
import { useI18n } from '../../i18n/LocaleProvider';
import { useSupplierLookup } from '../../hooks/useSupplierLookup';
import type {
  SupplierQuotationDetail,
  SupplierQuotationLineDetail,
} from '../../types/sourcing';
import { formatDate, formatMoney } from '../../utils/format';

function formatIntQty(value?: string | null): string {
  if (value == null) return '—';
  const n = Number(value);
  return Number.isFinite(n) ? String(Math.trunc(n)) : String(value);
}

function moneyInputFormatter(
  value: string | number | undefined,
  locale: 'vi' | 'en',
): string {
  if (value == null || value === '') return '';
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
    maximumFractionDigits: 2,
  }).format(n);
}

function moneyInputParser(
  value: string | undefined,
  locale: 'vi' | 'en',
): number {
  const cleaned =
    locale === 'vi'
      ? String(value ?? '').replace(/\./g, '').replace(',', '.')
      : String(value ?? '').replace(/,/g, '');
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

type DecisionTarget = {
  quote: SupplierQuotationDetail;
  decision: 'accepted' | 'rejected';
};

type Props = {
  eventId: string;
  quotationsOpenedAt?: string | null;
  eventDocumentNumber?: string | null;
  onError?: (message: string | null) => void;
  onChanged?: () => void | Promise<void>;
};

/**
 * Buyer view of every supplier quotation submitted for one sourcing
 * event: line-level prices (incl. per-delivery-point shipping fees)
 * and the deal actions. Accepting/rejecting records the buyer
 * decision and notifies the supplier (in-app inbox + outbox event);
 * the supplier can then revise and resubmit at a better price.
 */
export function SourcingSupplierQuotesPanel({
  eventId,
  quotationsOpenedAt,
  eventDocumentNumber,
  onError,
  onChanged,
}: Props) {
  const {
    listSupplierQuotationsByEvent,
    buyerDecisionQuotation,
    negotiateSupplierQuotation,
  } = useSupplierQuotationsApi();
  const { message, modal } = AntApp.useApp();
  const { t, locale } = useI18n();
  const { getSupplierLabel } = useSupplierLookup();

  const [quotes, setQuotes] = useState<SupplierQuotationDetail[]>([]);
  const [drafts, setDrafts] = useState<SupplierQuotationDetail[]>([]);
  const [openedAt, setOpenedAt] = useState<string | null>(
    quotationsOpenedAt ?? null,
  );
  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState<DecisionTarget | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [negQuote, setNegQuote] = useState<SupplierQuotationDetail | null>(null);
  const [negChecked, setNegChecked] = useState<string[]>([]);
  const [negUnitPrices, setNegUnitPrices] = useState<Record<string, string>>({});
  const [negFees, setNegFees] = useState<Record<string, Record<string, string>>>({});
  const [negNote, setNegNote] = useState('');
  const [negBusy, setNegBusy] = useState(false);
  const [negDiscount, setNegDiscount] = useState('');
  const [negShipDiscount, setNegShipDiscount] = useState('');
  const [confirmNegOpen, setConfirmNegOpen] = useState(false);
  const termsApi = useProcurementTermsApi();
  const { getSupplierManagement } = useSourcingInvitationsApi();
  const [activePaymentTerms, setActivePaymentTerms] = useState<PaymentTerm[]>([]);
  const [negPaymentTermId, setNegPaymentTermId] = useState<string | undefined>(undefined);
  const [negLeadDays, setNegLeadDays] = useState<number | undefined>(undefined);
  const [supplierInfoByTenantId, setSupplierInfoByTenantId] = useState<
    Record<string, { code: string; name: string; taxCode: string | null }>
  >({});

  // Supplier display format in this panel: `code - tax`
  // (e.g. SUP-001 - 0312456789), falling back to the supplier name
  // lookup when management data has no code/tax yet.
  function supplierDisplayLabel(tenantId: string | null | undefined) {
    const info = tenantId ? supplierInfoByTenantId[tenantId] : undefined;
    if (info) {
      const parts = [info.code, info.taxCode].filter(
        (v): v is string => Boolean(v?.trim()),
      );
      if (parts.length) return parts.join(' - ');
      if (info.name) return info.name;
    }
    return getSupplierLabel(tenantId);
  }

  useEffect(() => {
    void termsApi.listActivePaymentTerms().then((rows) => {
      setActivePaymentTerms(rows);
    }).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let active = true;
    getSupplierManagement(eventId)
      .then((mgmt) => {
        if (!active) return;
        const map: Record<
          string,
          { code: string; name: string; taxCode: string | null }
        > = {};
        for (const row of mgmt.invitations ?? []) {
          map[row.supplierTenantId] = {
            code: row.supplierCode,
            name: row.supplierName,
            taxCode: row.taxCode,
          };
        }
        setSupplierInfoByTenantId(map);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listSupplierQuotationsByEvent(eventId);
      setQuotes(res.quotations ?? []);
      setDrafts(res.draftQuotations ?? []);
      setOpenedAt(res.quotationsOpenedAt ?? null);
      onError?.(null);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Load failed');
    } finally {
      setLoading(false);
    }
  }, [eventId, listSupplierQuotationsByEvent, onError]);

  useEffect(() => {
    void load();
  }, [load]);

  function openDecision(
    quote: SupplierQuotationDetail,
    decision: 'accepted' | 'rejected',
  ) {
    setNote('');
    setTarget({ quote, decision });
  }

  async function confirmDecision() {
    if (!target) return;
    setBusy(true);
    try {
      await buyerDecisionQuotation({
        quotationId: target.quote.id,
        eventId,
        decision: target.decision,
        note: note.trim() || undefined,
      });
      message.success(t('sourcingDetail.supplierQuotes.notified'));
      setTarget(null);
      setNote('');
      await load();
      await onChanged?.();
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Decision failed');
    } finally {
      setBusy(false);
    }
  }

  function allocationsOfNegLine(line: SupplierQuotationLineDetail) {
    return line.deliveryFees?.length
      ? line.deliveryFees.map((fee) => ({
        id: fee.deliveryLocationId,
        code: fee.code,
        name: fee.name,
        label: [fee.code, fee.name].filter(Boolean).join(' · '),
        address: fee.address,
        quantity: fee.quantity,
        currentFeeAmount: fee.feeAmount as string | null,
      }))
      : (line.deliveryLocations ?? []).map((loc) => ({
        id: loc.id,
        code: loc.code,
        name: loc.name,
        label: [loc.code, loc.name].filter(Boolean).join(' · '),
        address: loc.address,
        quantity: loc.quantity,
        currentFeeAmount:
          Number(loc.deliveryFeeAmount) > 0 ? loc.deliveryFeeAmount : null,
      }));
  }

  function openNegotiate(quote: SupplierQuotationDetail) {
    setNegQuote(quote);
    setNegChecked([]);
    setNegUnitPrices({});
    setNegFees({});
    setNegNote('');
    setNegPaymentTermId(undefined);
    setNegLeadDays(undefined);
    setNegDiscount('');
    setNegShipDiscount('');
    setConfirmNegOpen(false);
  }

  function toggleNegLine(lineId: string, checked: boolean) {
    setNegChecked((prev) =>
      checked
        ? prev.includes(lineId)
          ? prev
          : [...prev, lineId]
        : prev.filter((id) => id !== lineId),
    );
    // Unchecking only disables the inputs and excludes the item from
    // payload/summary — entered targets stay in form state.
  }

  function toggleAllNegLines(checked: boolean) {
    setNegChecked(checked ? (negQuote?.lines ?? []).map((l) => l.sourcingEventLineId) : []);
    // Same keep-state behaviour as toggleNegLine.
  }


  function applyUnitDiscount() {
    const pct = Number(negDiscount);
    if (!negQuote || !pct || pct < 0 || pct > 100) return;
    const apply = () => {
      setNegUnitPrices((prev) => {
        const next = { ...prev };
        for (const line of negQuote.lines ?? []) {
          if (!negChecked.includes(line.sourcingEventLineId)) continue;
          const cur = Number(line.unitPrice);
          if (cur > 0) {
            next[line.sourcingEventLineId] = (cur * (1 - pct / 100)).toFixed(2);
          }
        }
        return next;
      });
    };
    const hasExisting = negChecked.some((id) => negUnitPrices[id]);
    if (hasExisting) {
      modal.confirm({
        title: t('sourcingDetail.supplierQuotes.negotiateOverwriteTitle'),
        content: t('sourcingDetail.supplierQuotes.negotiateOverwriteContent'),
        okText: t('common.confirm'),
        onOk: apply,
      });
    } else {
      apply();
    }
  }

  function applyShipDiscount() {
    const pct = Number(negShipDiscount);
    if (!negQuote || !pct || pct < 0 || pct > 100) return;
    const apply = () => {
      setNegFees((prev) => {
        const next: Record<string, Record<string, string>> = { ...prev };
        for (const line of negQuote.lines ?? []) {
          if (!negChecked.includes(line.sourcingEventLineId)) continue;
          const fees: Record<string, string> = { ...(next[line.sourcingEventLineId] ?? {}) };
          for (const alloc of allocationsOfNegLine(line)) {
            const cur = Number(alloc.currentFeeAmount ?? 0);
            if (cur > 0) {
              fees[alloc.id] = (cur * (1 - pct / 100)).toFixed(2);
            }
          }
          next[line.sourcingEventLineId] = fees;
        }
        return next;
      });
    };
    const hasExisting = negChecked.some(
      (id) => negFees[id] && Object.values(negFees[id]).some(Boolean),
    );
    if (hasExisting) {
      modal.confirm({
        title: t('sourcingDetail.supplierQuotes.negotiateOverwriteTitle'),
        content: t('sourcingDetail.supplierQuotes.negotiateOverwriteContent'),
        okText: t('common.confirm'),
        onOk: apply,
      });
    } else {
      apply();
    }
  }

  function resetNegTargets() {
    setNegUnitPrices((prev) => {
      const next = { ...prev };
      for (const id of negChecked) delete next[id];
      return next;
    });
    setNegFees((prev) => {
      const next = { ...prev };
      for (const id of negChecked) delete next[id];
      return next;
    });
  }

  function buildNegotiationLines() {
    if (!negQuote) return [];
    // Only ticked items that actually carry a target price/fee are
    // sent down to the supplier. A target of "0" is a deliberate
    // value and is kept; blank means no proposal for that field.
    return (negQuote.lines ?? [])
      .filter((line) => negChecked.includes(line.sourcingEventLineId))
      .map((line) => ({
        sourcingEventLineId: line.sourcingEventLineId,
        targetUnitPrice: negUnitPrices[line.sourcingEventLineId] || undefined,
        deliveryFeeTargets: allocationsOfNegLine(line)
          .map((alloc) => ({
            deliveryLocationId: alloc.id,
            targetFeeAmount:
              negFees[line.sourcingEventLineId]?.[alloc.id] ?? '',
          }))
          .filter((fee) => fee.targetFeeAmount !== ''),
      }))
      .filter((line) => line.targetUnitPrice || line.deliveryFeeTargets.length > 0);
  }

  function buildNegotiationTerms() {
    return [
      ...(negPaymentTermId
        ? [{ termType: 'payment', fieldKey: 'paymentTerm', proposedValue: negPaymentTermId }]
        : []),
      ...(negLeadDays !== undefined
        ? [{ termType: 'delivery', fieldKey: 'leadTimeDays', proposedValue: negLeadDays }]
        : []),
    ];
  }

  async function confirmNegotiate() {
    if (!negQuote || negBusy) return;
    const lines = buildNegotiationLines();
    const terms = buildNegotiationTerms();
    // The backend negotiation contract requires at least one priced
    // line; term proposals ride along with a price negotiation.
    if (!lines.length) {
      message.error(t('sourcingDetail.supplierQuotes.negotiateEmpty'));
      return;
    }
    const hasInvalidTarget = lines.some(
      (l) =>
        (l.targetUnitPrice != null &&
          (!Number.isFinite(Number(l.targetUnitPrice)) ||
            Number(l.targetUnitPrice) < 0)) ||
        l.deliveryFeeTargets.some(
          (f) =>
            !Number.isFinite(Number(f.targetFeeAmount)) ||
            Number(f.targetFeeAmount) < 0,
        ),
    );
    if (hasInvalidTarget) {
      message.error(t('sourcingDetail.supplierQuotes.negotiateEmpty'));
      return;
    }
    setNegBusy(true);
    try {
      await negotiateSupplierQuotation({
        quotationId: negQuote.id,
        eventId,
        lines,
        terms: terms.length ? terms : undefined,
        note: negNote.trim() || undefined,
      });
      message.success(t('sourcingDetail.supplierQuotes.negotiatedSent'));
      setConfirmNegOpen(false);
      setNegQuote(null);
      await load();
      await onChanged?.();
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Negotiation failed');
    } finally {
      setNegBusy(false);
    }
  }

  const money = useCallback(
    (value: string | number, currency: string) =>
      formatMoney(value, currency, locale),
    [locale],
  );

  const lineColumns = useCallback(
    (
      currency: string,
      buyerDecision?: string | null,
    ): TableColumnsType<SupplierQuotationLineDetail> => {
      // One allocation list per line so every column stacks in the
      // same order. Delivery point, address, quantity to deliver and
      // delivery fee are separate columns — never combined in one cell.
      const allocationsOf = (line: SupplierQuotationLineDetail) => {
        if (line.deliveryFees?.length) {
          return line.deliveryFees.map((fee) => ({
            key: fee.deliveryLocationId,
            code: fee.code,
            name: fee.name,
            address: fee.address,
            quantity: fee.quantity as string | null,
            feeAmount: fee.feeAmount as string | null,
          }));
        }
        if (line.deliveryLocations?.length) {
          return line.deliveryLocations.map((loc, i) => ({
            key: `${loc.id}-${i}`,
            code: loc.code,
            name: loc.name,
            address: loc.address,
            quantity: loc.quantity as string | null,
            feeAmount: null as string | null,
          }));
        }
        if (line.deliveryLocation) {
          return [
            {
              key: line.deliveryLocation.id,
              code: line.deliveryLocation.code,
              name: line.deliveryLocation.name,
              address: line.deliveryLocation.address,
              quantity: null as string | null,
              feeAmount: null as string | null,
            },
          ];
        }
        return [];
      };
      type Allocation = ReturnType<typeof allocationsOf>[number];
      const stack = (
        line: SupplierQuotationLineDetail,
        renderOne: (alloc: Allocation) => ReactNode,
      ) => {
        const allocs = allocationsOf(line);
        if (!allocs.length) return '\u2014';
        return (
          <span>
            {allocs.map((alloc) => (
              <span
                key={alloc.key}
                style={{ display: 'block', marginBottom: 4 }}
              >
                {renderOne(alloc)}
              </span>
            ))}
          </span>
        );
      };
      const renderVariance = (
        before: string | null | undefined,
        after: string | null | undefined,
      ) => {
        if (before == null || after == null) return '—';
        const diff = Number(after) - Number(before);
        if (!Number.isFinite(diff)) return '—';
        if (diff === 0) {
          return (
            <Typography.Text type="secondary">
              {money(0, currency)}
            </Typography.Text>
          );
        }
        return (
          <Typography.Text
            strong
            style={{ color: diff < 0 ? '#389e0d' : '#cf1322', whiteSpace: 'nowrap' }}
          >
            {money(diff, currency)}
          </Typography.Text>
        );
      };
      return [
        {
          title: '#',
          key: 'lineNumber',
          width: 40,
          render: (_, __, index) => index + 1,
        },
        {
          title: t('sourcingDetail.col.description'),
          key: 'description',
          width: 130,
          render: (_, line) => line.description || '—',
        },
        {
          title: t('pr.field.deliveryPoint'),
          key: 'deliveryPoint',
          width: 135,
          render: (_, line) =>
            stack(line, (alloc) => (
              <strong>
                {[alloc.code, alloc.name].filter(Boolean).join(' · ') ||
                  '\u2014'}
              </strong>
            )),
        },
        {
          title: t('master.field.address'),
          key: 'deliveryAddress',
          width: 135,
          render: (_, line) =>
            stack(line, (alloc) =>
              alloc.address ? (
                <Typography.Text type="secondary">{alloc.address}</Typography.Text>
              ) : (
                '\u2014'
              ),
            ),
        },
        {
          title: t('pr.field.deliveryQty'),
          key: 'deliveryQty',
          width: 70,
          align: 'right',
          render: (_, line) =>
            stack(line, (alloc) => (
              <Typography.Text strong>
                {alloc.quantity != null ? formatIntQty(alloc.quantity) : '\u2014'}
              </Typography.Text>
            )),
        },
        {
          title: t('pr.field.quantity'),
          key: 'quantity',
          width: 65,
          align: 'right',
          render: (_, line) => formatIntQty(line.quantity),
        },
        {
          title: (
            <div style={{ textAlign: 'center' }}>
              {t('sourcingDetail.supplierQuotes.groupItemPrice')}
            </div>
          ),
          children: [
            {
              title: t('supplier.quote.priceBefore'),
              key: 'priceBefore',
              width: 140,
              align: 'right',
              render: (_, line) => {
                const neg = line.latestNegotiation;
                return money(
                  neg?.currentUnitPrice ?? line.unitPrice,
                  currency,
                );
              },
            },
            {
              title: t('sourcingDetail.supplierQuotes.negotiationPrice'),
              key: 'negotiationPrice',
              width: 140,
              align: 'right',
              render: (_, line) => {
                const neg = line.latestNegotiation;
                if (!neg) return '—';
                const resp = neg.supplierResponse;
                const agreed =
                  buyerDecision === 'accepted'
                    ? line.unitPrice
                    : resp
                      ? resp.acceptedTarget
                        ? neg.targetUnitPrice
                        : (resp.counterUnitPrice ?? neg.currentUnitPrice)
                      : neg.targetUnitPrice;
                return agreed != null ? money(agreed, currency) : '—';
              },
            },
            {
              title: t('sourcingDetail.supplierQuotes.variance'),
              key: 'priceVariance',
              width: 140,
              align: 'right',
              render: (_, line) => {
                const neg = line.latestNegotiation;
                if (!neg) return '—';
                const resp = neg.supplierResponse;
                const agreed =
                  buyerDecision === 'accepted'
                    ? line.unitPrice
                    : resp
                      ? resp.acceptedTarget
                        ? neg.targetUnitPrice
                        : (resp.counterUnitPrice ?? neg.currentUnitPrice)
                      : neg.targetUnitPrice;
                return renderVariance(
                  neg.currentUnitPrice ?? line.unitPrice,
                  agreed,
                );
              },
            },
          ],
        },
        {
          title: (
            <div style={{ textAlign: 'center' }}>
              {t('sourcingDetail.supplierQuotes.groupShippingCost')}
            </div>
          ),
          children: [
            {
              title: t('sourcingDetail.supplierQuotes.feeBefore'),
              key: 'feeBefore',
              width: 140,
              align: 'right',
              onHeaderCell: () => ({
                style: { borderLeft: '2px solid #d9d9d9' },
              }),
              onCell: () => ({
                style: { borderLeft: '2px solid #d9d9d9' },
              }),
              render: (_, line) => {
                const targets = line.latestNegotiation?.deliveryFeeTargets;
                const currentByLoc = new Map<string, string>();
                for (const f of line.deliveryFees ?? []) {
                  currentByLoc.set(f.deliveryLocationId, f.feeAmount);
                }
                for (const a of line.deliveryLocations ?? []) {
                  if (!currentByLoc.has(a.id)) {
                    currentByLoc.set(a.id, a.deliveryFeeAmount);
                  }
                }
                const values = targets?.length
                  ? targets.map(
                    (f) =>
                      f.currentFeeAmount ??
                      currentByLoc.get(f.deliveryLocationId) ??
                      null,
                  )
                  : [...currentByLoc.values()];
                if (!values.length) return '—';
                return (
                  <span>
                    {values.map((v, i) => (
                      <span
                        key={i}
                        style={{
                          display: 'block',
                          marginBottom: 4,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {v != null ? money(v, currency) : '—'}
                      </span>
                    ))}
                  </span>
                );
              },
            },
            {
              title: t('sourcingDetail.supplierQuotes.deliveryFeePrice'),
              key: 'negotiatedDeliveryFees',
              width: 145,
              align: 'right',
              render: (_, line) => {
                const neg = line.latestNegotiation;
                if (!neg?.deliveryFeeTargets.length) return '—';
                return (
                  <span>
                    {neg.deliveryFeeTargets.map((fee) => (
                      <span
                        key={fee.deliveryLocationId}
                        style={{ display: 'block', marginBottom: 4 }}
                      >
                        <Typography.Text strong>
                          {money(
                            neg.supplierResponse?.deliveryFeeTargets.find(
                              (r) =>
                                r.deliveryLocationId === fee.deliveryLocationId,
                            )?.counterFeeAmount ?? fee.targetFeeAmount,
                            currency,
                          )}
                        </Typography.Text>
                      </span>
                    ))}
                  </span>
                );
              },
            },
            {
              title: t('sourcingDetail.supplierQuotes.variance'),
              key: 'feeVariance',
              width: 145,
              align: 'right',
              render: (_, line) => {
                const neg = line.latestNegotiation;
                if (!neg?.deliveryFeeTargets.length) return '—';
                return (
                  <span>
                    {neg.deliveryFeeTargets.map((fee) => {
                      const agreedFee =
                        neg.supplierResponse?.deliveryFeeTargets.find(
                          (r) =>
                            r.deliveryLocationId === fee.deliveryLocationId,
                        )?.counterFeeAmount ?? fee.targetFeeAmount;
                      return (
                        <span
                          key={fee.deliveryLocationId}
                          style={{ display: 'block', marginBottom: 4 }}
                        >
                          {renderVariance(fee.currentFeeAmount, agreedFee)}
                        </span>
                      );
                    })}
                  </span>
                );
              },
            },
          ],
        },
        {
          title: t('common.total'),
          key: 'lineTotal',
          width: 120,
          align: 'right',
          render: (_, line) => (
            <Typography.Text strong>{money(line.lineTotal, currency)}</Typography.Text>
          ),
        },
      ];
    },
    [money, t, locale],
  );

  const columns: TableColumnsType<SupplierQuotationDetail> = useMemo(
    () => [
      {
        title: t('sourcingDetail.col.quote'),
        dataIndex: 'documentNumber',
        width: 150,
        render: (v: string) => <Typography.Text strong>{v}</Typography.Text>,
      },
      {
        title: t('sourcingDetail.col.supplier'),
        key: 'supplier',
        width: 200,
        render: (_, quote) => supplierDisplayLabel(quote.supplierTenantId),
      },
      {
        title: t('common.status'),
        key: 'status',
        width: 130,
        render: (_, quote) => (
          <StatusTag
            status={
              quote.negotiationStatus === 'negotiating'
                ? 'negotiating'
                : quote.negotiationStatus === 'negotiated'
                  ? 'negotiated'
                  : quote.status
            }
          />
        ),
      },
      {
        title: t('sourcingDetail.supplierQuotes.col.decision'),
        key: 'buyerDecision',
        width: 150,
        render: (_, quote) => {
          if (quote.buyerDecision === 'accepted') {
            return (
              <Tag color="success">
                {t('sourcingDetail.supplierQuotes.decisionAccepted')}
              </Tag>
            );
          }
          if (quote.buyerDecision === 'rejected') {
            return (
              <Tag color="error">
                {t('sourcingDetail.supplierQuotes.decisionRejected')}
              </Tag>
            );
          }
          return <Tag>{t('sourcingDetail.supplierQuotes.decisionPending')}</Tag>;
        },
      },
      {
        title: t('sourcingDetail.supplierQuotes.col.decisionAt'),
        key: 'buyerDecisionAt',
        width: 170,
        render: (_, quote) =>
          quote.buyerDecisionAt
            ? formatDate(quote.buyerDecisionAt, locale, true)
            : '—',
      },
      {
        title: t('common.total'),
        dataIndex: 'totalAmount',
        width: 180,
        align: 'right',
        render: (v: string, quote) => (
          <Typography.Text strong>{money(v, quote.currency)}</Typography.Text>
        ),
      },
      {
        title: t('sourcingDetail.col.revision'),
        dataIndex: 'revisionNumber',
        width: 100,
        align: 'center',
        render: (v: number) => `v${v}`,
      },
      {
        title: t('status.submitted'),
        key: 'submittedAt',
        width: 170,
        render: (_, quote) =>
          quote.submittedAt
            ? formatDate(quote.submittedAt, locale, true)
            : '—',
      },
      {
        title: t('sourcingDetail.supplierQuotes.col.actions'),
        key: 'actions',
        width: 320,
        render: (_, quote) => {
          // Once the buyer has decided (accepted or rejected) or
          // the supplier withdrew, ALL deal actions disappear —
          // the decision is final for this quotation document.
          if (quote.status !== 'submitted' || quote.buyerDecision) {
            return '—';
          }
          return (
            <Space>
              <Button
                size="small"
                type="primary"
                onClick={() => openDecision(quote, 'accepted')}
              >
                {t('sourcingDetail.supplierQuotes.accept')}
              </Button>
              <Button
                size="small"
                danger
                onClick={() => openDecision(quote, 'rejected')}
              >
                {t('sourcingDetail.supplierQuotes.reject')}
              </Button>
              {quote.negotiationStatus !== 'negotiating' &&
                !(
                  quote.negotiationStatus === 'negotiated' &&
                  quote.latestNegotiationAt &&
                  quote.submittedAt &&
                  new Date(quote.latestNegotiationAt).getTime() >
                  new Date(quote.submittedAt).getTime()
                ) ? (
                <Button size="small" onClick={() => openNegotiate(quote)}>
                  {t('sourcingDetail.supplierQuotes.negotiate')}
                </Button>
              ) : null}
            </Space>
          );
        },
      },
    ],
    [getSupplierLabel, locale, money, supplierInfoByTenantId, t],
  );

  const showNotOpened = !loading && !openedAt;

  const targetQuote = target?.quote;

  const allNegChecked =
    !!negQuote?.lines?.length &&
    negQuote.lines.every((l) => negChecked.includes(l.sourcingEventLineId));
  const someNegChecked = negChecked.length > 0 && !allNegChecked;

  const negCurrency = negQuote?.currency ?? 'VND';
  const negSupplierName = supplierDisplayLabel(negQuote?.supplierTenantId);

  const closeNegotiation = () => {
    setConfirmNegOpen(false);
    setNegQuote(null);
  };

  // Unique delivery points across the whole quotation, in first-seen
  // order — drives the dynamic grouped shipping-fee columns.
  const negLocations = useMemo(() => {
    const map = new Map<string, { id: string; code: string; label: string; address: string }>();
    for (const line of negQuote?.lines ?? []) {
      for (const alloc of allocationsOfNegLine(line)) {
        if (!map.has(alloc.id)) {
          const code =
            alloc.code?.trim() ||
            alloc.label.split(' · ')[0]?.trim() ||
            alloc.id.slice(0, 8);
          map.set(alloc.id, {
            id: alloc.id,
            code,
            label: alloc.label || code,
            address: alloc.address ?? '',
          });
        }
      }
    }
    return [...map.values()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [negQuote]);

  const currentPaymentTermLabel = (() => {
    const resp = negQuote?.paymentTermsResponse;
    const agreed = (resp?.agreedValue ?? resp?.proposedValue ?? resp?.requestedValue) as unknown;
    if (agreed && typeof agreed === 'object') {
      const o = agreed as Record<string, unknown>;
      const code = typeof o.code === 'string' ? o.code : '';
      const name = typeof o.name === 'string' ? o.name : '';
      if (code || name) return [code, name].filter(Boolean).join(' — ');
    }
    if (typeof agreed === 'string' && agreed) return agreed;
    const opts = paymentOptionsOf(negQuote?.paymentTerms);
    const only = opts[0];
    return opts.length === 1 && only ? `${only.code} — ${only.name}` : '—';
  })();

  // Estimated savings over the SELECTED scope only. A blank target
  // means "no proposal" and compares at the current value; an
  // explicit "0" compares at zero. Tax is excluded (targets do not
  // change it) and shipping savings compare the per-point fees the
  // supplier declared for that line.
  const negSummary = useMemo(() => {
    let current = 0;
    let target = 0;
    for (const line of negQuote?.lines ?? []) {
      if (!negChecked.includes(line.sourcingEventLineId)) continue;
      const qty = Number(line.quantity) || 0;
      const curUnit = Number(line.unitPrice) || 0;
      const rawUnit = negUnitPrices[line.sourcingEventLineId];
      const tgtUnit = rawUnit ? Number(rawUnit) || 0 : curUnit;
      current += qty * curUnit;
      target += qty * tgtUnit;
      for (const alloc of allocationsOfNegLine(line)) {
        const curFee = Number(alloc.currentFeeAmount ?? 0) || 0;
        const rawFee = negFees[line.sourcingEventLineId]?.[alloc.id];
        const tgtFee = rawFee ? Number(rawFee) || 0 : curFee;
        current += curFee;
        target += tgtFee;
      }
    }
    const savings = current - target;
    const pct = current > 0 ? (savings / current) * 100 : 0;
    return { current, target, savings, pct };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [negQuote, negChecked, negUnitPrices, negFees]);

  const negSavingsType: 'success' | 'danger' | undefined =
    negSummary.savings > 0.005
      ? 'success'
      : negSummary.savings < -0.005
        ? 'danger'
        : undefined;

  const negPayloadLines = buildNegotiationLines();
  const negCanSend =
    !!negQuote &&
    negQuote.status === 'submitted' &&
    !negQuote.buyerDecision &&
    negPayloadLines.length > 0 &&
    !negBusy;

  const negColumns = useMemo<TableColumnsType<SupplierQuotationLineDetail>>(() => {
    const rawValue = (raw?: string): number | undefined => {
      if (raw == null || raw === '') return undefined;
      const n = Number(raw);
      return Number.isFinite(n) ? n : undefined;
    };
    const locationColumns: TableColumnsType<SupplierQuotationLineDetail> =
      negLocations.map((loc) => ({
        title: (
          <Tooltip
            title={loc.address ? `${loc.label} — ${loc.address}` : loc.label}
          >
            <span style={{ fontWeight: 600, cursor: 'help' }}>{loc.code}</span>
          </Tooltip>
        ),
        key: `loc-${loc.id}`,
        align: 'center',
        children: [
          {
            title: t('sourcingDetail.supplierQuotes.negotiateColCurrentFee'),
            key: `fee-current-${loc.id}`,
            width: 140,
            align: 'right',
            render: (_: unknown, row: SupplierQuotationLineDetail) => {
              const alloc = allocationsOfNegLine(row).find((a) => a.id === loc.id);
              if (!alloc) return <Typography.Text type="secondary">—</Typography.Text>;
              return (
                <Typography.Text type="secondary">
                  {alloc.currentFeeAmount != null
                    ? money(alloc.currentFeeAmount, negCurrency)
                    : '—'}
                </Typography.Text>
              );
            },
          },
          {
            title: t('sourcingDetail.supplierQuotes.negotiateColTargetFee'),
            key: `fee-target-${loc.id}`,
            width: 160,
            align: 'right',
            onCell: (row: SupplierQuotationLineDetail) =>
              allocationsOfNegLine(row).some((a) => a.id === loc.id)
                ? {}
                : { style: { background: '#fafafa' } },
            render: (_: unknown, row: SupplierQuotationLineDetail) => {
              const alloc = allocationsOfNegLine(row).find((a) => a.id === loc.id);
              if (!alloc) {
                return <Typography.Text type="secondary">—</Typography.Text>;
              }
              return (
                <InputNumber
                  min={0}
                  precision={2}
                  step={0.01}
                  formatter={(v) => moneyInputFormatter(v, locale)}
                  parser={(v) => moneyInputParser(v, locale)}
                  style={{ width: '100%', height: 32 }}
                  placeholder="—"
                  disabled={!negChecked.includes(row.sourcingEventLineId)}
                  value={rawValue(negFees[row.sourcingEventLineId]?.[loc.id])}
                  onChange={(v) =>
                    setNegFees((prev) => ({
                      ...prev,
                      [row.sourcingEventLineId]: {
                        ...(prev[row.sourcingEventLineId] ?? {}),
                        [loc.id]: v?.toString() ?? '',
                      },
                    }))
                  }
                  aria-label={`${t('sourcingDetail.supplierQuotes.negotiateColTargetFee')} ${loc.label}`}
                />
              );
            },
          },
        ],
      }));

    return [
      {
        title: (
          <Checkbox
            checked={allNegChecked}
            indeterminate={someNegChecked}
            onChange={(e) => toggleAllNegLines(e.target.checked)}
            aria-label={t('sourcingDetail.supplierQuotes.negotiateSelectAll')}
          />
        ),
        key: 'select',
        width: 48,
        fixed: 'left',
        align: 'center',
        render: (_: unknown, row: SupplierQuotationLineDetail) => (
          <Checkbox
            checked={negChecked.includes(row.sourcingEventLineId)}
            onChange={(e) => toggleNegLine(row.sourcingEventLineId, e.target.checked)}
          />
        ),
      },
      {
        title: '#',
        key: 'index',
        width: 48,
        fixed: 'left',
        align: 'center',
        render: (_: unknown, __: SupplierQuotationLineDetail, index: number) => index + 1,
      },
      {
        title: t('rfq.col.item'),
        key: 'item',
        width: 300,
        fixed: 'left',
        render: (_: unknown, row: SupplierQuotationLineDetail) => (
          <strong>{row.description || '—'}</strong>
        ),
      },
      {
        title: t('rfq.col.qty'),
        key: 'quantity',
        width: 110,
        align: 'right',
        render: (_: unknown, row: SupplierQuotationLineDetail) =>
          formatIntQty(row.quantity),
      },
      {
        title: t('sourcingDetail.supplierQuotes.negotiateColUnitPrice'),
        key: 'unitPriceGroup',
        align: 'center',
        children: [
          {
            title: t('sourcingDetail.supplierQuotes.negotiateColCurrentUnitPrice'),
            key: 'currentUnitPrice',
            width: 150,
            align: 'right',
            render: (_: unknown, row: SupplierQuotationLineDetail) => (
              <Typography.Text type="secondary">
                {money(row.unitPrice, negCurrency)}
              </Typography.Text>
            ),
          },
          {
            title: t('sourcingDetail.supplierQuotes.negotiateColTargetUnitPrice'),
            key: 'targetUnitPrice',
            width: 170,
            align: 'right',
            render: (_: unknown, row: SupplierQuotationLineDetail) => (
              <InputNumber
                min={0}
                precision={2}
                step={0.01}
                formatter={(v) => moneyInputFormatter(v, locale)}
                parser={(v) => moneyInputParser(v, locale)}
                style={{ width: '100%', height: 32 }}
                placeholder="—"
                disabled={!negChecked.includes(row.sourcingEventLineId)}
                value={rawValue(negUnitPrices[row.sourcingEventLineId])}
                onChange={(v) =>
                  setNegUnitPrices((prev) => ({
                    ...prev,
                    [row.sourcingEventLineId]: v?.toString() ?? '',
                  }))
                }
                aria-label={`${t('sourcingDetail.supplierQuotes.negotiateColTargetUnitPrice')} ${row.description ?? row.sourcingEventLineId}`}
              />
            ),
          },
          {
            title: t('sourcingDetail.supplierQuotes.negotiateColDifference'),
            key: 'unitDifference',
            width: 110,
            align: 'right',
            render: (_: unknown, row: SupplierQuotationLineDetail) => {
              const raw = negUnitPrices[row.sourcingEventLineId];
              if (!raw) return '—';
              const cur = Number(row.unitPrice) || 0;
              const tgt = Number(raw) || 0;
              if (!cur) return '—';
              const pct = ((tgt - cur) / cur) * 100;
              return (
                <Typography.Text type={pct < 0 ? 'success' : pct > 0 ? 'danger' : undefined}>
                  {pct > 0 ? '+' : ''}
                  {pct.toFixed(1)}%
                </Typography.Text>
              );
            },
          },
        ],
      },
      ...(negLocations.length
        ? [
            {
              title: t('sourcingDetail.supplierQuotes.negotiateColShippingFee'),
              key: 'shippingFees',
              align: 'center' as const,
              children: locationColumns,
            },
          ]
        : []),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allNegChecked, someNegChecked, locale, money, negChecked, negCurrency, negFees, negLocations, negUnitPrices, negQuote, t]);


  return (
    <>
      <Card variant="borderless">
        {showNotOpened ? (
          <Typography.Text type="secondary" style={{ display: 'block', marginBottom: drafts.length ? 12 : 0 }}>
            {t('sourcingDetail.quotesNotOpened')}
          </Typography.Text>
        ) : null}
        {drafts.length ? (
          <div style={{ marginBottom: 16 }}>
            <Table<SupplierQuotationDetail>
              rowKey="id"
              size="small"
              pagination={false}
              loading={loading}
              scroll={{ x: 'max-content' }}
              dataSource={drafts}
              columns={[
                {
                  title: t('sourcingDetail.documentNumber'),
                  dataIndex: 'documentNumber',
                  key: 'documentNumber',
                  render: (v: string) => <strong>{v}</strong>,
                },
                {
                  title: t('po.col.supplier'),
                  key: 'supplier',
                  render: (_: unknown, row: SupplierQuotationDetail) =>
                    supplierDisplayLabel(row.supplierTenantId),
                },
                {
                  title: t('common.total'),
                  dataIndex: 'totalAmount',
                  key: 'totalAmount',
                  align: 'right',
                  render: (v: string, row: SupplierQuotationDetail) =>
                    money(v, row.currency),
                },
                {
                  title: t('common.status'),
                  key: 'status',
                  render: (_: unknown, row: SupplierQuotationDetail) => (
                    <StatusTag status={row.status} />
                  ),
                },
                {
                  title: t('common.updated'),
                  dataIndex: 'updatedAt',
                  key: 'updatedAt',
                  render: (v: string) => formatDate(v, locale, true),
                },
              ]}
            />
          </div>
        ) : null}
        {quotes.length === 0 && !loading && openedAt ? (
          <Typography.Text type="secondary">
            {t('sourcingDetail.supplierQuotes.empty')}
          </Typography.Text>
        ) : (
          <Table<SupplierQuotationDetail>
            rowKey="id"
            size="middle"
            pagination={false}
            loading={loading}
            columns={columns}
            dataSource={quotes}
            scroll={{ x: 'max-content' }}
            expandable={{
              expandedRowRender: (quote) => (
                <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '6px 32px',
                      padding: '2px 0 10px',
                    }}
                  >
                    <span>
                      <Typography.Text type="secondary">Currency: </Typography.Text>
                      <Typography.Text strong>{quote.currency}</Typography.Text>
                    </span>
                    <span>
                      <Typography.Text type="secondary">
                        {t('rfq.field.deadline')}:{' '}
                      </Typography.Text>
                      <Typography.Text strong>
                        {formatDate(quote.validityDate, locale)}
                      </Typography.Text>
                    </span>
                    <span>
                      <Typography.Text type="secondary">Lead time: </Typography.Text>
                      <Typography.Text strong>
                        {quote.leadTimeDays ?? '—'}
                      </Typography.Text>
                    </span>
                    <span>
                      <Typography.Text type="secondary">
                        {t('common.total')}:{' '}
                      </Typography.Text>
                      <Typography.Text strong>
                        {money(quote.totalAmount, quote.currency)}
                      </Typography.Text>
                    </span>
                  </div>
                  {quote.buyerDecisionNote ? (
                    <div style={{ paddingBottom: 10 }}>
                      <Typography.Text strong>
                        {t('sourcingDetail.supplierQuotes.noteLabel')}:{' '}
                      </Typography.Text>
                      {quote.buyerDecisionNote}
                    </div>
                  ) : null}
                  <Table<SupplierQuotationLineDetail>
                    bordered
                    rowKey="id"
                    size="small"
                    pagination={false}
                    columns={lineColumns(quote.currency, quote.buyerDecision)}
                    dataSource={quote.lines ?? []}
                    scroll={{ x: 'max-content' }}
                  />
                </Space>
              ),
            }}
          />
        )}
      </Card>

      <Modal
        open={target != null}
        title={
          target
            ? `${t(
              target.decision === 'accepted'
                ? 'sourcingDetail.supplierQuotes.confirmAccept'
                : 'sourcingDetail.supplierQuotes.confirmReject',
            )} — ${targetQuote?.documentNumber ?? ''}`
            : undefined
        }
        onOk={() => void confirmDecision()}
        onCancel={() => setTarget(null)}
        confirmLoading={busy}
        okText={
          target?.decision === 'accepted'
            ? t('sourcingDetail.supplierQuotes.accept')
            : t('sourcingDetail.supplierQuotes.reject')
        }
        okButtonProps={
          target?.decision === 'rejected' ? { danger: true } : undefined
        }
        destroyOnHidden
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          {targetQuote ? (
            <Descriptions size="small" column={2} bordered>
              <Descriptions.Item label={t('sourcingDetail.col.quote')}>
                {targetQuote.documentNumber}
              </Descriptions.Item>
              <Descriptions.Item label={t('sourcingDetail.col.supplier')}>
                {supplierDisplayLabel(targetQuote.supplierTenantId)}
              </Descriptions.Item>
              <Descriptions.Item label={t('common.total')} span={2}>
                <Typography.Text strong>
                  {money(targetQuote.totalAmount, targetQuote.currency)}
                </Typography.Text>
              </Descriptions.Item>
            </Descriptions>
          ) : null}
          <div>
            <Typography.Text strong>
              {t('sourcingDetail.supplierQuotes.noteLabel')}
            </Typography.Text>
            <Input.TextArea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t('sourcingDetail.supplierQuotes.notePlaceholder')}
              rows={3}
              maxLength={1000}
              style={{ marginTop: 8 }}
            />
          </div>
        </Space>
      </Modal>

      <Modal
        open={negQuote != null}
        title={`${t('sourcingDetail.supplierQuotes.negotiateTitle')} — ${negQuote?.documentNumber ?? ''}`}
        onCancel={closeNegotiation}
        width="96vw"
        centered
        destroyOnHidden
        styles={{
          body: { maxHeight: 'calc(90vh - 120px)', overflowY: 'auto', paddingRight: 4 },
        }}
        footer={
          <Flex justify="space-between" align="center" wrap gap="small">
            <Space wrap>
              <Typography.Text type="secondary">
                {t('sourcingDetail.supplierQuotes.negotiateSelectedItems')}:{' '}
                <Typography.Text strong>{negChecked.length}</Typography.Text>
              </Typography.Text>
              <Typography.Text type="secondary">
                {t('sourcingDetail.supplierQuotes.negotiateEstimatedSavings')}:{' '}
                <Typography.Text type={negSavingsType} strong>
                  {money(negSummary.savings.toFixed(2), negCurrency)} (
                  {negSummary.savings > 0 ? '+' : ''}
                  {negSummary.pct.toFixed(1)}%)
                </Typography.Text>
              </Typography.Text>
              {negChecked.length > 0 && !negPayloadLines.length ? (
                <Typography.Text type="warning">
                  {t('sourcingDetail.supplierQuotes.negotiateEmpty')}
                </Typography.Text>
              ) : null}
            </Space>
            <Space>
              <Button onClick={closeNegotiation}>{t('common.cancel')}</Button>
              <Button
                type="primary"
                disabled={
                  !negCanSend ||
                  negQuote?.status !== 'submitted' ||
                  !!negQuote?.buyerDecision
                }
                loading={negBusy}
                onClick={() => setConfirmNegOpen(true)}
              >
                {t('sourcingDetail.supplierQuotes.negotiateSend')}
              </Button>
            </Space>
          </Flex>
        }
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <div
            style={{
              background: '#fafafa',
              border: '1px solid #f0f0f0',
              borderRadius: 8,
              padding: '10px 12px',
            }}
          >
            <Flex wrap gap={24}>
              <span>
                <Typography.Text type="secondary">RFQ: </Typography.Text>
                <Typography.Text strong>{eventDocumentNumber ?? '—'}</Typography.Text>
              </span>
              <span>
                <Typography.Text type="secondary">
                  {t('sourcingDetail.col.quote')}:{' '}
                </Typography.Text>
                <Typography.Text strong>{negQuote?.documentNumber ?? '—'}</Typography.Text>
              </span>
              <span>
                <Typography.Text type="secondary">
                  {t('sourcingDetail.col.supplier')}:{' '}
                </Typography.Text>
                <Typography.Text strong>{negSupplierName}</Typography.Text>
              </span>
              <span>
                <Typography.Text type="secondary">{t('infoSurvey.field.currency')}: </Typography.Text>
                <Typography.Text strong>{negCurrency}</Typography.Text>
              </span>
              <span>
                <Typography.Text type="secondary">
                  {t('sourcingDetail.supplierQuotes.negotiateQuotationRevision')}:{' '}
                </Typography.Text>
                <Typography.Text strong>
                  {negQuote ? `v${negQuote.revisionNumber}` : '—'}
                </Typography.Text>
              </span>
              <span>
                <Typography.Text type="secondary">{t('common.status')}: </Typography.Text>
                {negQuote ? <StatusTag status={negQuote.status} /> : '—'}
              </span>
            </Flex>
          </div>

          <div
            style={{
              border: '1px solid #f0f0f0',
              borderRadius: 8,
              padding: '10px 12px',
            }}
          >
            <Flex wrap gap={32}>
              <span>
                <Typography.Text type="secondary">
                  {t('sourcingDetail.supplierQuotes.negotiateCurrentAmount')}:{' '}
                </Typography.Text>
                <Typography.Text strong>
                  {money(negSummary.current.toFixed(2), negCurrency)}
                </Typography.Text>
              </span>
              <span>
                <Typography.Text type="secondary">
                  {t('sourcingDetail.supplierQuotes.negotiateTargetAmount')}:{' '}
                </Typography.Text>
                <Typography.Text strong>
                  {money(negSummary.target.toFixed(2), negCurrency)}
                </Typography.Text>
              </span>
              <span>
                <Typography.Text type="secondary">
                  {t('sourcingDetail.supplierQuotes.negotiateEstimatedSavings')}:{' '}
                </Typography.Text>
                <Typography.Text type={negSavingsType} strong>
                  {money(negSummary.savings.toFixed(2), negCurrency)} (
                  {negSummary.savings > 0 ? '+' : ''}
                  {negSummary.pct.toFixed(1)}%)
                </Typography.Text>
              </span>
              <span>
                <Typography.Text type="secondary">
                  {t('sourcingDetail.supplierQuotes.negotiateScopeSelected')}:{' '}
                </Typography.Text>
                <Typography.Text strong>
                  {negChecked.length}/{negQuote?.lines?.length ?? 0}
                </Typography.Text>
              </span>
            </Flex>
            <Typography.Text type="secondary" style={{ display: 'block', marginTop: 6 }}>
              {t('sourcingDetail.supplierQuotes.negotiateSavingsNote')}
            </Typography.Text>
          </div>

          <Flex justify="space-between" align="center" wrap gap="small">
            <Space wrap>
              <Button
                size="small"
                disabled={allNegChecked}
                onClick={() => toggleAllNegLines(true)}
              >
                {t('sourcingDetail.supplierQuotes.negotiateSelectAll')}
              </Button>
              <Button
                size="small"
                disabled={!negChecked.length}
                onClick={() => toggleAllNegLines(false)}
              >
                {t('sourcingDetail.supplierQuotes.negotiateClearSelection')}
              </Button>
              <Button
                size="small"
                disabled={!negChecked.length}
                onClick={resetNegTargets}
              >
                {t('sourcingDetail.supplierQuotes.negotiateResetTargets')}
              </Button>
            </Space>
            <Space wrap align="center">
              <Typography.Text type="secondary">
                {t('sourcingDetail.supplierQuotes.negotiateUnitDiscount')}
              </Typography.Text>
              <InputNumber
                min={0}
                max={100}
                precision={1}
                step={1}
                style={{ width: 90, height: 32 }}
                placeholder="%"
                value={
                  negDiscount !== '' && Number.isFinite(Number(negDiscount))
                    ? Number(negDiscount)
                    : undefined
                }
                onChange={(v) => setNegDiscount(v?.toString() ?? '')}
                aria-label={t('sourcingDetail.supplierQuotes.negotiateUnitDiscount')}
              />
              <Button
                size="small"
                disabled={
                  !negChecked.length ||
                  !(Number(negDiscount) > 0) ||
                  Number(negDiscount) > 100
                }
                onClick={applyUnitDiscount}
              >
                {t('sourcingDetail.supplierQuotes.negotiateApplyDiscount')}
              </Button>
              <Typography.Text type="secondary">
                {t('sourcingDetail.supplierQuotes.negotiateShipDiscount')}
              </Typography.Text>
              <InputNumber
                min={0}
                max={100}
                precision={1}
                step={1}
                style={{ width: 90, height: 32 }}
                placeholder="%"
                value={
                  negShipDiscount !== '' && Number.isFinite(Number(negShipDiscount))
                    ? Number(negShipDiscount)
                    : undefined
                }
                onChange={(v) => setNegShipDiscount(v?.toString() ?? '')}
                aria-label={t('sourcingDetail.supplierQuotes.negotiateShipDiscount')}
              />
              <Button
                size="small"
                disabled={
                  !negChecked.length ||
                  !(Number(negShipDiscount) > 0) ||
                  Number(negShipDiscount) > 100
                }
                onClick={applyShipDiscount}
              >
                {t('sourcingDetail.supplierQuotes.negotiateApplyDiscount')}
              </Button>
            </Space>
          </Flex>

          <Table<SupplierQuotationLineDetail>
            bordered
            size="small"
            rowKey="sourcingEventLineId"
            pagination={false}
            columns={negColumns}
            dataSource={negQuote?.lines ?? []}
            scroll={{ x: 'max-content' }}
          />

          <div>
            <Typography.Text strong>{t('terms.negotiationSection')}</Typography.Text>
            <Flex wrap gap={16} style={{ marginTop: 8 }}>
              <div style={{ flex: '1 1 300px', minWidth: 260 }}>
                <Typography.Text type="secondary">
                  {t('sourcingDetail.supplierQuotes.negotiateCurrentPaymentTerm')}:{' '}
                  {currentPaymentTermLabel}
                </Typography.Text>
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  style={{ width: '100%', marginTop: 6 }}
                  placeholder={t('terms.paymentTerm')}
                  value={negPaymentTermId}
                  onChange={(v) => setNegPaymentTermId(v)}
                  options={activePaymentTerms.map((x) => ({
                    value: x.id,
                    label: `${x.code} — ${x.name}`,
                  }))}
                />
              </div>
              <div style={{ flex: '1 1 220px', minWidth: 200 }}>
                <Typography.Text type="secondary">
                  {t('sourcingDetail.supplierQuotes.negotiateCurrentLeadTime')}:{' '}
                  {negQuote?.leadTimeDays != null
                    ? `${negQuote.leadTimeDays} ${t('terms.leadUnit.day')}`
                    : '—'}
                </Typography.Text>
                <InputNumber
                  min={0}
                  precision={0}
                  placeholder={t('terms.field.leadTime')}
                  value={negLeadDays}
                  onChange={(v) => setNegLeadDays(v ?? undefined)}
                  style={{ width: '100%', marginTop: 6 }}
                />
              </div>
            </Flex>
          </div>

          <div>
            <Typography.Text strong>
              {t('sourcingDetail.supplierQuotes.noteLabel')}
            </Typography.Text>
            <Input.TextArea
              value={negNote}
              onChange={(e) => setNegNote(e.target.value)}
              placeholder={t('sourcingDetail.supplierQuotes.notePlaceholder')}
              rows={3}
              maxLength={1000}
              showCount
              style={{ marginTop: 8 }}
            />
          </div>
        </Space>
      </Modal>

      <Modal
        open={confirmNegOpen && negQuote != null}
        title={t('sourcingDetail.supplierQuotes.negotiateConfirmTitle')}
        onOk={() => void confirmNegotiate()}
        onCancel={() => setConfirmNegOpen(false)}
        confirmLoading={negBusy}
        okButtonProps={{ disabled: negBusy || !negPayloadLines.length }}
        okText={t('sourcingDetail.supplierQuotes.negotiateSend')}
        cancelText={t('common.cancel')}
        width={640}
        centered
        destroyOnHidden
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Descriptions size="small" column={2} bordered>
            <Descriptions.Item label={t('sourcingDetail.col.supplier')} span={2}>
              {negSupplierName}
            </Descriptions.Item>
            <Descriptions.Item label={t('sourcingDetail.col.quote')} span={2}>
              {negQuote?.documentNumber ?? '—'}
            </Descriptions.Item>
            <Descriptions.Item
              label={t('sourcingDetail.supplierQuotes.negotiateSelectedItems')}
            >
              {negPayloadLines.length}
            </Descriptions.Item>
            <Descriptions.Item
              label={t('sourcingDetail.supplierQuotes.negotiateTermsSummary')}
            >
              {[
                ...(negPaymentTermId
                  ? [
                      `${t('terms.paymentTerm')}: ${
                        activePaymentTerms.find((x) => x.id === negPaymentTermId)
                          ?.code ?? negPaymentTermId
                      }`,
                    ]
                  : []),
                ...(negLeadDays !== undefined
                  ? [
                      `${t('terms.field.leadTime')}: ${negLeadDays} ${t('terms.leadUnit.day')}`,
                    ]
                  : []),
              ].join(' · ') || t('sourcingDetail.supplierQuotes.negotiateTermsNone')}
            </Descriptions.Item>
            <Descriptions.Item
              label={t('sourcingDetail.supplierQuotes.negotiateCurrentAmount')}
            >
              {money(negSummary.current.toFixed(2), negCurrency)}
            </Descriptions.Item>
            <Descriptions.Item
              label={t('sourcingDetail.supplierQuotes.negotiateTargetAmount')}
            >
              {money(negSummary.target.toFixed(2), negCurrency)}
            </Descriptions.Item>
            <Descriptions.Item
              label={t('sourcingDetail.supplierQuotes.negotiateEstimatedSavings')}
              span={2}
            >
              <Typography.Text type={negSavingsType} strong>
                {money(negSummary.savings.toFixed(2), negCurrency)} (
                {negSummary.savings > 0 ? '+' : ''}
                {negSummary.pct.toFixed(1)}%)
              </Typography.Text>
            </Descriptions.Item>
          </Descriptions>
          <Typography.Text type="secondary">
            {t('sourcingDetail.supplierQuotes.negotiateSavingsNote')}
          </Typography.Text>
        </Space>
      </Modal>
    </>
  );
}
