import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert,
  App as AntApp,
  Button,
  Card,
  Descriptions,
  Flex,
  Input,
  Modal,
  Segmented,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { useSourcingEventsApi } from '../../api/sourcing-events';
import { useSupplierQuotationsApi } from '../../api/supplier-quotations';
import { useI18n } from '../../i18n/LocaleProvider';
import { en, type MessageKey } from '../../i18n/messages';
import type {
  AwardRecommendations,
  AwardValidationIssue,
  AwardValidationResult,
  QuotationComparison,
  SourcingAward,
  SourcingAwardAllocation,
  SourcingEventDetail,
  SupplierQuotationDetail,
} from '../../types/sourcing';
import { formatMoney } from '../../utils/format';
import { StatusTag } from '../layout/StatusTag';
import { EnterpriseTable } from '../ui/EnterpriseTable';
import {
  deliveryOptionsOf,
  paymentOptionsOf,
} from '../../types/procurement-terms';

/** Distinct zone colour per index (golden-angle hue walk). */
function zoneColor(index: number) {
  const hue = Math.round((index * 137.508) % 360);
  return {
    bg: `hsl(${hue}, 65%, 93%)`,
    border: `hsl(${hue}, 65%, 42%)`,
    text: `hsl(${hue}, 65%, 30%)`,
  };
}

const REASON_CODES = [
  'better_quality',
  'better_lead_time',
  'better_payment_terms',
  'supplier_reliability',
  'production_capacity',
  'existing_relationship',
  'consolidated_delivery',
  'other',
] as const;

type Strategy = 'single_supplier' | 'item_level';
type SelectionSnapshot = {
  selection: Record<string, string>;
  singleQuoteId: string;
  strategy: Strategy;
};

type Props = {
  token?: string;
  event: SourcingEventDetail;
  comparison: QuotationComparison | null;
  award: SourcingAward | null;
  onUpdated: (award: SourcingAward) => void;
  onError: (message: string) => void;
  onPurchaseOrdersCreated?: () => void;
  getSupplierLabel?: (supplierTenantId?: string | null) => string;
  onClosed?: () => void;
  eventPosCount?: number;
};

/**
 * Award Management Workspace (rfq_supplier.md §7/§10/§11):
 * strategy (single supplier vs per-item) over a working selection that
 * mirrors the backend allocation model, system recommendations with
 * reasons, scenario totals, structured validation, a review-before-
 * approve modal, then PO generation from the approved snapshot and
 * RFQ closure once every allocation is covered by a PO.
 */
export function SourcingAwardPanel({
  event,
  comparison,
  award,
  onUpdated,
  onError,
  onPurchaseOrdersCreated,
  getSupplierLabel,
  onClosed,
  eventPosCount,
}: Props) {
  const {
    upsertSourcingAward,
    approveSourcingAward,
    createPurchaseOrdersFromAward,
    getAwardRecommendations,
    validateSourcingAward,
    closeSourcingEvent,
  } = useSourcingEventsApi();
  const { getSupplierQuotation } = useSupplierQuotationsApi();
  const { message } = AntApp.useApp();
  const { t, locale } = useI18n();

  const [recommendations, setRecommendations] =
    useState<AwardRecommendations | null>(null);
  const [strategy, setStrategy] = useState<Strategy>('item_level');
  const [selection, setSelection] = useState<Record<string, string>>({});
  const [singleQuoteId, setSingleQuoteId] = useState('');
  const [reasonCode, setReasonCode] = useState<string>('better_lead_time');
  const [reasonText, setReasonText] = useState('');
  const [highlightZones, setHighlightZones] = useState(true);
  const [busy, setBusy] = useState<
    'save' | 'approve' | 'po' | 'validate' | 'close' | null
  >(null);
  const [validation, setValidation] = useState<AwardValidationResult | null>(null);
  const [approveOpen, setApproveOpen] = useState(false);
  const [createdPos, setCreatedPos] = useState<
    { id: string; documentNumber: string }[]
  >([]);
  const [history, setHistory] = useState<SelectionSnapshot[]>([]);
  const initializedRef = useRef(false);
  const quoteDetailCache = useRef(new Map<string, SupplierQuotationDetail>());

  const quotes = comparison?.quotations ?? [];
  const canEdit = Boolean(comparison?.quotationsOpenedAt);
  const locked = award?.status === 'approved';
  const frozen = locked || event.status === 'closed' || event.status === 'cancelled';

  const lineById = useMemo(
    () => new Map(event.lines.map((l) => [l.id, l])),
    [event.lines],
  );
  const quoteById = useMemo(
    () => new Map(quotes.map((q) => [q.quotationId, q])),
    [quotes],
  );
  const recByLine = useMemo(
    () =>
      new Map(
        (recommendations?.perItem ?? []).map((p) => [
          p.sourcingEventLineId,
          p,
        ]),
      ),
    [recommendations],
  );

  const cellsByLine = useMemo(() => {
    const map = new Map<string, NonNullable<QuotationComparison['lines']>[number]['cells']>();
    for (const line of comparison?.lines ?? []) map.set(line.sourcingEventLineId, line.cells);
    return map;
  }, [comparison]);

  const cellOf = (eventLineId: string, quotationId: string) =>
    cellsByLine.get(eventLineId)?.find((c) => c.quotationId === quotationId);

  const supplierLabel = (quotationId: string): string => {
    const row = quoteById.get(quotationId);
    if (!row) return `#${quotationId.slice(0, 8)}`;
    const name = getSupplierLabel?.(row.supplierTenantId);
    return name ? `${name}` : row.documentNumber;
  };

  const reasonLabel = (code: string): string => {
    const k = `awardWs.recReason.${code}` as MessageKey;
    return k in en ? t(k) : code.replaceAll('_', ' ');
  };
  const issueLabel = (issue: AwardValidationIssue): string => {
    const k = `awardWs.code.${issue.code}` as MessageKey;
    return k in en ? t(k) : issue.message;
  };

  // ---- Recommendation loading + one-time working-state init ----
  useEffect(() => {
    let cancelled = false;
    getAwardRecommendations(event.id)
      .then((r) => {
        if (!cancelled) setRecommendations(r);
      })
      .catch(() => {
        if (!cancelled) setRecommendations(null);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.id, canEdit]);

  function defaultFromRecs(recs: AwardRecommendations): Partial<SelectionSnapshot> {
    const perItemSelection: Record<string, string> = {};
    for (const p of recs.perItem) {
      if (p.recommendedQuotationId) {
        perItemSelection[p.sourcingEventLineId] = p.recommendedQuotationId;
      }
    }
    const perItemComplete =
      Object.keys(perItemSelection).length === recs.perItem.length &&
      recs.perItem.length > 0;
    const singleRec = recs.singleSupplier.recommendedQuotationId ?? '';
    const perItemTotal = recs.bestPerItemTotalAmount
      ? Number(recs.bestPerItemTotalAmount)
      : Number.POSITIVE_INFINITY;
    const singleTotal = recs.bestSingleTotalAmount
      ? Number(recs.bestSingleTotalAmount)
      : Number.POSITIVE_INFINITY;
    if (perItemComplete && perItemTotal <= singleTotal) {
      return { strategy: 'item_level', selection: perItemSelection };
    }
    if (singleRec) {
      return { strategy: 'single_supplier', singleQuoteId: singleRec };
    }
    if (perItemComplete) {
      return { strategy: 'item_level', selection: perItemSelection };
    }
    return { strategy: 'item_level', selection: perItemSelection };
  }

  useEffect(() => {
    if (initializedRef.current) return;
    if (award && award.allocations.length > 0) {
      initializedRef.current = true;
      const sel: Record<string, string> = {};
      for (const a of award.allocations) {
        sel[a.sourcingEventLineId] = a.supplierQuotationId;
      }
      const distinct = [...new Set(Object.values(sel))];
      const inferred: Strategy =
        award.strategy === 'item_level' || distinct.length > 1
          ? 'item_level'
          : 'single_supplier';
      setStrategy(inferred);
      setSelection(sel);
      if (distinct.length === 1) setSingleQuoteId(distinct[0]);
      return;
    }
    if (recommendations) {
      initializedRef.current = true;
      const d = defaultFromRecs(recommendations);
      if (d.strategy) setStrategy(d.strategy);
      if (d.selection) setSelection(d.selection);
      if (d.singleQuoteId) setSingleQuoteId(d.singleQuoteId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [award, recommendations]);

  function applySelection(next: Partial<SelectionSnapshot>) {
    setHistory((h) => [
      ...h.slice(-19),
      { selection, singleQuoteId, strategy },
    ]);
    if (next.selection) setSelection(next.selection);
    if (next.singleQuoteId != null) setSingleQuoteId(next.singleQuoteId);
    if (next.strategy) setStrategy(next.strategy);
  }

  function undoSelection() {
    const last = history[history.length - 1];
    if (!last) return;
    setHistory((h) => h.slice(0, -1));
    setSelection(last.selection);
    setSingleQuoteId(last.singleQuoteId);
    setStrategy(last.strategy);
  }

  const effectiveSelection = useMemo<Record<string, string>>(() => {
    if (strategy === 'single_supplier') {
      if (!singleQuoteId) return {};
      const out: Record<string, string> = {};
      for (const l of event.lines) out[l.id] = singleQuoteId;
      return out;
    }
    return selection;
  }, [strategy, singleQuoteId, selection, event.lines]);

  const selectedEntries = useMemo(
    () =>
      Object.entries(effectiveSelection).filter(([lineId, qid]) =>
        Boolean(cellOf(lineId, qid)),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [effectiveSelection, cellsByLine],
  );

  const evaluatedOfCell = (
    cell: { lineTotal: string; shippingCost?: string; evaluatedTotalCost?: string } | undefined,
  ): number => {
    if (!cell) return 0;
    if (cell.evaluatedTotalCost != null) return Number(cell.evaluatedTotalCost);
    return Number(cell.lineTotal) + Number(cell.shippingCost ?? 0);
  };

  const shippingOfCell = (
    cell: { shippingCost?: string } | undefined,
  ): number => (cell?.shippingCost ? Number(cell.shippingCost) : 0);

  const selectedTotal = useMemo(
    () =>
      selectedEntries.reduce(
        (sum, [lineId, qid]) => sum + evaluatedOfCell(cellOf(lineId, qid)),
        0,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedEntries, cellsByLine],
  );

  const selectedShippingTotal = useMemo(
    () =>
      selectedEntries.reduce(
        (sum, [lineId, qid]) => sum + shippingOfCell(cellOf(lineId, qid)),
        0,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedEntries, cellsByLine],
  );

  const lockedShippingTotal = useMemo(
    () =>
      (award?.allocations ?? []).reduce(
        (sum, a) => sum + shippingOfCell(cellOf(a.sourcingEventLineId, a.supplierQuotationId)),
        0,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [award, cellsByLine],
  );

  const bestSingleShipping = useMemo(() => {
    const recId = recommendations?.singleSupplier.recommendedQuotationId;
    if (!recId) return null;
    const row = recommendations?.singleSupplier.ranked.find(
      (r) => r.quotationId === recId,
    );
    return row ? Number(row.shippingTotalAmount) : null;
  }, [recommendations]);

  const bestPerItemShipping = useMemo(() => {
    if (!recommendations) return null;
    let sum: number | null = null;
    for (const p of recommendations.perItem) {
      const alt = p.alternatives.find(
        (a) => a.quotationId === p.recommendedQuotationId,
      );
      if (!alt) return null;
      sum = (sum ?? 0) + Number(alt.shippingCost);
    }
    return sum;
  }, [recommendations]);

  const estimatedTotal = Number(event.totalAmount ?? 0) || 0;
  const variance = estimatedTotal - selectedTotal;
  const selectedSupplierCount = new Set(
    selectedEntries.map(([, qid]) => qid),
  ).size;

  const overrideLineIds = useMemo(
    () =>
      selectedEntries
        .filter(([lineId, qid]) => {
          const rec = recByLine.get(lineId);
          return Boolean(rec?.recommendedQuotationId) &&
            rec?.recommendedQuotationId !== qid;
        })
        .map(([lineId]) => lineId),
    [selectedEntries, recByLine],
  );

  const singleCoverageComplete = useMemo(() => {
    if (strategy !== 'single_supplier' || !singleQuoteId) return false;
    return event.lines.every((l) => Boolean(cellOf(l.id, singleQuoteId)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strategy, singleQuoteId, event.lines, cellsByLine]);

  const reasonPayload =
    reasonCode === 'other'
      ? `other: ${reasonText.trim()}`
      : reasonCode;

  async function buildAllocations(): Promise<SourcingAwardAllocation[]> {
    const allocations: SourcingAwardAllocation[] = [];
    for (const line of event.lines) {
      const qid = effectiveSelection[line.id];
      if (!qid) continue;
      let detail = quoteDetailCache.current.get(qid);
      if (!detail) {
        detail = await getSupplierQuotation(qid);
        quoteDetailCache.current.set(qid, detail);
      }
      const qLine = detail.lines.find((l) => l.sourcingEventLineId === line.id);
      if (!qLine) {
        throw new Error(
          `${supplierLabel(qid)}: ${t('awardWs.missingCoverage')}`,
        );
      }
      const awarded = Math.min(Number(line.amount), Number(qLine.lineTotal));
      allocations.push({
        sourcingEventLineId: line.id,
        supplierQuotationId: qid,
        supplierQuotationLineId: qLine.id,
        awardedAmount: awarded.toFixed(2),
        ...(overrideLineIds.includes(line.id)
          ? { selectionReason: reasonPayload }
          : {}),
      });
    }
    return allocations;
  }

  async function saveDraft(): Promise<void> {
    if (selectedEntries.length === 0) {
      onError(t('awardWs.unallocated'));
      return;
    }
    if (strategy === 'single_supplier' && !singleCoverageComplete) {
      onError(t('awardWs.missingCoverage'));
      return;
    }
    if (
      overrideLineIds.length > 0 &&
      reasonCode === 'other' &&
      !reasonText.trim()
    ) {
      onError(t('awardWs.reasonOtherText'));
      return;
    }
    setBusy('save');
    try {
      const allocations = await buildAllocations();
      const next = await upsertSourcingAward(event.id, allocations, {
        strategy,
        recommendationMethod:
          overrideLineIds.length > 0
            ? 'manual'
            : (recommendations?.recommendationMethod ?? 'manual'),
      });
      setValidation(null);
      message.success(t('awardWs.saved'));
      onUpdated(next);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Save award failed');
    } finally {
      setBusy(null);
    }
  }

  async function runValidate(): Promise<AwardValidationResult | null> {
    setBusy('validate');
    try {
      const v = await validateSourcingAward(event.id);
      setValidation(v);
      return v;
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Validation failed');
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function openApprove(): Promise<void> {
    const v = await runValidate();
    if (v) setApproveOpen(true);
  }

  async function approve(): Promise<void> {
    setBusy('approve');
    try {
      const next = await approveSourcingAward(event.id, crypto.randomUUID());
      setApproveOpen(false);
      message.success(t('awardWs.approved'));
      onUpdated(next);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Approve failed');
    } finally {
      setBusy(null);
    }
  }

  async function createPos(): Promise<void> {
    setBusy('po');
    try {
      const res = await createPurchaseOrdersFromAward(event.id, {
        idempotencyKey: crypto.randomUUID(),
      });
      setCreatedPos(
        res.purchaseOrders.map((p) => ({
          id: p.id,
          documentNumber: p.documentNumber,
        })),
      );
      message.success(t('common.createdSuccess'));
      onPurchaseOrdersCreated?.();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Create PO failed');
    } finally {
      setBusy(null);
    }
  }

  async function closeRfq(): Promise<void> {
    setBusy('close');
    try {
      await closeSourcingEvent(event.id);
      message.success(t('awardWs.closed'));
      onClosed?.();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Close RFQ failed');
    } finally {
      setBusy(null);
    }
  }

  function resetToRecommendation() {
    if (!recommendations) return;
    const d = defaultFromRecs(recommendations);
    applySelection({
      strategy: d.strategy,
      selection: d.selection ?? {},
      singleQuoteId: d.singleQuoteId ?? '',
    });
  }

  function clearSelection() {
    applySelection({ selection: {}, singleQuoteId: '' });
  }

  // ---- Saved-allocation zone highlighting (kept from previous panel) ----
  const supplierZoneByQuoteId = useMemo(() => {
    const map = new Map<string, ReturnType<typeof zoneColor>>();
    for (const row of award?.allocations ?? []) {
      if (!map.has(row.supplierQuotationId)) {
        map.set(row.supplierQuotationId, zoneColor(map.size));
      }
    }
    return map;
  }, [award]);

  const locationZones = useMemo(() => {
    const zoneById = new Map<string, ReturnType<typeof zoneColor>>();
    const labelById = new Map<string, string>();
    for (const row of award?.allocations ?? []) {
      const line = lineById.get(row.sourcingEventLineId);
      for (const loc of line?.deliveryLocations ?? []) {
        if (!zoneById.has(loc.id)) {
          zoneById.set(loc.id, zoneColor(zoneById.size));
          labelById.set(
            loc.id,
            [loc.code, loc.name].filter(Boolean).join(' · ') || loc.id.slice(0, 8),
          );
        }
      }
    }
    return { zoneById, labelById };
  }, [award, lineById]);

  const allocationColumns: TableColumnsType<SourcingAward['allocations'][number]> =
    useMemo(
      () => [
        {
          title: t('awardWs.lineItem'),
          dataIndex: 'sourcingEventLineId',
          key: 'eventLine',
          render: (id: string) => {
            const line = lineById.get(id);
            return line ? `#${line.lineNumber ?? ''} — ${line.description ?? ''}`.replace('— ', '— ').trim() : `#${id.slice(0, 8)}`;
          },
        },
        {
          title: t('sourcingDetail.col.quote'),
          dataIndex: 'supplierQuotationId',
          key: 'quote',
          width: 220,
          render: (id: string) => {
            const zone = highlightZones ? supplierZoneByQuoteId.get(id) : undefined;
            return (
              <span>
                {zone ? (
                  <span
                    style={{
                      display: 'inline-block',
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      backgroundColor: zone.border,
                      marginRight: 8,
                    }}
                  />
                ) : null}
                {supplierLabel(id)}
                {quoteById.get(id)?.documentNumber
                  ? ` · ${quoteById.get(id)?.documentNumber}`
                  : ''}
              </span>
            );
          },
        },
        {
          title: t('sourcingAward.deliveryPoints'),
          key: 'deliveryPoints',
          width: 300,
          render: (_: unknown, row: SourcingAward['allocations'][number]) => {
            const line = lineById.get(row.sourcingEventLineId);
            const locs = line?.deliveryLocations ?? [];
            if (!locs.length) return '—';
            return (
              <Space wrap size={4}>
                {locs.map((loc) => {
                  const zone = highlightZones
                    ? locationZones.zoneById.get(loc.id)
                    : undefined;
                  return (
                    <Tag
                      key={loc.id}
                      style={
                        zone
                          ? {
                              backgroundColor: zone.bg,
                              color: zone.text,
                              borderColor: zone.border,
                            }
                          : undefined
                      }
                    >
                      <Tooltip
                        title={
                          [loc.name, loc.address].filter(Boolean).join(' — ') ||
                          loc.code ||
                          loc.id
                        }
                      >
                        <span>{loc.code ?? loc.name ?? `#${loc.id.slice(0, 8)}`}</span>
                      </Tooltip>
                    </Tag>
                  );
                })}
              </Space>
            );
          },
        },
        {
          title: t('awardWs.shipping'),
          key: 'shipping',
          align: 'right',
          width: 160,
          render: (_: unknown, row: SourcingAward['allocations'][number]) => {
            const cell = cellOf(row.sourcingEventLineId, row.supplierQuotationId);
            if (!cell) return '—';
            return formatMoney(
              cell.shippingCost ?? '0.00',
              quoteById.get(row.supplierQuotationId)?.currency ?? 'VND',
              locale,
            );
          },
        },
        {
          title: t('awardWs.awardTotal'),
          dataIndex: 'awardedAmount',
          key: 'awarded',
          align: 'right',
          width: 170,
          render: (v: string) => formatMoney(v, 'VND', locale),
        },
      ],
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [lineById, quoteById, locale, highlightZones, supplierZoneByQuoteId, locationZones, t, cellsByLine],
    );

  const workingColumns: TableColumnsType<SourcingEventDetail['lines'][number]> = useMemo(
    () => [
      {
        title: t('awardWs.lineItem'),
        key: 'item',
        width: 260,
        render: (_, line, idx) => (
          <Space direction="vertical" size={0}>
            <Typography.Text strong>{`#${idx + 1}`}</Typography.Text>
            {line.description ? (
              <Typography.Text type="secondary">{line.description}</Typography.Text>
            ) : null}
          </Space>
        ),
      },
      {
        title: t('awardWs.recommended'),
        key: 'recommended',
        width: 280,
        render: (_, line) => {
          const rec = recByLine.get(line.id);
          if (!rec) return '—';
          if (rec.tiedQuotationIds.length > 0) {
            return (
              <Tag color="warning">
                {t('awardWs.tied')} ({rec.tiedQuotationIds.length})
              </Tag>
            );
          }
          if (!rec.recommendedQuotationId)
            return rec.blockingReasons.length ? (
              <Tag color="red">{rec.blockingReasons.join(', ')}</Tag>
            ) : (
              '—'
            );
          const alt = rec.alternatives.find(
            (a) => a.quotationId === rec.recommendedQuotationId,
          );
          return (
            <Space direction="vertical" size={2}>
              <span>
                {supplierLabel(rec.recommendedQuotationId)}
                {alt ? ` · ${formatMoney(alt.evaluatedTotalCost, quoteById.get(alt.quotationId)?.currency ?? 'VND', locale)}` : ''}
              </span>
              {alt && Number(alt.shippingCost) > 0 ? (
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {t('awardWs.shipping')}:{' '}
                  {formatMoney(alt.shippingCost, quoteById.get(alt.quotationId)?.currency ?? 'VND', locale)}
                </Typography.Text>
              ) : null}
              <Space wrap size={4}>
                {rec.reasons.map((r) => (
                  <Tag key={r} color="green">
                    {reasonLabel(r)}
                  </Tag>
                ))}
              </Space>
            </Space>
          );
        },
      },
      {
        title: t('awardWs.selectSupplier'),
        key: 'select',
        width: 340,
        render: (_, line) => {
          const qid = effectiveSelection[line.id];
          const rec = recByLine.get(line.id);
          const cell = qid ? cellOf(line.id, qid) : undefined;
          if (strategy === 'single_supplier') {
            return (
              <Space wrap size={4}>
                <Typography.Text>
                  {qid ? supplierLabel(qid) : t('awardWs.unallocated')}
                </Typography.Text>
                {cell ? (
                  <Typography.Text type="secondary">
                    {formatMoney(evaluatedOfCell(cell).toFixed(2), quoteById.get(qid)?.currency ?? 'VND', locale)}
                    {shippingOfCell(cell) > 0 ? (
                      <Typography.Text type="secondary">
                        {' '}
                        · {t('awardWs.shipping')}:{' '}
                        {formatMoney(cell.shippingCost ?? '0', quoteById.get(qid)?.currency ?? 'VND', locale)}
                      </Typography.Text>
                    ) : null}
                  </Typography.Text>
                ) : qid ? (
                  <Tag color="red">{t('awardWs.missingCoverage')}</Tag>
                ) : null}
              </Space>
            );
          }
          return (
            <Select
              style={{ width: '100%' }}
              value={qid || undefined}
              placeholder={t('awardWs.selectSupplier')}
              onChange={(v: string) =>
                applySelection({
                  selection: { ...selection, [line.id]: v },
                })
              }
              options={(cellsByLine.get(line.id) ?? []).map((c) => {
                const a = rec?.alternatives.find(
                  (x) => x.quotationId === c.quotationId,
                );
                const isRec = rec?.recommendedQuotationId === c.quotationId;
                return {
                  value: c.quotationId,
                  disabled: a != null && !a.eligible,
                  label: `${supplierLabel(c.quotationId)} · ${quoteById.get(c.quotationId)?.documentNumber ?? ''} · ${formatMoney(evaluatedOfCell(c).toFixed(2), quoteById.get(c.quotationId)?.currency ?? 'VND', locale)}${shippingOfCell(c) > 0 ? ` · ${t('awardWs.shipping')} ${formatMoney(c.shippingCost ?? '0', quoteById.get(c.quotationId)?.currency ?? 'VND', locale)}` : ''}${isRec ? ' ★' : ''}`,
                };
              })}
            />
          );
        },
      },
      {
        title: t('awardWs.awardTotal'),
        key: 'amount',
        align: 'right',
        width: 170,
        render: (_, line) => {
          const qid = effectiveSelection[line.id];
          const cell = qid ? cellOf(line.id, qid) : undefined;
          if (!cell) return '—';
          const currency =
            quoteById.get(qid)?.currency ?? 'VND';
          const shipping = shippingOfCell(cell);
          return (
            <Space direction="vertical" size={0} align="end">
              <Typography.Text strong>
                {formatMoney(
                  evaluatedOfCell(cell).toFixed(2),
                  currency,
                  locale,
                )}
              </Typography.Text>
              {shipping > 0 ? (
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {t('awardWs.itemsAmount')}{' '}
                  {formatMoney(cell.lineTotal, currency, locale)} +{' '}
                  {t('awardWs.shipping')}{' '}
                  {formatMoney(cell.shippingCost ?? '0', currency, locale)}
                </Typography.Text>
              ) : null}
            </Space>
          );
        },
      },
      {
        title: t('awardWs.selected'),
        key: 'state',
        width: 150,
        render: (_, line) => {
          const qid = effectiveSelection[line.id];
          if (!qid) return <Tag>{t('awardWs.unallocated')}</Tag>;
          const rec = recByLine.get(line.id);
          if (rec?.recommendedQuotationId === qid)
            return <Tag color="green">{t('awardWs.recommended')}</Tag>;
          if (rec?.tiedQuotationIds.includes(qid))
            return <Tag color="warning">{t('awardWs.tied')}</Tag>;
          if (rec?.recommendedQuotationId)
            return <Tag color="orange">{t('awardWs.overrideReason')}</Tag>;
          return <Tag color="blue">{t('awardWs.selected')}</Tag>;
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, locale, recByLine, effectiveSelection, strategy, cellsByLine, quoteById, selection],
  );

  const poPreviewGroups = useMemo(() => {
    const map = new Map<
      string,
      { count: number; total: number; shipping: number }
    >();
    for (const a of award?.allocations ?? []) {
      const cur = map.get(a.supplierQuotationId) ?? {
        count: 0,
        total: 0,
        shipping: 0,
      };
      cur.count += 1;
      cur.total += Number(a.awardedAmount) || 0;
      cur.shipping += shippingOfCell(
        cellOf(a.sourcingEventLineId, a.supplierQuotationId),
      );
      map.set(a.supplierQuotationId, cur);
    }
    return [...map.entries()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [award, cellsByLine]);

  const summaryCards = [
    { label: t('awardWs.estimated'), value: formatMoney(event.totalAmount ?? '0', 'VND', locale) },
    {
      label: locked ? t('awardWs.awardTotal') : t('awardWs.scenarioCurrent'),
      value: formatMoney(
        locked
          ? (award?.totalAwardedAmount ?? '0')
          : selectedTotal.toFixed(2),
        'VND',
        locale,
      ),
    },
    {
      label: t('awardWs.shippingTotal'),
      value: formatMoney(
        (locked ? lockedShippingTotal : selectedShippingTotal).toFixed(2),
        'VND',
        locale,
      ),
    },
    {
      label: t('awardWs.variance'),
      value: formatMoney(
        (locked
          ? estimatedTotal - Number(award?.totalAwardedAmount ?? 0)
          : variance
        ).toFixed(2),
        'VND',
        locale,
      ),
    },
    {
      label: t('awardWs.itemsAwarded'),
      value: `${locked ? (award?.allocations.length ?? 0) : selectedEntries.length}/${event.lines.length}`,
    },
    {
      label: t('awardWs.suppliersSelected'),
      value: String(
        locked
          ? new Set((award?.allocations ?? []).map((a) => a.supplierQuotationId)).size
          : selectedSupplierCount,
      ),
    },
    {
      label: t('awardWs.expectedPos'),
      value: String(
        locked ? poPreviewGroups.length : recommendations?.expectedPurchaseOrdersBestPerItem ?? selectedSupplierCount,
      ),
    },
  ];

  const renderIssues = (issues: AwardValidationIssue[], kind: 'blocking' | 'warning') =>
    issues.length ? (
      <Alert
        type={kind === 'blocking' ? 'error' : 'warning'}
        showIcon
        style={{ marginTop: 8 }}
        message={
          <span>
            <strong>
              {kind === 'blocking' ? t('awardWs.blockingIssues') : t('awardWs.warnings')}
            </strong>
            <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
              {issues.map((issue, i) => (
                <li key={`${issue.code}-${i}`}>
                  {issueLabel(issue)}
                  {issue.sourcingEventLineId
                    ? ` (#${(event.lines.findIndex((l) => l.id === issue.sourcingEventLineId) + 1) || issue.sourcingEventLineId.slice(0, 6)})`
                    : ''}
                  {issue.supplierQuotationId
                    ? ` · ${supplierLabel(issue.supplierQuotationId)}`
                    : ''}
                </li>
              ))}
            </ul>
          </span>
        }
      />
    ) : null;

  const singleOptions = useMemo(
    () =>
      (recommendations?.singleSupplier.ranked ?? quotes).map((q) => {
        const qid = 'quotationId' in q ? q.quotationId : '';
        const row = quoteById.get(qid);
        const ranked = 'totalEvaluatedCost' in q ? q : null;
        const isRec =
          recommendations?.singleSupplier.recommendedQuotationId === qid;
        return {
          value: qid,
          disabled: ranked ? !ranked.fullCoverage || !ranked.eligible : false,
          label: `${supplierLabel(qid)} · ${row?.documentNumber ?? ''} · ${formatMoney(ranked?.totalEvaluatedCost ?? row?.totalAmount ?? '0', row?.currency ?? 'VND', locale)}${ranked && Number(ranked.shippingTotalAmount) > 0 ? ` · ${t('awardWs.shipping')} ${formatMoney(ranked.shippingTotalAmount, row?.currency ?? 'VND', locale)}` : ''}${isRec ? ' ★' : ''}`,
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [recommendations, quotes, quoteById, locale],
  );

  const hasPos = createdPos.length > 0 || (eventPosCount ?? 0) > 0;
  const showClose =
    locked && hasPos && event.status !== 'closed';

  return (
    <Card variant="borderless">
      {!canEdit ? (
        <Typography.Text type="secondary">
          {t('sourcingDetail.quotesNotOpened')}
        </Typography.Text>
      ) : null}

      {event.status === 'closed' ? (
        <Alert
          type="success"
          showIcon
          message={t('sourcingDetail.next.closed')}
          style={{ marginBottom: 12 }}
        />
      ) : null}

      {award?.status ? (
        <Typography.Paragraph>
          <StatusTag status={award.status} />{' '}
          {award.totalAwardedAmount
            ? `${t('awardWs.awardTotal')}: ${formatMoney(award.totalAwardedAmount, 'VND', locale)}`
            : null}
          {award.strategy ? <Tag>{award.strategy.replaceAll('_', ' ')}</Tag> : null}
          {award.recommendationMethod ? (
            <Tag color="blue">
              {reasonLabel(award.recommendationMethod)}
            </Tag>
          ) : null}
        </Typography.Paragraph>
      ) : (
        <Typography.Text type="secondary">No award draft yet.</Typography.Text>
      )}

      <Flex wrap gap="small" style={{ margin: '12px 0' }}>
        {summaryCards.map((c) => (
          <Card key={c.label} size="small" variant="borderless" style={{ minWidth: 170 }}>
            <Space direction="vertical" size={2}>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {c.label}
              </Typography.Text>
              <Typography.Text strong>{c.value}</Typography.Text>
            </Space>
          </Card>
        ))}
      </Flex>

      {canEdit && !frozen ? (
        <>
          <Flex wrap gap="middle" align="flex-end" style={{ marginBottom: 12 }}>
            <FormItem label={t('awardWs.strategy')}>
              <Segmented
                value={strategy}
                onChange={(v) => {
                  const next = v as Strategy;
                  if (next === 'single_supplier') {
                    applySelection({
                      strategy: next,
                      singleQuoteId:
                        singleQuoteId ||
                        recommendations?.singleSupplier
                          .recommendedQuotationId ||
                        '',
                    });
                  } else {
                    const sel: Record<string, string> = {};
                    for (const p of recommendations?.perItem ?? []) {
                      if (p.recommendedQuotationId)
                        sel[p.sourcingEventLineId] = p.recommendedQuotationId;
                    }
                    applySelection({
                      strategy: next,
                      selection:
                        Object.keys(selection).length > 0 ? selection : sel,
                    });
                  }
                }}
                options={[
                  { label: t('awardWs.strategySingle'), value: 'single_supplier' },
                  { label: t('awardWs.strategyItem'), value: 'item_level' },
                ]}
              />
            </FormItem>
            {strategy === 'single_supplier' ? (
              <FormItem label={t('awardWs.singleSupplier')}>
                <Select
                  style={{ minWidth: 320 }}
                  value={singleQuoteId || undefined}
                  placeholder={t('awardWs.selectSupplier')}
                  onChange={(v: string) => applySelection({ singleQuoteId: v })}
                  options={singleOptions}
                />
              </FormItem>
            ) : null}
            <Space wrap>
              <Button onClick={resetToRecommendation} disabled={!recommendations}>
                {t('awardWs.resetRecommendation')}
              </Button>
              <Button onClick={clearSelection}>{t('awardWs.clearSelection')}</Button>
              <Button onClick={undoSelection} disabled={history.length === 0}>
                {t('awardWs.undo')}
              </Button>
            </Space>
          </Flex>
          <Typography.Paragraph type="secondary" style={{ marginTop: -4 }}>
            {strategy === 'single_supplier'
              ? t('awardWs.strategySingleDesc')
              : t('awardWs.strategyItemDesc')}
            {strategy === 'single_supplier' && singleQuoteId && !singleCoverageComplete
              ? ` ${t('awardWs.missingCoverage')}`
              : ''}
          </Typography.Paragraph>

          <Card title={t('awardWs.scenarios')} size="small" variant="borderless" style={{ marginBottom: 12 }}>
            <Flex wrap gap="small">
              <Space size="small">
                <Typography.Text>{t('awardWs.scenarioBestSingle')}:</Typography.Text>
                <Typography.Text strong>
                  {recommendations?.bestSingleTotalAmount
                    ? formatMoney(recommendations.bestSingleTotalAmount, 'VND', locale)
                    : '—'}
                </Typography.Text>
                {bestSingleShipping != null && bestSingleShipping > 0 ? (
                  <Typography.Text type="secondary">
                    {t('awardWs.shipping')}:{' '}
                    {formatMoney(bestSingleShipping.toFixed(2), 'VND', locale)}
                  </Typography.Text>
                ) : null}
                <Button
                  size="small"
                  disabled={!recommendations?.singleSupplier.recommendedQuotationId}
                  onClick={() =>
                    applySelection({
                      strategy: 'single_supplier',
                      singleQuoteId:
                        recommendations?.singleSupplier
                          .recommendedQuotationId ?? '',
                    })
                  }
                >
                  {t('awardWs.applyScenario')}
                </Button>
              </Space>
              <Space size="small">
                <Typography.Text>{t('awardWs.scenarioBestPerItem')}:</Typography.Text>
                <Typography.Text strong>
                  {recommendations?.bestPerItemTotalAmount
                    ? formatMoney(recommendations.bestPerItemTotalAmount, 'VND', locale)
                    : '—'}
                </Typography.Text>
                {bestPerItemShipping != null && bestPerItemShipping > 0 ? (
                  <Typography.Text type="secondary">
                    {t('awardWs.shipping')}:{' '}
                    {formatMoney(bestPerItemShipping.toFixed(2), 'VND', locale)}
                  </Typography.Text>
                ) : null}
                <Button
                  size="small"
                  disabled={!recommendations?.bestPerItemTotalAmount}
                  onClick={() => {
                    const sel: Record<string, string> = {};
                    for (const p of recommendations?.perItem ?? []) {
                      if (p.recommendedQuotationId)
                        sel[p.sourcingEventLineId] = p.recommendedQuotationId;
                    }
                    applySelection({ strategy: 'item_level', selection: sel });
                  }}
                >
                  {t('awardWs.applyScenario')}
                </Button>
              </Space>
              <Space size="small">
                <Typography.Text>{t('awardWs.scenarioCurrent')}:</Typography.Text>
                <Typography.Text strong>
                  {selectedEntries.length
                    ? formatMoney(selectedTotal.toFixed(2), 'VND', locale)
                    : '—'}
                </Typography.Text>
                {selectedShippingTotal > 0 ? (
                  <Typography.Text type="secondary">
                    {t('awardWs.shipping')}:{' '}
                    {formatMoney(selectedShippingTotal.toFixed(2), 'VND', locale)}
                  </Typography.Text>
                ) : null}
              </Space>
            </Flex>
            {recommendations?.warnings.includes('CURRENCY_NOT_COMPARABLE') ? (
              <Alert
                type="warning"
                showIcon
                style={{ marginTop: 8 }}
                message={t('awardWs.code.CURRENCY_NOT_COMPARABLE')}
              />
            ) : null}
          </Card>

          <Table
            rowKey="id"
            size="small"
            pagination={false}
            scroll={{ x: 'max-content' }}
            columns={workingColumns}
            dataSource={event.lines}
          />

          {overrideLineIds.length > 0 ? (
            <Flex wrap gap="small" align="flex-end" style={{ marginTop: 12 }}>
              <FormItem label={t('awardWs.overrideReason')}>
                <Select
                  style={{ minWidth: 260 }}
                  value={reasonCode}
                  onChange={setReasonCode}
                  options={REASON_CODES.map((code) => ({
                    value: code,
                    label: t(`awardWs.reason.${code}` as MessageKey),
                  }))}
                />
              </FormItem>
              {reasonCode === 'other' ? (
                <Input
                  style={{ width: 320 }}
                  placeholder={t('awardWs.reasonOtherText')}
                  value={reasonText}
                  onChange={(e) => setReasonText(e.target.value)}
                />
              ) : null}
            </Flex>
          ) : null}

          <Flex wrap gap="small" style={{ marginTop: 16 }}>
            <Button
              type="primary"
              loading={busy === 'save'}
              disabled={busy != null}
              onClick={() => void saveDraft()}
            >
              {t('awardWs.saveDraft')}
            </Button>
            <Button
              loading={busy === 'validate'}
              disabled={busy != null}
              onClick={() => void runValidate()}
            >
              {t('awardWs.validate')}
            </Button>
            <Button
              type="default"
              disabled={
                busy != null ||
                !award?.allocations?.length ||
                award.status === 'approved'
              }
              onClick={() => void openApprove()}
            >
              {t('awardWs.approve')}
            </Button>
          </Flex>
        </>
      ) : null}

      {validation ? (
        <div style={{ marginTop: 12 }}>
          {validation.blockingIssues.length === 0 ? (
            <Alert type="success" showIcon message={t('awardWs.validOk')} />
          ) : null}
          {renderIssues(validation.blockingIssues, 'blocking')}
          {renderIssues(validation.warnings, 'warning')}
        </div>
      ) : null}

      {award && award.allocations.length > 0 ? (
        <>
          <Flex
            justify="space-between"
            align="center"
            wrap
            gap="small"
            style={{ margin: '16px 0 8px' }}
          >
            <span>
              {highlightZones ? (
                <Space wrap size={4}>
                  {[...supplierZoneByQuoteId.entries()].map(([qid, zone]) => (
                    <Tag
                      key={qid}
                      style={{
                        backgroundColor: zone.bg,
                        color: zone.text,
                        borderColor: zone.border,
                      }}
                    >
                      {quoteById.get(qid)?.documentNumber ?? `#${qid.slice(0, 8)}`}
                    </Tag>
                  ))}
                  {[...locationZones.zoneById.entries()].map(([locId, zone]) => (
                    <Tag
                      key={locId}
                      style={{
                        backgroundColor: zone.bg,
                        color: zone.text,
                        borderColor: zone.border,
                      }}
                    >
                      {locationZones.labelById.get(locId) ?? locId.slice(0, 8)}
                    </Tag>
                  ))}
                </Space>
              ) : null}
            </span>
            <Space size="small" align="center">
              <Typography.Text>{t('sourcingAward.highlightZones')}</Typography.Text>
              <Switch
                checked={highlightZones}
                onChange={setHighlightZones}
                aria-label={t('sourcingAward.highlightZones')}
              />
            </Space>
          </Flex>
          <EnterpriseTable
            columns={allocationColumns}
            dataSource={award.allocations.map((row, i) => ({
              ...row,
              key: `${row.sourcingEventLineId}-${i}`,
            }))}
            onRow={(row: SourcingAward['allocations'][number]) => {
              const zone = highlightZones
                ? supplierZoneByQuoteId.get(row.supplierQuotationId)
                : undefined;
              return zone
                ? {
                    style: {
                      backgroundColor: zone.bg,
                      boxShadow: `inset 4px 0 0 ${zone.border}`,
                    },
                  }
                : {};
            }}
            pagination={false}
            size="small"
          />
        </>
      ) : null}

      {locked && createdPos.length === 0 ? (
        <Card title={t('awardWs.poPreview')} size="small" variant="borderless" style={{ marginTop: 12 }}>
          <Space direction="vertical" size={4} style={{ width: '100%' }}>
            {poPreviewGroups.map(([qid, g]) => (
              <Flex key={qid} justify="space-between">
                <span>
                  {supplierLabel(qid)} · {g.count} {t('awardWs.items')}
                  {g.shipping > 0 ? (
                    <Typography.Text type="secondary">
                      {' '}
                      · {t('awardWs.shipping')}:{' '}
                      {formatMoney(g.shipping.toFixed(2), 'VND', locale)}
                    </Typography.Text>
                  ) : null}
                </span>
                <Typography.Text strong>
                  {formatMoney(g.total.toFixed(2), 'VND', locale)}
                </Typography.Text>
              </Flex>
            ))}
          </Space>
        </Card>
      ) : null}

      {locked ? (
        <Flex wrap gap="small" style={{ marginTop: 16 }}>
          {createdPos.length === 0 && !hasPos ? (
            <Button
              type="primary"
              disabled={busy != null}
              loading={busy === 'po'}
              onClick={() => void createPos()}
            >
              {t('awardWs.createPos')}
            </Button>
          ) : null}
          {showClose ? (
            <Button
              type="primary"
              disabled={busy != null}
              loading={busy === 'close'}
              onClick={() => void closeRfq()}
            >
              {t('awardWs.closeRfq')}
            </Button>
          ) : null}
        </Flex>
      ) : null}

      {createdPos.length > 0 ? (
        <Flex vertical gap="small" style={{ marginTop: 12 }}>
          {createdPos.map((po) => (
            <Link key={po.id} to={`/buyer/purchase-orders/${po.id}`}>
              {po.documentNumber}
            </Link>
          ))}
        </Flex>
      ) : null}

      <Modal
        title={t('awardWs.approveTitle')}
        open={approveOpen}
        onCancel={() => setApproveOpen(false)}
        width={760}
        footer={[
          <Button key="cancel" onClick={() => setApproveOpen(false)}>
            {t('awardWs.cancel')}
          </Button>,
          <Button
            key="ok"
            type="primary"
            loading={busy === 'approve'}
            disabled={(validation?.blockingIssues.length ?? 0) > 0}
            onClick={() => void approve()}
          >
            {t('awardWs.confirmApprove')}
          </Button>,
        ]}
      >
        <Descriptions column={2} size="small" bordered>
          <Descriptions.Item label={t('awardWs.strategy')}>
            {(award?.strategy ?? strategy).replaceAll('_', ' ')}
          </Descriptions.Item>
          <Descriptions.Item label={t('awardWs.itemsAwarded')}>
            {award?.allocations.length ?? 0}/{event.lines.length}
          </Descriptions.Item>
          <Descriptions.Item label={t('awardWs.suppliersSelected')}>
            {new Set((award?.allocations ?? []).map((a) => a.supplierQuotationId)).size}
          </Descriptions.Item>
          <Descriptions.Item label={t('awardWs.expectedPos')}>
            {validation?.expectedPurchaseOrderCount ?? poPreviewGroups.length}
          </Descriptions.Item>
          <Descriptions.Item label={t('awardWs.estimated')}>
            {formatMoney(event.totalAmount ?? '0', 'VND', locale)}
          </Descriptions.Item>
          <Descriptions.Item label={t('awardWs.awardTotal')}>
            {formatMoney(award?.totalAwardedAmount ?? '0', 'VND', locale)}
          </Descriptions.Item>
          <Descriptions.Item label={t('terms.paymentTerm')}>
            {paymentOptionsOf(event.paymentTermsSnapshot)
              .map((o) => o.code)
              .join(', ') || '—'}
          </Descriptions.Item>
          <Descriptions.Item label={t('terms.deliveryTerm')}>
            {deliveryOptionsOf(event.deliveryTermsSnapshot)
              .map((o) => o.code)
              .join(', ') || '—'}
          </Descriptions.Item>
        </Descriptions>
        <Alert
          type="warning"
          showIcon
          style={{ marginTop: 12 }}
          message={t('awardWs.approveWarning')}
        />
        {validation ? (
          <>
            {validation.blockingIssues.length === 0 ? (
              <Alert
                type="success"
                showIcon
                style={{ marginTop: 12 }}
                message={t('awardWs.validOk')}
              />
            ) : null}
            {renderIssues(validation.blockingIssues, 'blocking')}
            {renderIssues(validation.warnings, 'warning')}
          </>
        ) : null}
      </Modal>
    </Card>
  );
}

function FormItem({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <Typography.Text
        type="secondary"
        style={{ display: 'block', fontSize: 12, marginBottom: 4 }}
      >
        {label}
      </Typography.Text>
      {children}
    </div>
  );
}
