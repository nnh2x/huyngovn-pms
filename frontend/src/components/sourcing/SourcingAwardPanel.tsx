import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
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
} from "antd";
import type { TableColumnsType } from "antd";
import {
  BankOutlined,
  ContainerOutlined,
  DollarOutlined,
  FileDoneOutlined,
  MoneyCollectOutlined,
  ProfileOutlined,
  ShoppingCartOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import { useSourcingEventsApi } from "../../api/sourcing-events";
import type { PurchaseOrderGenerationPreview } from "../../api/sourcing-events";
import { useSupplierQuotationsApi } from "../../api/supplier-quotations";
import { useI18n } from "../../i18n/LocaleProvider";
import { en, type MessageKey } from "../../i18n/messages";
import type {
  AwardRecommendations,
  AwardValidationIssue,
  AwardValidationResult,
  QuotationComparison,
  SourcingAward,
  SourcingAwardAllocation,
  SourcingEventDetail,
  SupplierQuotationDetail,
} from "../../types/sourcing";
import { formatDate, formatMoney, formatQuantity } from "../../utils/format";
import type { PurchaseOrderListItem } from "../../types/purchase-order";
import { StatusTag } from "../layout/StatusTag";
import {
  EnterpriseTable,
  type EnterpriseColumnsType,
} from "../ui/EnterpriseTable";
import {
  deliveryOptionsOf,
  paymentOptionsOf,
} from "../../types/procurement-terms";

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
  "better_quality",
  "better_lead_time",
  "better_payment_terms",
  "supplier_reliability",
  "production_capacity",
  "existing_relationship",
  "consolidated_delivery",
  "other",
] as const;

type Strategy = "single_supplier" | "item_level";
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
  /** Actual POs generated from this event (listForEvent detail mapping). */
  eventPos?: PurchaseOrderListItem[];
  /** Enriched per-line labels from the detail page (item code/name or PR line description). */
  lineLabels?: Record<string, string>;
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
  eventPos,
  lineLabels,
}: Props) {
  const {
    upsertSourcingAward,
    approveSourcingAward,
    createPurchaseOrdersFromAward,
    getPurchaseOrderGenerationPreview,
    getAwardRecommendations,
    validateSourcingAward,
    closeSourcingEvent,
  } = useSourcingEventsApi();
  const { getSupplierQuotation } = useSupplierQuotationsApi();
  const { message } = AntApp.useApp();
  const { t, locale } = useI18n();

  const [recommendations, setRecommendations] =
    useState<AwardRecommendations | null>(null);
  const [strategy, setStrategy] = useState<Strategy>("item_level");
  const [selection, setSelection] = useState<Record<string, string>>({});
  const [singleQuoteId, setSingleQuoteId] = useState("");
  const [reasonCode, setReasonCode] = useState<string>("better_lead_time");
  const [reasonText, setReasonText] = useState("");
  const [highlightZones, setHighlightZones] = useState(true);
  const [busy, setBusy] = useState<
    "save" | "approve" | "po" | "validate" | "close" | null
  >(null);
  const [validation, setValidation] = useState<AwardValidationResult | null>(
    null,
  );
  const [approveOpen, setApproveOpen] = useState(false);
  const [createdPos, setCreatedPos] = useState<PurchaseOrderListItem[]>([]);
  const [poPreview, setPoPreview] =
    useState<PurchaseOrderGenerationPreview | null>(null);
  const [poPreviewOpen, setPoPreviewOpen] = useState(false);
  const [history, setHistory] = useState<SelectionSnapshot[]>([]);
  const [sortMode, setSortMode] = useState<"total" | "score" | "lead">("total");
  const [eligibleOnly, setEligibleOnly] = useState(false);
  const initializedRef = useRef(false);
  const quoteDetailCache = useRef(new Map<string, SupplierQuotationDetail>());

  const quotes = comparison?.quotations ?? [];
  const canEdit = Boolean(comparison?.quotationsOpenedAt);
  const locked = award?.status === "approved";
  const frozen =
    locked || event.status === "closed" || event.status === "cancelled";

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
        (recommendations?.perItem ?? []).map((p) => [p.sourcingEventLineId, p]),
      ),
    [recommendations],
  );

  const cellsByLine = useMemo(() => {
    const map = new Map<
      string,
      NonNullable<QuotationComparison["lines"]>[number]["cells"]
    >();
    for (const line of comparison?.lines ?? [])
      map.set(line.sourcingEventLineId, line.cells);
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
    return k in en ? t(k) : code.replaceAll("_", " ");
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

  function defaultFromRecs(
    recs: AwardRecommendations,
  ): Partial<SelectionSnapshot> {
    const perItemSelection: Record<string, string> = {};
    for (const p of recs.perItem) {
      if (p.recommendedQuotationId) {
        perItemSelection[p.sourcingEventLineId] = p.recommendedQuotationId;
      }
    }
    const perItemComplete =
      Object.keys(perItemSelection).length === recs.perItem.length &&
      recs.perItem.length > 0;
    const singleRec = recs.singleSupplier.recommendedQuotationId ?? "";
    const perItemTotal = recs.bestPerItemTotalAmount
      ? Number(recs.bestPerItemTotalAmount)
      : Number.POSITIVE_INFINITY;
    const singleTotal = recs.bestSingleTotalAmount
      ? Number(recs.bestSingleTotalAmount)
      : Number.POSITIVE_INFINITY;
    if (perItemComplete && perItemTotal <= singleTotal) {
      return { strategy: "item_level", selection: perItemSelection };
    }
    if (singleRec) {
      return { strategy: "single_supplier", singleQuoteId: singleRec };
    }
    if (perItemComplete) {
      return { strategy: "item_level", selection: perItemSelection };
    }
    return { strategy: "item_level", selection: perItemSelection };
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
        award.strategy === "item_level" || distinct.length > 1
          ? "item_level"
          : "single_supplier";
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
    if (strategy === "single_supplier") {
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
    cell:
      | {
          lineTotal: string;
          shippingCost?: string;
          evaluatedTotalCost?: string;
        }
      | undefined,
  ): number => {
    if (!cell) return 0;
    if (cell.evaluatedTotalCost != null) return Number(cell.evaluatedTotalCost);
    return Number(cell.lineTotal) + Number(cell.shippingCost ?? 0);
  };

  const shippingOfCell = (
    cell: { shippingCost?: string } | undefined,
  ): number => (cell?.shippingCost ? Number(cell.shippingCost) : 0);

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
        (sum, a) =>
          sum +
          shippingOfCell(cellOf(a.sourcingEventLineId, a.supplierQuotationId)),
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
  const selectedSupplierCount = new Set(selectedEntries.map(([, qid]) => qid))
    .size;

  // Awarded goods basis — exactly what Save Draft sends to the backend
  // and what purchase orders will total (per line: the lower of the RFQ
  // line amount and the quoted line total; shipping stays separate).
  // Savings compare this against the estimate on the same basis.
  const awardedGoodsWorking = useMemo(
    () =>
      selectedEntries.reduce((sum, [lineId, qid]) => {
        const cell = cellOf(lineId, qid);
        if (!cell) return sum;
        const lineAmount = Number(
          lineById.get(lineId)?.amount ?? cell.lineTotal,
        );
        return sum + Math.min(lineAmount, Number(cell.lineTotal));
      }, 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedEntries, cellsByLine, lineById],
  );

  const awardedGoodsValue = locked
    ? Number(award?.totalAwardedAmount ?? 0)
    : awardedGoodsWorking;
  const savings = estimatedTotal - awardedGoodsValue;
  const savingsPct =
    estimatedTotal > 0 ? (savings / estimatedTotal) * 100 : null;

  // Dirty tracking vs the saved draft (strategy + allocation map), used
  // by the sticky footer status and the unsaved-changes page guard.
  const savedKey = useMemo(() => {
    const entries = (award?.allocations ?? [])
      .map((a) => [a.sourcingEventLineId, a.supplierQuotationId] as const)
      .sort((x, y) => x[0].localeCompare(y[0]));
    const distinct = new Set(entries.map(([, qid]) => qid)).size;
    const effectiveStrategy =
      award?.strategy ??
      (entries.length === 0
        ? null
        : distinct > 1
          ? "item_level"
          : "single_supplier");
    return JSON.stringify({ s: effectiveStrategy, e: entries });
  }, [award]);
  const workingKey = JSON.stringify({
    s: strategy,
    e: Object.entries(effectiveSelection).sort((x, y) =>
      x[0].localeCompare(y[0]),
    ),
  });
  const isDirty = locked
    ? false
    : award
      ? workingKey !== savedKey
      : history.length > 0;

  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  const overrideLineIds = useMemo(
    () =>
      selectedEntries
        .filter(([lineId, qid]) => {
          const rec = recByLine.get(lineId);
          return (
            Boolean(rec?.recommendedQuotationId) &&
            rec?.recommendedQuotationId !== qid
          );
        })
        .map(([lineId]) => lineId),
    [selectedEntries, recByLine],
  );

  const singleCoverageComplete = useMemo(() => {
    if (strategy !== "single_supplier" || !singleQuoteId) return false;
    return event.lines.every((l) => Boolean(cellOf(l.id, singleQuoteId)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strategy, singleQuoteId, event.lines, cellsByLine]);

  const reasonPayload =
    reasonCode === "other" ? `other: ${reasonText.trim()}` : reasonCode;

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
          `${supplierLabel(qid)}: ${t("awardWs.missingCoverage")}`,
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
      onError(t("awardWs.unallocated"));
      return;
    }
    if (strategy === "single_supplier" && !singleCoverageComplete) {
      onError(t("awardWs.missingCoverage"));
      return;
    }
    if (
      overrideLineIds.length > 0 &&
      reasonCode === "other" &&
      !reasonText.trim()
    ) {
      onError(t("awardWs.reasonOtherText"));
      return;
    }
    setBusy("save");
    try {
      const allocations = await buildAllocations();
      const next = await upsertSourcingAward(event.id, allocations, {
        strategy,
        recommendationMethod:
          overrideLineIds.length > 0
            ? "manual"
            : (recommendations?.recommendationMethod ?? "manual"),
      });
      setValidation(null);
      message.success(t("awardWs.saved"));
      onUpdated(next);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Save award failed");
    } finally {
      setBusy(null);
    }
  }

  async function runValidate(): Promise<AwardValidationResult | null> {
    setBusy("validate");
    try {
      const v = await validateSourcingAward(event.id);
      setValidation(v);
      return v;
    } catch (err) {
      onError(err instanceof Error ? err.message : "Validation failed");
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
    setBusy("approve");
    try {
      const next = await approveSourcingAward(event.id, crypto.randomUUID());
      setApproveOpen(false);
      message.success(t("awardWs.approved"));
      onUpdated(next);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Approve failed");
    } finally {
      setBusy(null);
    }
  }

  async function createPos(): Promise<void> {
    if (!poPreview) return;
    setBusy("po");
    try {
      const res = await createPurchaseOrdersFromAward(event.id, {
        idempotencyKey: crypto.randomUUID(),
        awardVersion: poPreview.awardVersion,
        previewToken: poPreview.previewToken,
      });
      setPoPreviewOpen(false);
      setCreatedPos(res.purchaseOrders);
      message.success(t("common.createdSuccess"));
      onPurchaseOrdersCreated?.();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Create PO failed");
    } finally {
      setBusy(null);
    }
  }

  async function openPoPreview(): Promise<void> {
    setBusy("po");
    try {
      setPoPreview(await getPurchaseOrderGenerationPreview(event.id));
      setPoPreviewOpen(true);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Preview failed");
    } finally {
      setBusy(null);
    }
  }

  async function closeRfq(): Promise<void> {
    setBusy("close");
    try {
      await closeSourcingEvent(event.id);
      message.success(t("awardWs.closed"));
      onClosed?.();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Close RFQ failed");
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
      singleQuoteId: d.singleQuoteId ?? "",
    });
  }

  function clearSelection() {
    applySelection({ selection: {}, singleQuoteId: "" });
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
            [loc.code, loc.name].filter(Boolean).join(" · ") ||
              loc.id.slice(0, 8),
          );
        }
      }
    }
    return { zoneById, labelById };
  }, [award, lineById]);

  const allocationColumns: TableColumnsType<
    SourcingAward["allocations"][number]
  > = useMemo(
    () => [
      {
        title: t("awardWs.lineItem"),
        dataIndex: "sourcingEventLineId",
        key: "eventLine",
        render: (id: string) => {
          const label = lineLabels?.[id];
          if (label) return <Typography.Text strong>{label}</Typography.Text>;
          const line = lineById.get(id);
          if (line?.description)
            return `#${line.lineNumber ?? ""} — ${line.description}`;
          return `#${id.slice(0, 8)}`;
        },
      },
      {
        title: t("sourcingDetail.col.quote"),
        dataIndex: "supplierQuotationId",
        key: "quote",
        width: 220,
        render: (id: string) => {
          const zone = highlightZones
            ? supplierZoneByQuoteId.get(id)
            : undefined;
          return (
            <span>
              {zone ? (
                <span
                  style={{
                    display: "inline-block",
                    width: 10,
                    height: 10,
                    borderRadius: "50%",
                    backgroundColor: zone.border,
                    marginRight: 8,
                  }}
                />
              ) : null}
              {supplierLabel(id)}
              {quoteById.get(id)?.documentNumber
                ? ` · ${quoteById.get(id)?.documentNumber}`
                : ""}
            </span>
          );
        },
      },
      {
        title: t("sourcingAward.deliveryPoints"),
        key: "deliveryPoints",
        width: 300,
        render: (_: unknown, row: SourcingAward["allocations"][number]) => {
          const line = lineById.get(row.sourcingEventLineId);
          const locs = line?.deliveryLocations ?? [];
          if (!locs.length) return "—";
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
                        [loc.name, loc.address].filter(Boolean).join(" — ") ||
                        loc.code ||
                        loc.id
                      }
                    >
                      <span>
                        {loc.code ?? loc.name ?? `#${loc.id.slice(0, 8)}`}
                      </span>
                    </Tooltip>
                  </Tag>
                );
              })}
            </Space>
          );
        },
      },
      {
        title: t("awardWs.shipping"),
        key: "shipping",
        align: "right",
        width: 160,
        render: (_: unknown, row: SourcingAward["allocations"][number]) => {
          const cell = cellOf(row.sourcingEventLineId, row.supplierQuotationId);
          if (!cell) return "—";
          return formatMoney(
            cell.shippingCost ?? "0.00",
            quoteById.get(row.supplierQuotationId)?.currency ?? "VND",
            locale,
          );
        },
      },
      {
        title: t("awardWs.awardTotal"),
        dataIndex: "awardedAmount",
        key: "awarded",
        align: "right",
        width: 170,
        render: (v: string) => formatMoney(v, "VND", locale),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      lineById,
      quoteById,
      locale,
      highlightZones,
      supplierZoneByQuoteId,
      locationZones,
      t,
      cellsByLine,
      lineLabels,
    ],
  );

  const workingColumns: EnterpriseColumnsType<
    SourcingEventDetail["lines"][number]
  > = useMemo(
    () => [
      {
        title: t("awardWs.groupItem"),
        children: [
          {
            title: t("awardWs.lineItem"),
            key: "item",
            width: 220,
            fixed: "left",
            required: true,
            render: (_, line, idx) => (
              <Space direction="vertical" size={0}>
                <Typography.Text strong>
                  {lineLabels?.[line.id] ?? `#${idx + 1}`}
                </Typography.Text>
                {line.description &&
                lineLabels?.[line.id] &&
                line.description !== lineLabels[line.id] ? (
                  <Typography.Text type="secondary">
                    {line.description}
                  </Typography.Text>
                ) : null}
              </Space>
            ),
          },
          {
            title: t("awardWs.requiredQty"),
            key: "reqQty",
            width: 110,
            align: "right",
            render: (_, line) => {
              const qid =
                effectiveSelection[line.id] ??
                recByLine.get(line.id)?.recommendedQuotationId;
              const cell = qid ? cellOf(line.id, qid) : undefined;
              return cell?.quantity ?? "—";
            },
          },
        ],
      },
      {
        title: t("awardWs.groupSupplier"),
        children: [
          {
            title: t("awardWs.recommended"),
            key: "recommended",
            width: 260,
            render: (_, line) => {
              const rec = recByLine.get(line.id);
              if (!rec) return "—";
              if (rec.tiedQuotationIds.length > 0) {
                return (
                  <Tag color="warning">
                    {t("awardWs.tied")} ({rec.tiedQuotationIds.length})
                  </Tag>
                );
              }
              if (!rec.recommendedQuotationId)
                return rec.blockingReasons.length ? (
                  <Tag color="red">{rec.blockingReasons.join(", ")}</Tag>
                ) : (
                  "—"
                );
              const alt = rec.alternatives.find(
                (a) => a.quotationId === rec.recommendedQuotationId,
              );
              return (
                <Space direction="vertical" size={2}>
                  <span>
                    {supplierLabel(rec.recommendedQuotationId)}
                    {alt
                      ? ` · ${formatMoney(alt.evaluatedTotalCost, quoteById.get(alt.quotationId)?.currency ?? "VND", locale)}`
                      : ""}
                  </span>
                  {alt && Number(alt.shippingCost) > 0 ? (
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {t("awardWs.shipping")}:{" "}
                      {formatMoney(
                        alt.shippingCost,
                        quoteById.get(alt.quotationId)?.currency ?? "VND",
                        locale,
                      )}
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
            title: t("awardWs.selectSupplier"),
            key: "select",
            width: 300,
            render: (_, line) => {
              const qid = effectiveSelection[line.id];
              const rec = recByLine.get(line.id);
              const cell = qid ? cellOf(line.id, qid) : undefined;
              if (strategy === "single_supplier") {
                return (
                  <Space wrap size={4}>
                    <Typography.Text>
                      {qid ? supplierLabel(qid) : t("awardWs.unallocated")}
                    </Typography.Text>
                    {cell ? (
                      <Typography.Text type="secondary">
                        {formatMoney(
                          evaluatedOfCell(cell).toFixed(2),
                          quoteById.get(qid)?.currency ?? "VND",
                          locale,
                        )}
                        {shippingOfCell(cell) > 0 ? (
                          <Typography.Text type="secondary">
                            {" "}
                            · {t("awardWs.shipping")}:{" "}
                            {formatMoney(
                              cell.shippingCost ?? "0",
                              quoteById.get(qid)?.currency ?? "VND",
                              locale,
                            )}
                          </Typography.Text>
                        ) : null}
                      </Typography.Text>
                    ) : qid ? (
                      <Tag color="red">{t("awardWs.missingCoverage")}</Tag>
                    ) : null}
                  </Space>
                );
              }
              const optionCells = (cellsByLine.get(line.id) ?? [])
                .filter((c) => {
                  if (!eligibleOnly) return true;
                  const a = rec?.alternatives.find(
                    (x) => x.quotationId === c.quotationId,
                  );
                  return a == null || a.eligible;
                })
                .sort((x, y) => {
                  const altX = rec?.alternatives.find(
                    (a) => a.quotationId === x.quotationId,
                  );
                  const altY = rec?.alternatives.find(
                    (a) => a.quotationId === y.quotationId,
                  );
                  if (sortMode === "score") {
                    const byScore =
                      Number(altY?.weightedTotal ?? -1) -
                      Number(altX?.weightedTotal ?? -1);
                    if (byScore !== 0) return byScore;
                  }
                  if (sortMode === "lead") {
                    const byLead =
                      (quoteById.get(x.quotationId)?.leadTimeDays ??
                        Number.MAX_SAFE_INTEGER) -
                      (quoteById.get(y.quotationId)?.leadTimeDays ??
                        Number.MAX_SAFE_INTEGER);
                    if (byLead !== 0) return byLead;
                  }
                  return evaluatedOfCell(x) - evaluatedOfCell(y);
                });
              return (
                <Select
                  style={{ width: "100%" }}
                  value={qid || undefined}
                  placeholder={t("awardWs.selectSupplier")}
                  showSearch
                  optionFilterProp="label"
                  onChange={(v: string) =>
                    applySelection({
                      selection: { ...selection, [line.id]: v },
                    })
                  }
                  optionRender={(props) => {
                    const oqid = String(props.value);
                    const ocell = cellOf(line.id, oqid);
                    const oalt = rec?.alternatives.find(
                      (a) => a.quotationId === oqid,
                    );
                    const orow = quoteById.get(oqid);
                    const currency = orow?.currency ?? "VND";
                    const isRec = rec?.recommendedQuotationId === oqid;
                    return (
                      <Space direction="vertical" size={0}>
                        <Space wrap size={4}>
                          <Typography.Text strong>
                            {supplierLabel(oqid)}
                          </Typography.Text>
                          {isRec ? (
                            <Tag color="green">{t("awardWs.recommended")}</Tag>
                          ) : null}
                          {oalt && !oalt.eligible ? (
                            <Tag color="red">{t("awardWs.failed")}</Tag>
                          ) : null}
                        </Space>
                        <Typography.Text
                          type="secondary"
                          style={{ fontSize: 12 }}
                        >
                          {orow?.documentNumber ?? ""} ·{" "}
                          {t("awardWs.unitPrice")}:{" "}
                          {ocell
                            ? formatMoney(ocell.unitPrice, currency, locale)
                            : "—"}{" "}
                          · {t("awardWs.goodsAmount")}:{" "}
                          {ocell
                            ? formatMoney(ocell.lineTotal, currency, locale)
                            : "—"}
                        </Typography.Text>
                        <Typography.Text
                          type="secondary"
                          style={{ fontSize: 12 }}
                        >
                          {t("awardWs.shipping")}:{" "}
                          {formatMoney(
                            ocell?.shippingCost ?? "0",
                            currency,
                            locale,
                          )}{" "}
                          · {t("awardWs.totalAwardValue")}:{" "}
                          {ocell
                            ? formatMoney(
                                evaluatedOfCell(ocell).toFixed(2),
                                currency,
                                locale,
                              )
                            : "—"}
                          {orow?.weightedTotal != null
                            ? ` · ${t("awardWs.evaluationScore")} ${orow.weightedTotal}`
                            : ""}
                          {orow?.priceRank != null
                            ? ` · #${orow.priceRank}`
                            : ""}
                        </Typography.Text>
                      </Space>
                    );
                  }}
                  options={optionCells.map((c) => {
                    const a = rec?.alternatives.find(
                      (x) => x.quotationId === c.quotationId,
                    );
                    const isRec = rec?.recommendedQuotationId === c.quotationId;
                    return {
                      value: c.quotationId,
                      disabled: a != null && !a.eligible,
                      label: `${supplierLabel(c.quotationId)} · ${quoteById.get(c.quotationId)?.documentNumber ?? ""} · ${formatMoney(evaluatedOfCell(c).toFixed(2), quoteById.get(c.quotationId)?.currency ?? "VND", locale)}${shippingOfCell(c) > 0 ? ` · ${t("awardWs.shipping")} ${formatMoney(c.shippingCost ?? "0", quoteById.get(c.quotationId)?.currency ?? "VND", locale)}` : ""}${isRec ? " ★" : ""}`,
                    };
                  })}
                />
              );
            },
          },
          {
            title: t("awardWs.evaluationScore"),
            key: "scoreRank",
            width: 150,
            render: (_, line) => {
              const qid = effectiveSelection[line.id];
              const row = qid ? quoteById.get(qid) : undefined;
              if (!row) return "—";
              return (
                <Space wrap size={4}>
                  {row.priceRank != null ? <Tag>#{row.priceRank}</Tag> : null}
                  {row.weightedTotal != null ? (
                    <Tag color="blue">{row.weightedTotal}</Tag>
                  ) : null}
                  {row.priceRank == null && row.weightedTotal == null
                    ? "—"
                    : null}
                </Space>
              );
            },
          },
          {
            title: t("awardWs.scenarioEligible"),
            key: "eligibility",
            width: 130,
            render: (_, line) => {
              const qid = effectiveSelection[line.id];
              if (!qid) return "—";
              const alt = recByLine
                .get(line.id)
                ?.alternatives.find((a) => a.quotationId === qid);
              if (alt && !alt.eligible)
                return <Tag color="red">{t("awardWs.failed")}</Tag>;
              return <Tag color="green">{t("awardWs.scenarioEligible")}</Tag>;
            },
          },
        ],
      },
      {
        title: t("awardWs.groupGoods"),
        children: [
          {
            title: t("awardWs.unitPrice"),
            key: "unitPrice",
            width: 130,
            align: "right",
            render: (_, line) => {
              const qid = effectiveSelection[line.id];
              const cell = qid ? cellOf(line.id, qid) : undefined;
              return cell
                ? formatMoney(
                    cell.unitPrice,
                    quoteById.get(qid)?.currency ?? "VND",
                    locale,
                  )
                : "—";
            },
          },
          {
            title: t("awardWs.quantity"),
            key: "qty",
            width: 90,
            align: "right",
            render: (_, line) => {
              const qid = effectiveSelection[line.id];
              const cell = qid ? cellOf(line.id, qid) : undefined;
              return cell?.quantity ?? "—";
            },
          },
          {
            title: t("awardWs.goodsAmount"),
            key: "goodsAmount",
            width: 150,
            align: "right",
            render: (_, line) => {
              const qid = effectiveSelection[line.id];
              const cell = qid ? cellOf(line.id, qid) : undefined;
              return cell
                ? formatMoney(
                    cell.lineTotal,
                    quoteById.get(qid)?.currency ?? "VND",
                    locale,
                  )
                : "—";
            },
          },
        ],
      },
      {
        title: t("awardWs.groupShipping"),
        children: [
          {
            title: t("awardWs.deliveryPoint"),
            key: "deliveryPoints",
            width: 170,
            render: (_, line) => {
              const locs = line.deliveryLocations ?? [];
              if (!locs.length)
                return <Typography.Text type="secondary">—</Typography.Text>;
              const text = locs
                .map((l) => l.code ?? l.name ?? l.id.slice(0, 8))
                .join(", ");
              return (
                <Tooltip
                  title={locs
                    .map(
                      (l) =>
                        [l.name, l.address].filter(Boolean).join(" — ") ||
                        l.code ||
                        l.id,
                    )
                    .join("\n")}
                >
                  <Typography.Text>{text}</Typography.Text>
                </Tooltip>
              );
            },
          },
          {
            title: t("awardWs.shipping"),
            key: "shippingCost",
            width: 140,
            align: "right",
            render: (_, line) => {
              const qid = effectiveSelection[line.id];
              const cell = qid ? cellOf(line.id, qid) : undefined;
              if (!cell) return "—";
              return formatMoney(
                cell.shippingCost ?? "0.00",
                quoteById.get(qid)?.currency ?? "VND",
                locale,
              );
            },
          },
        ],
      },
      {
        title: t("awardWs.groupResult"),
        children: [
          {
            title: t("awardWs.totalAwardValue"),
            key: "amount",
            width: 170,
            align: "right",
            render: (_, line) => {
              const qid = effectiveSelection[line.id];
              const cell = qid ? cellOf(line.id, qid) : undefined;
              if (!cell) return "—";
              const currency = quoteById.get(qid)?.currency ?? "VND";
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
                      {t("awardWs.itemsAmount")}{" "}
                      {formatMoney(cell.lineTotal, currency, locale)} +{" "}
                      {t("awardWs.shipping")}{" "}
                      {formatMoney(cell.shippingCost ?? "0", currency, locale)}
                    </Typography.Text>
                  ) : null}
                </Space>
              );
            },
          },
          {
            title: t("awardWs.validationStatus"),
            key: "rowValidation",
            width: 140,
            render: (_, line) => {
              const qid = effectiveSelection[line.id];
              if (!qid) return <Tag color="red">{t("awardWs.failed")}</Tag>;
              const alt = recByLine
                .get(line.id)
                ?.alternatives.find((a) => a.quotationId === qid);
              if (alt && !alt.eligible)
                return <Tag color="red">{t("awardWs.failed")}</Tag>;
              if (overrideLineIds.includes(line.id))
                return <Tag color="warning">{t("awardWs.overrideReason")}</Tag>;
              return <Tag color="green">{t("awardWs.passed")}</Tag>;
            },
          },
          {
            title: t("common.actions"),
            key: "rowActions",
            width: 80,
            fixed: "right",
            required: true,
            render: (_, line) =>
              strategy === "item_level" && effectiveSelection[line.id] ? (
                <Button
                  size="small"
                  type="text"
                  danger
                  aria-label={t("awardWs.clearSelection")}
                  title={t("awardWs.clearSelection")}
                  onClick={() => {
                    const nextSel = { ...selection };
                    delete nextSel[line.id];
                    applySelection({ selection: nextSel });
                  }}
                >
                  ×
                </Button>
              ) : null,
          },
        ],
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      t,
      locale,
      recByLine,
      effectiveSelection,
      strategy,
      cellsByLine,
      quoteById,
      selection,
      sortMode,
      eligibleOnly,
      overrideLineIds,
      lineLabels,
    ],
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

  const bestSingleGoods = useMemo(() => {
    const total = recommendations?.bestSingleTotalAmount;
    return total != null && bestSingleShipping != null
      ? Number(total) - bestSingleShipping
      : null;
  }, [recommendations, bestSingleShipping]);

  const bestPerItemGoods = useMemo(() => {
    const total = recommendations?.bestPerItemTotalAmount;
    return total != null && bestPerItemShipping != null
      ? Number(total) - bestPerItemShipping
      : null;
  }, [recommendations, bestPerItemShipping]);

  const bestSingleScore = useMemo(() => {
    const recId = recommendations?.singleSupplier.recommendedQuotationId;
    if (!recId) return null;
    return (
      recommendations?.singleSupplier.ranked.find(
        (r) => r.quotationId === recId,
      )?.weightedTotal ?? null
    );
  }, [recommendations]);

  const bestPerItemSupplierCount = useMemo(() => {
    if (!recommendations) return 0;
    return new Set(
      recommendations.perItem
        .map(
          (p) =>
            p.alternatives.find(
              (a) => a.quotationId === p.recommendedQuotationId,
            )?.supplierTenantId,
        )
        .filter(Boolean),
    ).size;
  }, [recommendations]);

  // Per-supplier allocation summary source entries: the approved
  // snapshot when locked, otherwise the working selection.
  const supplierSummaryGroups = useMemo(() => {
    type Entry = {
      lineId: string;
      goods: number;
      shipping: number;
      qty: number;
    };
    const entries: Array<Entry & { qid: string }> = locked
      ? (award?.allocations ?? []).map((a) => {
          const cell = cellOf(a.sourcingEventLineId, a.supplierQuotationId);
          return {
            lineId: a.sourcingEventLineId,
            qid: a.supplierQuotationId,
            goods: Number(a.awardedAmount) || 0,
            shipping: shippingOfCell(cell),
            qty: Number(cell?.quantity ?? 0),
          };
        })
      : selectedEntries.map(([lineId, qid]) => {
          const cell = cellOf(lineId, qid);
          const lineAmount = Number(
            lineById.get(lineId)?.amount ?? cell?.lineTotal ?? 0,
          );
          return {
            lineId,
            qid,
            goods: cell ? Math.min(lineAmount, Number(cell.lineTotal)) : 0,
            shipping: shippingOfCell(cell),
            qty: Number(cell?.quantity ?? 0),
          };
        });
    const map = new Map<string, Array<Entry & { qid: string }>>();
    for (const e of entries) {
      const bucket = map.get(e.qid) ?? [];
      bucket.push(e);
      map.set(e.qid, bucket);
    }
    return [...map.entries()].map(([qid, lines]) => ({
      qid,
      lines,
      goods: lines.reduce((s, l) => s + l.goods, 0),
      shipping: lines.reduce((s, l) => s + l.shipping, 0),
      qty: lines.reduce((s, l) => s + l.qty, 0),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked, award, selectedEntries, cellsByLine, lineById]);

  const shippingValue = locked ? lockedShippingTotal : selectedShippingTotal;
  const totalAwardValue = awardedGoodsValue + shippingValue;
  const stateLabel = locked
    ? t("awardWs.stateApproved")
    : !award
      ? t("awardWs.stateSelection")
      : isDirty
        ? t("awardWs.stateUnsaved")
        : t("awardWs.stateDraftSaved");
  const stateColor = locked
    ? "green"
    : isDirty
      ? "orange"
      : award
        ? "blue"
        : "default";

  const summaryCards = [
    {
      group: "financial" as const,
      label: t("awardWs.estimated"),
      value: formatMoney(event.totalAmount ?? "0", "VND", locale),
      icon: <DollarOutlined />,
    },
    {
      group: "financial" as const,
      label: t("awardWs.goodsValue"),
      value: formatMoney(awardedGoodsValue.toFixed(2), "VND", locale),
      icon: <ShoppingCartOutlined />,
    },
    {
      group: "financial" as const,
      label: t("awardWs.shippingTotal"),
      value: formatMoney(shippingValue.toFixed(2), "VND", locale),
      icon: <ContainerOutlined />,
    },
    {
      group: "financial" as const,
      label: t("awardWs.totalAwardValue"),
      value: formatMoney(totalAwardValue.toFixed(2), "VND", locale),
      icon: <MoneyCollectOutlined />,
    },
    {
      group: "financial" as const,
      label: t("awardWs.savings"),
      value: formatMoney(savings.toFixed(2), "VND", locale),
      sub: savingsPct != null ? `${savingsPct.toFixed(1)}%` : undefined,
      icon: <BankOutlined />,
    },
    {
      group: "award" as const,
      label: t("awardWs.itemsAwarded"),
      value: `${locked ? (award?.allocations.length ?? 0) : selectedEntries.length}/${event.lines.length}`,
      icon: <ProfileOutlined />,
    },
    {
      group: "award" as const,
      label: t("awardWs.suppliersSelected"),
      value: String(
        locked
          ? new Set(
              (award?.allocations ?? []).map((a) => a.supplierQuotationId),
            ).size
          : selectedSupplierCount,
      ),
      icon: <TeamOutlined />,
    },
    {
      group: "award" as const,
      label: t("awardWs.deliveryLocationsCount"),
      value: String(
        new Set(
          event.lines.flatMap((l) =>
            (l.deliveryLocations ?? []).map((loc) => loc.id),
          ),
        ).size,
      ),
      icon: <ContainerOutlined />,
    },
    {
      group: "award" as const,
      label: t("awardWs.expectedPos"),
      value: String(
        locked
          ? poPreviewGroups.length
          : (recommendations?.expectedPurchaseOrdersBestPerItem ??
              selectedSupplierCount),
      ),
      icon: <FileDoneOutlined />,
    },
  ];

  const renderIssues = (
    issues: AwardValidationIssue[],
    kind: "blocking" | "warning",
  ) =>
    issues.length ? (
      <Alert
        type={kind === "blocking" ? "error" : "warning"}
        showIcon
        style={{ marginTop: 8 }}
        message={
          <span>
            <strong>
              {kind === "blocking"
                ? t("awardWs.blockingIssues")
                : t("awardWs.warnings")}
            </strong>
            <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
              {issues.map((issue, i) => (
                <li key={`${issue.code}-${i}`}>
                  {issueLabel(issue)}
                  {issue.sourcingEventLineId
                    ? ` (#${event.lines.findIndex((l) => l.id === issue.sourcingEventLineId) + 1 || issue.sourcingEventLineId.slice(0, 6)})`
                    : ""}
                  {issue.supplierQuotationId
                    ? ` · ${supplierLabel(issue.supplierQuotationId)}`
                    : ""}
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
        const qid = "quotationId" in q ? q.quotationId : "";
        const row = quoteById.get(qid);
        const ranked = "totalEvaluatedCost" in q ? q : null;
        const isRec =
          recommendations?.singleSupplier.recommendedQuotationId === qid;
        return {
          value: qid,
          disabled: ranked ? !ranked.fullCoverage || !ranked.eligible : false,
          label: `${supplierLabel(qid)} · ${row?.documentNumber ?? ""} · ${formatMoney(ranked?.totalEvaluatedCost ?? row?.totalAmount ?? "0", row?.currency ?? "VND", locale)}${ranked && Number(ranked.shippingTotalAmount) > 0 ? ` · ${t("awardWs.shipping")} ${formatMoney(ranked.shippingTotalAmount, row?.currency ?? "VND", locale)}` : ""}${isRec ? " ★" : ""}`,
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [recommendations, quotes, quoteById, locale],
  );

  const relatedPos = eventPos && eventPos.length > 0 ? eventPos : createdPos;
  const hasPos = relatedPos.length > 0 || (eventPosCount ?? 0) > 0;
  const showClose = locked && hasPos && event.status !== "closed";

  return (
    <Card variant="borderless">
      {!canEdit ? (
        <Typography.Text type="secondary">
          {t("sourcingDetail.quotesNotOpened")}
        </Typography.Text>
      ) : null}

      {/* {event.status === "closed" ? (
        <Alert
          type="success"
          showIcon
          message={t("sourcingDetail.next.closed")}
          style={{ marginBottom: 12 }}
        />
      ) : null} */}

      {award?.status ? (
        <Typography.Paragraph>
          <StatusTag status={award.status} />{" "}
          {award.totalAwardedAmount
            ? `${t("awardWs.goodsValue")}: ${formatMoney(award.totalAwardedAmount, "VND", locale)}`
            : null}
          {award.strategy ? (
            <Tag>{award.strategy.replaceAll("_", " ")}</Tag>
          ) : null}
          {award.recommendationMethod ? (
            <Tag color="blue">{reasonLabel(award.recommendationMethod)}</Tag>
          ) : null}
        </Typography.Paragraph>
      ) : (
        <Typography.Text type="secondary">No award draft yet.</Typography.Text>
      )}

      <Flex align="center" gap="small" style={{ marginTop: 8 }} wrap>
        <Tag color={stateColor}>{stateLabel}</Tag>
        {locked && award?.documentNumber ? (
          <Typography.Text type="secondary">
            {t("awardWs.snapshotInfo")}: <strong>{award.documentNumber}</strong>
            {award.approvedAt
              ? ` · ${t("awardWs.approvedAt")}: ${formatDate(award.approvedAt, locale, true)}`
              : ""}
            {award.approvedByName
              ? ` · ${t("awardWs.approvedBy")}: ${award.approvedByName}`
              : ""}
          </Typography.Text>
        ) : null}
      </Flex>
      <div className="award-dashboard-grid">
        {summaryCards.map((c) => (
          <Card key={c.label} size="small" variant="borderless">
            <Flex gap="small" align="flex-start">
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 32,
                  height: 32,
                  borderRadius: 8,
                  flex: "0 0 auto",
                  background: "var(--color-bg-elevated, #f5f5f5)",
                  border: "1px solid var(--color-border)",
                  color: "var(--color-primary)",
                  fontSize: 16,
                }}
              >
                {c.icon}
              </span>
              <Space direction="vertical" size={0}>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {c.label}
                </Typography.Text>
                <Typography.Text strong>{c.value}</Typography.Text>
                {c.sub ? (
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {c.sub}
                  </Typography.Text>
                ) : null}
              </Space>
            </Flex>
          </Card>
        ))}
      </div>
      {estimatedTotal > 0 && awardedGoodsValue > estimatedTotal ? (
        <Alert
          type="warning"
          showIcon
          message={t("awardWs.estimateExceeded")}
          style={{ marginBottom: 12 }}
        />
      ) : null}

      {canEdit && !frozen ? (
        <>
          <Flex wrap gap="middle" align="flex-end" style={{ marginBottom: 12 }}>
            <FormItem label={t("awardWs.strategy")}>
              <Segmented
                value={strategy}
                onChange={(v) => {
                  const next = v as Strategy;
                  if (next === "single_supplier") {
                    applySelection({
                      strategy: next,
                      singleQuoteId:
                        singleQuoteId ||
                        recommendations?.singleSupplier
                          .recommendedQuotationId ||
                        "",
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
                  {
                    label: t("awardWs.strategySingle"),
                    value: "single_supplier",
                  },
                  { label: t("awardWs.strategyItem"), value: "item_level" },
                ]}
              />
            </FormItem>
            {strategy === "single_supplier" ? (
              <FormItem label={t("awardWs.singleSupplier")}>
                <Select
                  style={{ minWidth: 320 }}
                  value={singleQuoteId || undefined}
                  placeholder={t("awardWs.selectSupplier")}
                  onChange={(v: string) => applySelection({ singleQuoteId: v })}
                  options={singleOptions}
                />
              </FormItem>
            ) : null}
            <Space wrap>
              <Button
                onClick={resetToRecommendation}
                disabled={!recommendations}
              >
                {t("awardWs.resetRecommendation")}
              </Button>
              <Button onClick={clearSelection}>
                {t("awardWs.clearSelection")}
              </Button>
              <Button onClick={undoSelection} disabled={history.length === 0}>
                {t("awardWs.undo")}
              </Button>
            </Space>
          </Flex>
          <Typography.Paragraph type="secondary" style={{ marginTop: -4 }}>
            {strategy === "single_supplier"
              ? t("awardWs.strategySingleDesc")
              : t("awardWs.strategyItemDesc")}
            {strategy === "single_supplier" &&
            singleQuoteId &&
            !singleCoverageComplete
              ? ` ${t("awardWs.missingCoverage")}`
              : ""}
          </Typography.Paragraph>

          <Card
            title={t("awardWs.scenarios")}
            size="small"
            variant="borderless"
            style={{ marginBottom: 12 }}
          >
            <div className="award-scenario-grid">
              {[
                {
                  key: "single",
                  title: t("awardWs.scenarioBestSingle"),
                  goods: bestSingleGoods,
                  shipping: bestSingleShipping,
                  total: recommendations?.bestSingleTotalAmount ?? null,
                  suppliers: recommendations?.singleSupplier
                    .recommendedQuotationId
                    ? 1
                    : 0,
                  pos: recommendations?.singleSupplier.recommendedQuotationId
                    ? 1
                    : 0,
                  score: bestSingleScore,
                  eligible: Boolean(
                    recommendations?.singleSupplier.recommendedQuotationId,
                  ),
                  onApply: () =>
                    applySelection({
                      strategy: "single_supplier",
                      singleQuoteId:
                        recommendations?.singleSupplier
                          .recommendedQuotationId ?? "",
                    }),
                  disabled:
                    !recommendations?.singleSupplier.recommendedQuotationId,
                },
                {
                  key: "perItem",
                  title: t("awardWs.scenarioBestPerItem"),
                  goods: bestPerItemGoods,
                  shipping: bestPerItemShipping,
                  total: recommendations?.bestPerItemTotalAmount ?? null,
                  suppliers: bestPerItemSupplierCount,
                  pos: bestPerItemSupplierCount,
                  score: null,
                  eligible: Boolean(recommendations?.bestPerItemTotalAmount),
                  onApply: () => {
                    const sel: Record<string, string> = {};
                    for (const p of recommendations?.perItem ?? []) {
                      if (p.recommendedQuotationId)
                        sel[p.sourcingEventLineId] = p.recommendedQuotationId;
                    }
                    applySelection({
                      strategy: "item_level",
                      selection: sel,
                    });
                  },
                  disabled: !recommendations?.bestPerItemTotalAmount,
                },
                {
                  key: "manual",
                  title: t("awardWs.scenarioCurrent"),
                  goods: awardedGoodsWorking,
                  shipping: selectedShippingTotal,
                  total:
                    selectedEntries.length > 0
                      ? awardedGoodsWorking + selectedShippingTotal
                      : null,
                  suppliers: selectedSupplierCount,
                  pos: selectedSupplierCount,
                  score: null,
                  eligible:
                    selectedEntries.length > 0 &&
                    selectedEntries.length === event.lines.length,
                  onApply: null,
                  disabled: true,
                },
              ].map((scenario) => (
                <Card
                  key={scenario.key}
                  size="small"
                  variant="borderless"
                  styles={{ body: { padding: "10px 12px" } }}
                >
                  <Flex
                    justify="space-between"
                    align="center"
                    style={{ marginBottom: 8 }}
                  >
                    <Typography.Text strong>{scenario.title}</Typography.Text>
                    {scenario.eligible ? (
                      <Tag color="green">{t("awardWs.scenarioEligible")}</Tag>
                    ) : (
                      <Tag>{t("awardWs.scenarioIneligible")}</Tag>
                    )}
                  </Flex>
                  <Space
                    direction="vertical"
                    size={2}
                    style={{ width: "100%" }}
                  >
                    {(
                      [
                        [
                          t("awardWs.goodsValue"),
                          scenario.goods != null
                            ? formatMoney(
                                scenario.goods.toFixed(2),
                                "VND",
                                locale,
                              )
                            : "—",
                        ],
                        [
                          t("awardWs.shippingTotal"),
                          scenario.shipping != null
                            ? formatMoney(
                                scenario.shipping.toFixed(2),
                                "VND",
                                locale,
                              )
                            : "—",
                        ],
                        [
                          t("awardWs.totalAwardValue"),
                          scenario.total != null
                            ? formatMoney(
                                Number(scenario.total).toFixed(2),
                                "VND",
                                locale,
                              )
                            : "—",
                        ],
                        [
                          t("awardWs.suppliersSelected"),
                          String(scenario.suppliers),
                        ],
                        [t("awardWs.expectedPos"), String(scenario.pos)],
                        [t("awardWs.evaluationScore"), scenario.score ?? "—"],
                        [
                          t("awardWs.savings"),
                          scenario.goods != null
                            ? formatMoney(
                                (estimatedTotal - scenario.goods).toFixed(2),
                                "VND",
                                locale,
                              )
                            : "—",
                        ],
                      ] as Array<[string, string]>
                    ).map(([label, value]) => (
                      <Flex key={label} justify="space-between">
                        <Typography.Text type="secondary">
                          {label}
                        </Typography.Text>
                        <Typography.Text>{value}</Typography.Text>
                      </Flex>
                    ))}
                  </Space>
                  {scenario.onApply ? (
                    <Button
                      size="small"
                      style={{ marginTop: 8 }}
                      disabled={scenario.disabled}
                      onClick={scenario.onApply}
                    >
                      {t("awardWs.applyScenario")}
                    </Button>
                  ) : (
                    <Tag color={stateColor} style={{ marginTop: 8 }}>
                      {stateLabel}
                    </Tag>
                  )}
                </Card>
              ))}
            </div>
            {recommendations?.warnings.includes("CURRENCY_NOT_COMPARABLE") ? (
              <Alert
                type="warning"
                showIcon
                style={{ marginTop: 8 }}
                message={t("awardWs.code.CURRENCY_NOT_COMPARABLE")}
              />
            ) : null}
          </Card>
          <Flex wrap gap="small" align="center" style={{ marginBottom: 8 }}>
            <Typography.Text type="secondary">
              {t("awardWs.sortBy")}
            </Typography.Text>
            <Segmented
              size="small"
              value={sortMode}
              onChange={(v) => setSortMode(v as typeof sortMode)}
              options={[
                { label: t("awardWs.sortTotal"), value: "total" },
                { label: t("awardWs.sortScore"), value: "score" },
                { label: t("awardWs.sortLead"), value: "lead" },
              ]}
            />
            <Space size="small" align="center">
              <Switch
                size="small"
                checked={eligibleOnly}
                onChange={setEligibleOnly}
              />
              <Typography.Text>{t("awardWs.eligibleOnly")}</Typography.Text>
            </Space>
          </Flex>
          <EnterpriseTable<SourcingEventDetail["lines"][number]>
            tableId="rfq-award-allocation"
            showColumnSettings
            rowKey="id"
            size="small"
            scroll={{ x: "max-content" }}
            columns={workingColumns}
            dataSource={event.lines}
            expandable={{
              expandedRowRender: (line) => {
                const qid = effectiveSelection[line.id];
                const row = qid ? quoteById.get(qid) : undefined;
                const locs = line.deliveryLocations ?? [];
                return (
                  <Space direction="vertical" size={4}>
                    {locs.length > 0 ? (
                      locs.map((loc) => (
                        <div key={loc.id}>
                          <Tag>
                            {loc.code ?? loc.name ?? loc.id.slice(0, 8)}
                          </Tag>{" "}
                          <Typography.Text type="secondary">
                            × {loc.quantity} ·{" "}
                            {formatMoney(
                              loc.deliveryFeeAmount ?? "0",
                              "VND",
                              locale,
                            )}
                            {loc.address ? ` · ${loc.address}` : ""}
                          </Typography.Text>
                        </div>
                      ))
                    ) : line.deliveryLocation ? (
                      <div>
                        <Tag>
                          {line.deliveryLocation.code ??
                            line.deliveryLocation.name ??
                            line.deliveryLocation.id.slice(0, 8)}
                        </Tag>{" "}
                        <Typography.Text type="secondary">
                          {line.deliveryLocation.name ?? ""}
                          {line.deliveryLocation.address
                            ? ` · ${line.deliveryLocation.address}`
                            : ""}
                        </Typography.Text>
                      </div>
                    ) : (
                      <Typography.Text type="secondary">—</Typography.Text>
                    )}
                    <Typography.Text type="secondary">
                      {t("terms.paymentTerm")}:{" "}
                      {paymentOptionsOf(event.paymentTermsSnapshot)
                        .map((o) => o.code)
                        .join(", ") || "—"}{" "}
                      · {t("terms.deliveryTerm")}:{" "}
                      {deliveryOptionsOf(event.deliveryTermsSnapshot)
                        .map((o) => o.code)
                        .join(", ") || "—"}
                      {row
                        ? ` · ${t("awardWs.evaluationScore")}: ${row.weightedTotal ?? "—"} · ${row.leadTimeDays ?? "—"}d`
                        : ""}
                    </Typography.Text>
                  </Space>
                );
              },
              rowExpandable: () => true,
            }}
          />

          {overrideLineIds.length > 0 ? (
            <Flex wrap gap="small" align="flex-end" style={{ marginTop: 12 }}>
              <FormItem label={t("awardWs.overrideReason")}>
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
              {reasonCode === "other" ? (
                <Input
                  style={{ width: 320 }}
                  placeholder={t("awardWs.reasonOtherText")}
                  value={reasonText}
                  onChange={(e) => setReasonText(e.target.value)}
                />
              ) : null}
            </Flex>
          ) : null}

          {supplierSummaryGroups.length > 0 ? (
            <Card
              title={t("awardWs.supplierSummary")}
              size="small"
              variant="borderless"
              style={{ marginTop: 12 }}
            >
              <Table
                rowKey="qid"
                size="small"
                pagination={false}
                scroll={{ x: "max-content" }}
                dataSource={supplierSummaryGroups}
                expandable={{
                  expandedRowRender: (group) => (
                    <Space direction="vertical" size={2}>
                      {group.lines.map((entry) => {
                        const line = lineById.get(entry.lineId);
                        const idx = event.lines.findIndex(
                          (l) => l.id === entry.lineId,
                        );
                        const locs = line?.deliveryLocations ?? [];
                        return (
                          <Typography.Text key={entry.lineId}>
                            {lineLabels?.[entry.lineId] ??
                              `#${idx + 1} ${line?.description ?? ""}`}{" "}
                            ·{" "}
                            {formatMoney(entry.goods.toFixed(2), "VND", locale)}{" "}
                            + {t("awardWs.shipping")}{" "}
                            {formatMoney(
                              entry.shipping.toFixed(2),
                              "VND",
                              locale,
                            )}
                            {locs.length
                              ? ` · ${locs
                                  .map((l) => l.code ?? l.name ?? "")
                                  .filter(Boolean)
                                  .join(", ")}`
                              : ""}
                          </Typography.Text>
                        );
                      })}
                    </Space>
                  ),
                }}
                columns={[
                  {
                    title: t("sourcingDetail.col.supplier"),
                    key: "supplier",
                    render: (_, g) => supplierLabel(g.qid),
                  },
                  {
                    title: t("awardWs.itemsAwarded"),
                    key: "items",
                    width: 130,
                    render: (_, g) => g.lines.length,
                  },
                  {
                    title: t("awardWs.awardedQty"),
                    key: "qty",
                    width: 140,
                    align: "right",
                    render: (_, g) => g.qty,
                  },
                  {
                    title: t("awardWs.goodsAmount"),
                    key: "goods",
                    width: 160,
                    align: "right",
                    render: (_, g) =>
                      formatMoney(g.goods.toFixed(2), "VND", locale),
                  },
                  {
                    title: t("awardWs.shippingTotal"),
                    key: "shipping",
                    width: 160,
                    align: "right",
                    render: (_, g) =>
                      formatMoney(g.shipping.toFixed(2), "VND", locale),
                  },
                  {
                    title: t("awardWs.totalAwardValue"),
                    key: "total",
                    width: 170,
                    align: "right",
                    render: (_, g) => (
                      <Typography.Text strong>
                        {formatMoney(
                          (g.goods + g.shipping).toFixed(2),
                          "VND",
                          locale,
                        )}
                      </Typography.Text>
                    ),
                  },
                  {
                    title: t("awardWs.allocationShare"),
                    key: "share",
                    width: 140,
                    align: "right",
                    render: (_, g) => {
                      const grand = supplierSummaryGroups.reduce(
                        (s, x) => s + x.goods + x.shipping,
                        0,
                      );
                      return grand > 0
                        ? `${(((g.goods + g.shipping) / grand) * 100).toFixed(1)}%`
                        : "—";
                    },
                  },
                  {
                    title: t("awardWs.expectedPos"),
                    key: "pos",
                    width: 150,
                    // PO generation groups strictly by supplier today
                    // (groupPoInputBySupplier), so one PO per supplier.
                    render: () => 1,
                  },
                ]}
              />
            </Card>
          ) : null}
        </>
      ) : null}

      {validation ? (
        <div style={{ marginTop: 12 }}>
          <Space wrap size={4} style={{ marginBottom: 8 }}>
            {(
              [
                [
                  t("awardWs.checkCompleteness"),
                  !validation.blockingIssues.some((i) =>
                    ["UNALLOCATED_ITEM", "DUPLICATE_ITEM_ALLOCATION"].includes(
                      i.code,
                    ),
                  ),
                ],
                [
                  t("awardWs.checkEligibility"),
                  !validation.blockingIssues.some((i) =>
                    [
                      "QUOTATION_NOT_SUBMITTED",
                      "QUOTATION_EXPIRED",
                      "QUOTATION_LINE_MISMATCH",
                    ].includes(i.code),
                  ),
                ],
                [
                  t("awardWs.checkTerms"),
                  !validation.blockingIssues.some((i) =>
                    i.code.startsWith("TERMS_"),
                  ),
                ],
                [
                  t("awardWs.checkEvaluation"),
                  !validation.blockingIssues.some((i) =>
                    i.code.startsWith("EVALUATION_"),
                  ),
                ],
                [
                  t("awardWs.checkOverride"),
                  !validation.blockingIssues.some(
                    (i) => i.code === "OVERRIDE_WITHOUT_REASON",
                  ),
                ],
                [
                  t("awardWs.checkFreshness"),
                  !validation.blockingIssues.some(
                    (i) => i.code === "QUOTATION_CHANGED",
                  ),
                ],
              ] as Array<[string, boolean]>
            ).map(([label, ok]) => (
              <Tag key={label} color={ok ? "green" : "red"}>
                {ok ? "✓" : "✗"} {label}
              </Tag>
            ))}
            {validation.warnings.length > 0 ? (
              <Tag color="orange">
                {t("awardWs.warnings")}: {validation.warnings.length}
              </Tag>
            ) : null}
          </Space>
          {validation.blockingIssues.length === 0 ? (
            <Alert type="success" showIcon message={t("awardWs.validOk")} />
          ) : null}
          {renderIssues(validation.blockingIssues, "blocking")}
          {renderIssues(validation.warnings, "warning")}
        </div>
      ) : null}

      {award && award.allocations.length > 0 ? (
        <>
          <Flex
            justify="space-between"
            align="center"
            wrap
            gap="small"
            style={{ margin: "16px 0 8px" }}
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
                      {quoteById.get(qid)?.documentNumber ??
                        `#${qid.slice(0, 8)}`}
                    </Tag>
                  ))}
                  {[...locationZones.zoneById.entries()].map(
                    ([locId, zone]) => (
                      <Tag
                        key={locId}
                        style={{
                          backgroundColor: zone.bg,
                          color: zone.text,
                          borderColor: zone.border,
                        }}
                      >
                        {locationZones.labelById.get(locId) ??
                          locId.slice(0, 8)}
                      </Tag>
                    ),
                  )}
                </Space>
              ) : null}
            </span>
            <Space size="small" align="center">
              <Typography.Text>
                {t("sourcingAward.highlightZones")}
              </Typography.Text>
              <Switch
                checked={highlightZones}
                onChange={setHighlightZones}
                aria-label={t("sourcingAward.highlightZones")}
              />
            </Space>
          </Flex>
          <EnterpriseTable
            columns={allocationColumns}
            dataSource={award.allocations.map((row, i) => ({
              ...row,
              key: `${row.sourcingEventLineId}-${i}`,
            }))}
            expandable={{
              expandedRowRender: (row) => {
                const cell = cellOf(
                  row.sourcingEventLineId,
                  row.supplierQuotationId,
                );
                const quoteRow = quoteById.get(row.supplierQuotationId);
                const currency = quoteRow?.currency ?? "VND";
                const locs =
                  lineById.get(row.sourcingEventLineId)?.deliveryLocations ??
                  [];
                return (
                  <Space direction="vertical" size={4}>
                    <Space wrap size="large">
                      <span>
                        {t("awardWs.unitPrice")}:{" "}
                        <strong>
                          {row.unitPriceSnapshot
                            ? formatMoney(
                                row.unitPriceSnapshot,
                                currency,
                                locale,
                              )
                            : cell
                              ? formatMoney(cell.unitPrice, currency, locale)
                              : "—"}
                        </strong>
                      </span>
                      <span>
                        {t("awardWs.quantity")}:{" "}
                        <strong>
                          {formatQuantity(
                            row.awardedQuantity ?? cell?.quantity,
                            locale,
                          )}
                        </strong>
                      </span>
                      <span>
                        {t("awardWs.goodsAmount")}:{" "}
                        <strong>
                          {formatMoney(row.awardedAmount, currency, locale)}
                        </strong>
                      </span>
                      <span>
                        {t("awardWs.shipping")}:{" "}
                        <strong>
                          {cell
                            ? formatMoney(
                                cell.shippingCost ?? "0",
                                currency,
                                locale,
                              )
                            : "—"}
                        </strong>
                      </span>
                      <span>
                        {t("terms.field.leadTime")}:{" "}
                        <strong>
                          {(row.leadTimeDaysSnapshot ??
                          quoteRow?.leadTimeDays ??
                          null)
                            ? `${row.leadTimeDaysSnapshot ?? quoteRow?.leadTimeDays} ${t("sourcing.suppliers.leadDaysUnit")}`
                            : "—"}
                        </strong>
                      </span>
                      <span>
                        {t("sourcingDetail.col.revision")}:{" "}
                        <strong>
                          v
                          {row.quotationRevisionNumber ??
                            quoteRow?.revisionNumber ??
                            "—"}
                        </strong>
                      </span>
                    </Space>
                    {row.selectionReason ? (
                      <Typography.Text>
                        {t("awardWs.overrideReason")}:{" "}
                        {(REASON_CODES as readonly string[]).includes(
                          row.selectionReason,
                        )
                          ? t(
                              `awardWs.reason.${row.selectionReason}` as MessageKey,
                            )
                          : row.selectionReason.replaceAll("_", " ")}
                      </Typography.Text>
                    ) : null}
                    {locs.length > 0 ? (
                      <Space wrap size={4}>
                        {locs.map((loc) => (
                          <Tag key={loc.id}>
                            {loc.code ?? loc.name ?? loc.id.slice(0, 8)}
                            {loc.quantity
                              ? ` × ${formatQuantity(loc.quantity, locale)}`
                              : ""}
                          </Tag>
                        ))}
                      </Space>
                    ) : null}
                  </Space>
                );
              },
              rowExpandable: () => true,
            }}
            onRow={(row: SourcingAward["allocations"][number]) => {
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
        <Card
          title={t("awardWs.poPreview")}
          size="small"
          variant="borderless"
          style={{ marginTop: 12 }}
        >
          <Space direction="vertical" size={4} style={{ width: "100%" }}>
            {poPreviewGroups.map(([qid, g]) => (
              <Flex key={qid} justify="space-between">
                <span>
                  {supplierLabel(qid)} · {g.count} {t("awardWs.items")} ·{" "}
                  {t("awardWs.goodsAmount")}:{" "}
                  {formatMoney(g.total.toFixed(2), "VND", locale)}
                  {g.shipping > 0 ? (
                    <Typography.Text type="secondary">
                      {" "}
                      · {t("awardWs.shipping")}:{" "}
                      {formatMoney(g.shipping.toFixed(2), "VND", locale)}
                    </Typography.Text>
                  ) : null}
                </span>
                <Typography.Text strong>
                  {formatMoney(
                    (g.total + g.shipping).toFixed(2),
                    "VND",
                    locale,
                  )}
                </Typography.Text>
              </Flex>
            ))}
          </Space>
        </Card>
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

      {(canEdit && !frozen) || locked ? (
        <div className="award-sticky-footer">
          <Flex justify="space-between" align="center" wrap gap="small">
            <Space wrap size="middle">
              <span>
                {t("awardWs.totalAwardValue")}:{" "}
                <Typography.Text strong>
                  {formatMoney(totalAwardValue.toFixed(2), "VND", locale)}
                </Typography.Text>
              </span>
              <span>
                {t("awardWs.itemsAwarded")}:{" "}
                {locked
                  ? (award?.allocations.length ?? 0)
                  : selectedEntries.length}
                /{event.lines.length}
              </span>
              <Tag color={stateColor}>{stateLabel}</Tag>
            </Space>
            <Space wrap>
              {canEdit && !frozen ? (
                <>
                  <Button
                    loading={busy === "validate"}
                    disabled={busy != null}
                    onClick={() => void runValidate()}
                  >
                    {t("awardWs.validate")}
                  </Button>
                  <Button
                    type="primary"
                    loading={busy === "save"}
                    disabled={busy != null}
                    onClick={() => void saveDraft()}
                  >
                    {t("awardWs.saveDraft")}
                  </Button>
                  <Button
                    disabled={
                      busy != null ||
                      !award?.allocations?.length ||
                      award.status === "approved"
                    }
                    title={
                      !award?.allocations?.length
                        ? t("awardWs.saveFirst")
                        : undefined
                    }
                    onClick={() => void openApprove()}
                  >
                    {t("awardWs.approve")}
                  </Button>
                </>
              ) : null}
              {locked && createdPos.length === 0 && !hasPos ? (
                <Button
                  type="primary"
                  disabled={busy != null}
                  loading={busy === "po"}
                  onClick={() => void openPoPreview()}
                >
                  {t("awardWs.createPos")}
                </Button>
              ) : null}
              {showClose ? (
                <Button
                  type="primary"
                  disabled={busy != null}
                  loading={busy === "close"}
                  onClick={() => void closeRfq()}
                >
                  {t("awardWs.closeRfq")}
                </Button>
              ) : null}
            </Space>
          </Flex>
        </div>
      ) : null}

      <Modal
        title={t("awardWs.poPreview")}
        open={poPreviewOpen}
        onCancel={() => setPoPreviewOpen(false)}
        onOk={() => void createPos()}
        okText={t("awardWs.createPos")}
        okButtonProps={{
          disabled: !poPreview?.validation.isValid || busy === "po",
          loading: busy === "po",
        }}
        confirmLoading={busy === "po"}
        destroyOnClose
        width={900}
      >
        {poPreview ? (
          <Space direction="vertical" style={{ width: "100%" }}>
            <Alert
              type={poPreview.validation.isValid ? "info" : "error"}
              showIcon
              message={t("awardWs.poPreviewSummary")
                .replace(
                  "{orders}",
                  String(poPreview.summary.expectedPurchaseOrders),
                )
                .replace("{items}", String(poPreview.summary.totalItems))}
            />
            {poPreview.groups.map((group) => (
              <Card
                key={group.groupId}
                size="small"
                title={`${getSupplierLabel?.(group.supplierId) ?? group.supplierId} · ${group.currencyCode}`}
              >
                <Typography.Text>
                  {group.lines.length} {t("awardWs.items")} ·{" "}
                  {formatMoney(group.total, group.currencyCode, locale)}
                </Typography.Text>
                <Table
                  size="small"
                  pagination={false}
                  rowKey="awardAllocationId"
                  dataSource={group.lines}
                  columns={[
                    {
                      title: t("awardWs.poPreviewPrLine"),
                      dataIndex: "prLineId",
                      render: (v: string) => v.slice(0, 8),
                    },
                    {
                      title: t("awardWs.poPreviewQuantity"),
                      dataIndex: "quantity",
                    },
                    {
                      title: t("awardWs.poPreviewUnitPrice"),
                      dataIndex: "unitPrice",
                      render: (v: string | null) =>
                        v ? formatMoney(v, group.currencyCode, locale) : "—",
                    },
                    {
                      title: t("awardWs.poPreviewTax"),
                      dataIndex: "taxAmount",
                      render: (v: string | null) =>
                        v ? formatMoney(v, group.currencyCode, locale) : "—",
                    },
                    {
                      title: t("awardWs.poPreviewShipping"),
                      dataIndex: "shippingAmount",
                      render: (v: string) =>
                        formatMoney(v, group.currencyCode, locale),
                    },
                    {
                      title: t("awardWs.poPreviewTotal"),
                      dataIndex: "totalAmount",
                      render: (v: string) =>
                        formatMoney(v, group.currencyCode, locale),
                    },
                  ]}
                />
              </Card>
            ))}
          </Space>
        ) : null}
      </Modal>
      <Modal
        title={t("awardWs.approveTitle")}
        open={approveOpen}
        onCancel={() => setApproveOpen(false)}
        width={760}
        footer={[
          <Button key="cancel" onClick={() => setApproveOpen(false)}>
            {t("awardWs.cancel")}
          </Button>,
          <Button
            key="ok"
            type="primary"
            loading={busy === "approve"}
            disabled={(validation?.blockingIssues.length ?? 0) > 0}
            onClick={() => void approve()}
          >
            {t("awardWs.confirmApprove")}
          </Button>,
        ]}
      >
        <Descriptions column={2} size="small" bordered>
          <Descriptions.Item label={t("awardWs.strategy")}>
            {(award?.strategy ?? strategy).replaceAll("_", " ")}
          </Descriptions.Item>
          <Descriptions.Item label={t("awardWs.itemsAwarded")}>
            {award?.allocations.length ?? 0}/{event.lines.length}
          </Descriptions.Item>
          <Descriptions.Item label={t("awardWs.suppliersSelected")}>
            {
              new Set(
                (award?.allocations ?? []).map((a) => a.supplierQuotationId),
              ).size
            }
          </Descriptions.Item>
          <Descriptions.Item label={t("awardWs.expectedPos")}>
            {validation?.expectedPurchaseOrderCount ?? poPreviewGroups.length}
          </Descriptions.Item>
          <Descriptions.Item label={t("awardWs.estimated")}>
            {formatMoney(event.totalAmount ?? "0", "VND", locale)}
          </Descriptions.Item>
          <Descriptions.Item label={t("awardWs.goodsValue")}>
            {formatMoney(award?.totalAwardedAmount ?? "0", "VND", locale)}
          </Descriptions.Item>
          <Descriptions.Item label={t("terms.paymentTerm")}>
            {paymentOptionsOf(event.paymentTermsSnapshot)
              .map((o) => o.code)
              .join(", ") || "—"}
          </Descriptions.Item>
          <Descriptions.Item label={t("terms.deliveryTerm")}>
            {deliveryOptionsOf(event.deliveryTermsSnapshot)
              .map((o) => o.code)
              .join(", ") || "—"}
          </Descriptions.Item>
        </Descriptions>
        <Alert
          type="warning"
          showIcon
          style={{ marginTop: 12 }}
          message={t("awardWs.approveWarning")}
        />
        {validation ? (
          <>
            {validation.blockingIssues.length === 0 ? (
              <Alert
                type="success"
                showIcon
                style={{ marginTop: 12 }}
                message={t("awardWs.validOk")}
              />
            ) : null}
            {renderIssues(validation.blockingIssues, "blocking")}
            {renderIssues(validation.warnings, "warning")}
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
        style={{ display: "block", fontSize: 12, marginBottom: 4 }}
      >
        {label}
      </Typography.Text>
      {children}
    </div>
  );
}
