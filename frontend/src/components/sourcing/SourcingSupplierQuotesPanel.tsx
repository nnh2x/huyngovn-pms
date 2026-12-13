import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  App as AntApp,
  Button,
  Card,
  Checkbox,
  Descriptions,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { useSupplierQuotationsApi } from '../../api/supplier-quotations';
import { useProcurementTermsApi } from '../../api/procurement-terms';
import type { PaymentTerm } from '../../types/procurement-terms';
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
  onError,
  onChanged,
}: Props) {
  const {
    listSupplierQuotationsByEvent,
    buyerDecisionQuotation,
    negotiateSupplierQuotation,
  } = useSupplierQuotationsApi();
  const { message } = AntApp.useApp();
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
  const termsApi = useProcurementTermsApi();
  const [activePaymentTerms, setActivePaymentTerms] = useState<PaymentTerm[]>([]);
  const [negPaymentTermId, setNegPaymentTermId] = useState<string | undefined>(undefined);
  const [negLeadDays, setNegLeadDays] = useState<number | undefined>(undefined);

  useEffect(() => {
    void termsApi.listActivePaymentTerms().then((rows) => {
      setActivePaymentTerms(rows);
    }).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
          label: [fee.code, fee.name].filter(Boolean).join(' · '),
          address: fee.address,
          quantity: fee.quantity,
          currentFeeAmount: fee.feeAmount as string | null,
        }))
      : (line.deliveryLocations ?? []).map((loc) => ({
          id: loc.id,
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
  }

  function toggleNegLine(lineId: string, checked: boolean) {
    setNegChecked((prev) =>
      checked
        ? prev.includes(lineId)
          ? prev
          : [...prev, lineId]
        : prev.filter((id) => id !== lineId),
    );
    if (!checked) {
      setNegUnitPrices((prev) => ({ ...prev, [lineId]: '' }));
      setNegFees((prev) => ({ ...prev, [lineId]: {} }));
    }
  }

  function toggleAllNegLines(checked: boolean) {
    setNegChecked(checked ? (negQuote?.lines ?? []).map((l) => l.sourcingEventLineId) : []);
    if (!checked) {
      setNegUnitPrices({});
      setNegFees({});
    }
  }

  async function confirmNegotiate() {
    if (!negQuote) return;
    // Only ticked items that actually carry a target price/fee are
    // sent down to the supplier.
    const lines = (negQuote.lines ?? [])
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
    const terms = [
      ...(negPaymentTermId
        ? [{ termType: 'payment', fieldKey: 'paymentTerm', proposedValue: negPaymentTermId }]
        : []),
      ...(negLeadDays !== undefined
        ? [{ termType: 'delivery', fieldKey: 'leadTimeDays', proposedValue: negLeadDays }]
        : []),
    ];
    if (!lines.length && !terms.length) {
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
        render: (_, quote) => getSupplierLabel(quote.supplierTenantId),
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
    [getSupplierLabel, locale, money, t],
  );

  const showNotOpened = !loading && !openedAt;

  const targetQuote = target?.quote;

  const allNegChecked =
    !!negQuote?.lines?.length &&
    negQuote.lines.every((l) => negChecked.includes(l.sourcingEventLineId));
  const someNegChecked = negChecked.length > 0 && !allNegChecked;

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
                    getSupplierLabel(row.supplierTenantId),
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
                {getSupplierLabel(targetQuote.supplierTenantId)}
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
        onOk={() => void confirmNegotiate()}
        onCancel={() => setNegQuote(null)}
        confirmLoading={negBusy}
        okText={t('sourcingDetail.supplierQuotes.negotiate')}
        width="80vw"
        centered
        styles={{ body: { maxHeight: '72vh', overflowY: 'auto' } }}
        destroyOnHidden
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <Checkbox
              checked={allNegChecked}
              indeterminate={someNegChecked}
              onChange={(e) => toggleAllNegLines(e.target.checked)}
            >
              {t('sourcingDetail.supplierQuotes.negotiateSelectAll')}
            </Checkbox>
            <Typography.Text type="secondary">
              {`${negChecked.length}/${negQuote?.lines?.length ?? 0}`}
            </Typography.Text>
          </div>

          {(negQuote?.lines ?? []).map((line, index) => {
            const lineId = line.sourcingEventLineId;
            const checked = negChecked.includes(lineId);
            const allocs = allocationsOfNegLine(line);
            const currency = negQuote?.currency ?? 'VND';
            return (
              <div
                key={lineId}
                style={{
                  border: '1px solid #f0f0f0',
                  borderRadius: 8,
                  padding: 12,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 8,
                  }}
                >
                  <Checkbox
                    checked={checked}
                    onChange={(e) => toggleNegLine(lineId, e.target.checked)}
                  >
                    <strong>
                      #{index + 1} {line.description || '—'}
                    </strong>
                  </Checkbox>
                  <Typography.Text type="secondary">
                    {t('common.total')}:{' '}
                    <Typography.Text strong>
                      {money(line.lineTotal, currency)}
                    </Typography.Text>
                  </Typography.Text>
                </div>

                <div
                  style={{
                    marginTop: 8,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <Typography.Text type="secondary">
                    {t('sourcingDetail.col.unitPrice')}:{' '}
                    <Typography.Text strong>
                      {money(line.unitPrice, currency)}
                    </Typography.Text>
                  </Typography.Text>
                  {allocs.map((alloc) => (
                    <Typography.Text key={alloc.id} type="secondary">
                      {alloc.label || '—'}
                      {alloc.address ? ` — ${alloc.address}` : ''} ·{' '}
                      {t('pr.field.deliveryQty')}:{' '}
                      {formatIntQty(alloc.quantity)} ·{' '}
                      {t('pr.field.deliveryCharge')}:{' '}
                      {alloc.currentFeeAmount != null
                        ? money(alloc.currentFeeAmount, currency)
                        : '—'}
                    </Typography.Text>
                  ))}
                </div>

                {checked ? (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns:
                        'repeat(auto-fit, minmax(280px, 1fr))',
                      gap: 16,
                      marginTop: 12,
                    }}
                  >
                    <div>
                      <Typography.Text strong>
                        {t('sourcingDetail.supplierQuotes.targetUnitPrice')}
                      </Typography.Text>
                      <InputNumber
                        min={0}
                        precision={2}
                        step={0.01}
                        formatter={(v) => moneyInputFormatter(v, locale)}
                        parser={(v) => moneyInputParser(v, locale)}
                        value={
                          negUnitPrices[lineId]
                            ? Number(negUnitPrices[lineId]) || undefined
                            : undefined
                        }
                        onChange={(v) =>
                          setNegUnitPrices((prev) => ({
                            ...prev,
                            [lineId]: v?.toString() ?? '',
                          }))
                        }
                        placeholder="0"
                        style={{ width: '100%', marginTop: 8 }}
                        aria-label={`${t('sourcingDetail.supplierQuotes.targetUnitPrice')} #${index + 1}`}
                      />
                    </div>
                    {allocs.map((alloc) => (
                      <div key={alloc.id}>
                        <Typography.Text strong>
                          {t('sourcingDetail.supplierQuotes.targetDeliveryFee')}{' '}
                          — {alloc.label || '—'}
                        </Typography.Text>
                        <InputNumber
                          min={0}
                          precision={2}
                          step={0.01}
                          formatter={(v) => moneyInputFormatter(v, locale)}
                          parser={(v) => moneyInputParser(v, locale)}
                          value={
                            negFees[lineId]?.[alloc.id]
                              ? Number(negFees[lineId][alloc.id]) || undefined
                              : undefined
                          }
                          onChange={(v) =>
                            setNegFees((prev) => ({
                              ...prev,
                              [lineId]: {
                                ...(prev[lineId] ?? {}),
                                [alloc.id]: v?.toString() ?? '',
                              },
                            }))
                          }
                          placeholder="0"
                          style={{ width: '100%', marginTop: 8 }}
                          aria-label={`${t('sourcingDetail.supplierQuotes.targetDeliveryFee')} ${alloc.label}`}
                        />
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}

          <div>
            <Typography.Text strong>{t('terms.negotiationSection')}</Typography.Text>
            <Space wrap style={{ marginTop: 8, display: 'flex' }}>
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                style={{ width: 320 }}
                placeholder={t('terms.paymentTerm')}
                value={negPaymentTermId}
                onChange={(v) => setNegPaymentTermId(v)}
                options={activePaymentTerms.map((x) => ({
                  value: x.id,
                  label: `${x.code} — ${x.name}`,
                }))}
              />
              <InputNumber
                min={0}
                placeholder={t('terms.field.leadTime')}
                value={negLeadDays}
                onChange={(v) => setNegLeadDays(v ?? undefined)}
                style={{ width: 160 }}
              />
            </Space>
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
              style={{ marginTop: 8 }}
            />
          </div>
        </Space>
      </Modal>
    </>
  );
}
