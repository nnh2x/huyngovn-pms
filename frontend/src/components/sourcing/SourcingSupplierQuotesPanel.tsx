import { useCallback, useEffect, useMemo, useState } from "react";
import {
  App as AntApp,
  Button,
  Card,
  Checkbox,
  Descriptions,
  Divider,
  Flex,
  Input,
  InputNumber,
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
import { useSupplierQuotationsApi } from "../../api/supplier-quotations";
import { useProcurementTermsApi } from "../../api/procurement-terms";
import { useSourcingInvitationsApi } from "../../api/sourcing-invitations";
import type { PaymentTerm } from "../../types/procurement-terms";
import { paymentOptionsOf } from "../../types/procurement-terms";
import { SemanticTag, StatusTag } from "../layout/StatusTag";
import { useI18n } from "../../i18n/LocaleProvider";
import { useSupplierLookup } from "../../hooks/useSupplierLookup";
import type {
  SupplierQuotationDetail,
  SupplierQuotationLineDetail,
} from "../../types/sourcing";
import {
  formatDate,
  formatMoney,
  moneyInputFormatter,
  moneyInputParser,
} from "../../utils/format";

function formatIntQty(value?: string | null): string {
  if (value == null) return "—";
  const n = Number(value);
  return Number.isFinite(n) ? String(Math.trunc(n)) : String(value);
}

/** Distinct zone colour per index (golden-angle hue walk). */
function zoneColor(index: number) {
  const hue = Math.round((index * 137.508) % 360);
  return {
    bg: `hsl(${hue}, 70%, 95%)`,
    border: `hsl(${hue}, 65%, 42%)`,
    text: `hsl(${hue}, 65%, 30%)`,
  };
}

/** Sum of leaf column widths — used as a numeric scroll.x so AntD
 * renders columns at their declared widths and scrolls horizontally
 * instead of squeezing them into the container width. */
function columnsScrollX(
  columns:
    | ReadonlyArray<{ width?: unknown; children?: ReadonlyArray<unknown> }>
    | undefined,
): number {
  if (!columns?.length) return 0;
  return columns.reduce((sum, col) => {
    if (Array.isArray(col.children)) {
      return (
        sum +
        columnsScrollX(
          col.children as ReadonlyArray<{
            width?: unknown;
            children?: ReadonlyArray<unknown>;
          }>,
        )
      );
    }
    return sum + (typeof col.width === "number" ? col.width : 160);
  }, 0);
}

type DecisionTarget = {
  quote: SupplierQuotationDetail;
  decision: "accepted" | "rejected";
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
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedQuoteIds, setSelectedQuoteIds] = useState<string[]>([]);
  const [bulkDecision, setBulkDecision] = useState<
    "accepted" | "rejected" | null
  >(null);
  const [bulkNote, setBulkNote] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [negQuote, setNegQuote] = useState<SupplierQuotationDetail | null>(
    null,
  );
  const [negChecked, setNegChecked] = useState<string[]>([]);
  const [negUnitPrices, setNegUnitPrices] = useState<Record<string, string>>(
    {},
  );
  const [negFees, setNegFees] = useState<
    Record<string, Record<string, string>>
  >({});
  const [negNote, setNegNote] = useState("");
  const [negBusy, setNegBusy] = useState(false);
  const [negDiscount, setNegDiscount] = useState("");
  const [negShipDiscount, setNegShipDiscount] = useState("");
  const [confirmNegOpen, setConfirmNegOpen] = useState(false);
  const [cmpItemFilter, setCmpItemFilter] = useState<
    Record<string, string | undefined>
  >({});
  const [highlightLocations, setHighlightLocations] = useState(true);
  const [cmpLocFilter, setCmpLocFilter] = useState<Record<string, string[]>>(
    {},
  );
  const [cmpViewMode, setCmpViewMode] = useState<
    Record<string, "all" | "unit" | "shipping">
  >({});
  const termsApi = useProcurementTermsApi();
  const { getSupplierManagement } = useSourcingInvitationsApi();
  const [activePaymentTerms, setActivePaymentTerms] = useState<PaymentTerm[]>(
    [],
  );
  const [negPaymentTermId, setNegPaymentTermId] = useState<string | undefined>(
    undefined,
  );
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
      const parts = [info.code, info.taxCode].filter((v): v is string =>
        Boolean(v?.trim()),
      );
      if (parts.length) return parts.join(" - ");
      if (info.name) return info.name;
    }
    return getSupplierLabel(tenantId);
  }

  useEffect(() => {
    void termsApi
      .listActivePaymentTerms()
      .then((rows) => {
        setActivePaymentTerms(rows);
      })
      .catch(() => undefined);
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
      // Drop bulk-selection ids that are no longer decidable (decision
      // recorded elsewhere, withdrawn, or resubmitted as a new row).
      const decidable = new Set(
        (res.quotations ?? [])
          .filter((q) => q.status === "submitted" && !q.buyerDecision)
          .map((q) => q.id),
      );
      setSelectedQuoteIds((prev) => prev.filter((id) => decidable.has(id)));
      setDrafts(res.draftQuotations ?? []);
      setOpenedAt(res.quotationsOpenedAt ?? null);
      onError?.(null);
    } catch (err) {
      onError?.(err instanceof Error ? err.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [eventId, listSupplierQuotationsByEvent, onError]);

  useEffect(() => {
    void load();
  }, [load]);

  function openDecision(
    quote: SupplierQuotationDetail,
    decision: "accepted" | "rejected",
  ) {
    setNote("");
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
      message.success(t("sourcingDetail.supplierQuotes.notified"));
      setTarget(null);
      setNote("");
      await load();
      await onChanged?.();
    } catch (err) {
      onError?.(err instanceof Error ? err.message : "Decision failed");
    } finally {
      setBusy(false);
    }
  }

  function openBulk(decision: "accepted" | "rejected") {
    if (selectedQuoteIds.length === 0) return;
    setBulkNote("");
    setBulkDecision(decision);
  }

  async function confirmBulk() {
    if (!bulkDecision || bulkBusy) return;
    const ids = [...selectedQuoteIds];
    if (ids.length === 0) return;
    const byId = new Map(quotes.map((q) => [q.id, q]));
    setBulkBusy(true);
    let okCount = 0;
    const failedIds: string[] = [];
    const failedDocs: string[] = [];
    // Sequential by design: each decision notifies that supplier, and
    // per-quotation failures must not abort the rest of the batch.
    for (const quotationId of ids) {
      try {
        await buyerDecisionQuotation({
          quotationId,
          eventId,
          decision: bulkDecision,
          note: bulkNote.trim() || undefined,
        });
        okCount += 1;
      } catch {
        failedIds.push(quotationId);
        failedDocs.push(
          byId.get(quotationId)?.documentNumber ?? quotationId.slice(0, 8),
        );
      }
    }
    setBulkBusy(false);
    setBulkDecision(null);
    setBulkNote("");
    // Keep only the failures selected so the buyer can retry them.
    setSelectedQuoteIds(failedIds);
    if (okCount > 0) {
      message.success(
        `${t("sourcingDetail.supplierQuotes.notified")} (${okCount}/${ids.length})`,
      );
    }
    if (failedDocs.length > 0) {
      message.error(
        `${t("sourcingDetail.supplierQuotes.bulkPartial")}: ${failedDocs.join(", ")}`,
      );
    }
    await load();
    await onChanged?.();
  }

  function allocationsOfNegLine(line: SupplierQuotationLineDetail) {
    return line.deliveryFees?.length
      ? line.deliveryFees.map((fee) => ({
          id: fee.deliveryLocationId,
          code: fee.code,
          name: fee.name,
          label: [fee.code, fee.name].filter(Boolean).join(" · "),
          address: fee.address,
          quantity: fee.quantity,
          currentFeeAmount: fee.feeAmount as string | null,
        }))
      : (line.deliveryLocations ?? []).map((loc) => ({
          id: loc.id,
          code: loc.code,
          name: loc.name,
          label: [loc.code, loc.name].filter(Boolean).join(" · "),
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
    setNegNote("");
    setNegPaymentTermId(undefined);
    setNegLeadDays(undefined);
    setNegDiscount("");
    setNegShipDiscount("");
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
    setNegChecked(
      checked ? (negQuote?.lines ?? []).map((l) => l.sourcingEventLineId) : [],
    );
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
        title: t("sourcingDetail.supplierQuotes.negotiateOverwriteTitle"),
        content: t("sourcingDetail.supplierQuotes.negotiateOverwriteContent"),
        okText: t("common.confirm"),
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
          const fees: Record<string, string> = {
            ...(next[line.sourcingEventLineId] ?? {}),
          };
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
        title: t("sourcingDetail.supplierQuotes.negotiateOverwriteTitle"),
        content: t("sourcingDetail.supplierQuotes.negotiateOverwriteContent"),
        okText: t("common.confirm"),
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
              negFees[line.sourcingEventLineId]?.[alloc.id] ?? "",
          }))
          .filter((fee) => fee.targetFeeAmount !== ""),
      }))
      .filter(
        (line) => line.targetUnitPrice || line.deliveryFeeTargets.length > 0,
      );
  }

  function buildNegotiationTerms() {
    return [
      ...(negPaymentTermId
        ? [
            {
              termType: "payment",
              fieldKey: "paymentTerm",
              proposedValue: negPaymentTermId,
            },
          ]
        : []),
      ...(negLeadDays !== undefined
        ? [
            {
              termType: "delivery",
              fieldKey: "leadTimeDays",
              proposedValue: negLeadDays,
            },
          ]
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
      message.error(t("sourcingDetail.supplierQuotes.negotiateEmpty"));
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
      message.error(t("sourcingDetail.supplierQuotes.negotiateEmpty"));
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
      message.success(t("sourcingDetail.supplierQuotes.negotiatedSent"));
      setConfirmNegOpen(false);
      setNegQuote(null);
      await load();
      await onChanged?.();
    } catch (err) {
      onError?.(err instanceof Error ? err.message : "Negotiation failed");
    } finally {
      setNegBusy(false);
    }
  }

  const money = useCallback(
    (value: string | number, currency: string) =>
      formatMoney(value, currency, locale),
    [locale],
  );

  // ---- Read-only comparison matrix (previous vs negotiated) ----
  // Previous values come from the negotiation snapshot of the round
  // being viewed; negotiated values come from the supplier response
  // (accepted target / counter) or, before any response, the actual
  // current line price — never the buyer target by itself. Every fee
  // is mapped by deliveryLocationId, never by array position.
  type CmpLocation = {
    id: string;
    code: string;
    name: string;
    address: string;
  };

  function cmpLocationsOf(quote: SupplierQuotationDetail): CmpLocation[] {
    const map = new Map<string, CmpLocation>();
    const add = (
      id: string | null | undefined,
      code: string | null | undefined,
      name: string | null | undefined,
      address: string | null | undefined,
    ) => {
      if (!id || map.has(id)) return;
      map.set(id, {
        id,
        code: code?.trim() || id.slice(0, 8),
        name: name?.trim() || "",
        address: address?.trim() || "",
      });
    };
    for (const line of quote.lines ?? []) {
      for (const fee of line.deliveryFees ?? []) {
        add(fee.deliveryLocationId, fee.code, fee.name, fee.address);
      }
      for (const loc of line.deliveryLocations ?? []) {
        add(loc.id, loc.code, loc.name, loc.address);
      }
      if (line.deliveryLocation) {
        add(
          line.deliveryLocation.id,
          line.deliveryLocation.code,
          line.deliveryLocation.name,
          line.deliveryLocation.address,
        );
      }
      for (const f of line.latestNegotiation?.deliveryFeeTargets ?? []) {
        add(f.deliveryLocationId, f.code, f.name, f.address);
      }
      for (const f of line.latestNegotiation?.supplierResponse
        ?.deliveryFeeTargets ?? []) {
        add(f.deliveryLocationId, f.code, f.name, f.address);
      }
    }
    return [...map.values()];
  }

  function cmpCurrentFeeByLoc(
    line: SupplierQuotationLineDetail,
  ): Map<string, string> {
    const map = new Map<string, string>();
    for (const fee of line.deliveryFees ?? []) {
      map.set(fee.deliveryLocationId, fee.feeAmount);
    }
    for (const loc of line.deliveryLocations ?? []) {
      if (!map.has(loc.id)) map.set(loc.id, loc.deliveryFeeAmount);
    }
    return map;
  }

  function cmpAllocQtyByLoc(
    line: SupplierQuotationLineDetail,
  ): Map<string, string | null> {
    const map = new Map<string, string | null>();
    for (const fee of line.deliveryFees ?? []) {
      map.set(fee.deliveryLocationId, fee.quantity ?? null);
    }
    for (const loc of line.deliveryLocations ?? []) {
      if (!map.has(loc.id)) map.set(loc.id, loc.quantity ?? null);
    }
    if (line.deliveryLocation && !map.has(line.deliveryLocation.id)) {
      map.set(line.deliveryLocation.id, null);
    }
    return map;
  }

  function cmpPreviousUnit(line: SupplierQuotationLineDetail): string {
    return line.latestNegotiation?.currentUnitPrice ?? line.unitPrice;
  }

  function cmpNegotiatedUnit(
    line: SupplierQuotationLineDetail,
    buyerDecision?: string | null,
  ): string {
    if (buyerDecision === "accepted") return line.unitPrice;
    const neg = line.latestNegotiation;
    const resp = neg?.supplierResponse;
    if (!neg || !resp) return line.unitPrice;
    if (resp.acceptedTarget) return neg.targetUnitPrice ?? line.unitPrice;
    return resp.counterUnitPrice ?? line.unitPrice;
  }

  function cmpPreviousFee(
    line: SupplierQuotationLineDetail,
    locId: string,
    currentByLoc: Map<string, string>,
  ): string | null {
    const negFee = line.latestNegotiation?.deliveryFeeTargets.find(
      (f) => f.deliveryLocationId === locId,
    );
    return negFee?.currentFeeAmount ?? currentByLoc.get(locId) ?? null;
  }

  function cmpNegotiatedFee(
    line: SupplierQuotationLineDetail,
    locId: string,
    buyerDecision: string | null | undefined,
    currentByLoc: Map<string, string>,
  ): string | null {
    if (buyerDecision === "accepted") return currentByLoc.get(locId) ?? null;
    const neg = line.latestNegotiation;
    const respFee = neg?.supplierResponse?.deliveryFeeTargets.find(
      (f) => f.deliveryLocationId === locId,
    );
    if (respFee) {
      return (
        respFee.counterFeeAmount ??
        respFee.targetFeeAmount ??
        neg?.deliveryFeeTargets.find((f) => f.deliveryLocationId === locId)
          ?.targetFeeAmount ??
        currentByLoc.get(locId) ??
        null
      );
    }
    return currentByLoc.get(locId) ?? null;
  }

  function cmpApplicable(
    line: SupplierQuotationLineDetail,
    locId: string,
  ): boolean {
    if (cmpAllocQtyByLoc(line).has(locId)) return true;
    if (
      line.latestNegotiation?.deliveryFeeTargets.some(
        (f) => f.deliveryLocationId === locId,
      )
    ) {
      return true;
    }
    return (
      line.latestNegotiation?.supplierResponse?.deliveryFeeTargets.some(
        (f) => f.deliveryLocationId === locId,
      ) ?? false
    );
  }

  function cmpItemAmounts(
    line: SupplierQuotationLineDetail,
    buyerDecision: string | null | undefined,
    locations: CmpLocation[],
  ): { previous: number; negotiated: number } {
    const qty = Number(line.quantity) || 0;
    const currentByLoc = cmpCurrentFeeByLoc(line);
    let previous = qty * (Number(cmpPreviousUnit(line)) || 0);
    let negotiated =
      qty * (Number(cmpNegotiatedUnit(line, buyerDecision)) || 0);
    for (const loc of locations) {
      if (!cmpApplicable(line, loc.id)) continue;
      const prevFee = cmpPreviousFee(line, loc.id, currentByLoc);
      if (prevFee != null) previous += Number(prevFee) || 0;
      const negFee = cmpNegotiatedFee(
        line,
        loc.id,
        buyerDecision,
        currentByLoc,
      );
      if (negFee != null) negotiated += Number(negFee) || 0;
    }
    return { previous, negotiated };
  }

  const cmpSummaryOf = (quote: SupplierQuotationDetail) => {
    const locations = cmpLocationsOf(quote);
    let previousItems = 0;
    let negotiatedItems = 0;
    let negotiatedScopeCount = 0;
    for (const line of quote.lines ?? []) {
      const amounts = cmpItemAmounts(line, quote.buyerDecision, locations);
      previousItems += amounts.previous;
      negotiatedItems += amounts.negotiated;
      if (line.latestNegotiation) negotiatedScopeCount += 1;
    }
    // Both sides add the current tax amounts unchanged (the
    // negotiation snapshot carries no tax), so the summary stays on
    // the same basis as the matrix cells (response-based negotiated
    // values, which may precede a resubmitted revision).
    const taxTotal = (quote.lines ?? []).reduce(
      (acc, l) => acc + (Number(l.taxAmount) || 0),
      0,
    );
    const previous = previousItems + taxTotal;
    const negotiated = negotiatedItems + taxTotal;
    const diff = negotiated - previous;
    const reductionPct =
      previous > 0 ? ((previous - negotiated) / previous) * 100 : 0;
    return {
      previous,
      negotiated,
      diff,
      reductionPct,
      totalItems: (quote.lines ?? []).length,
      totalLocations: locations.length,
      negotiatedScopeCount,
    };
  };

  const renderCmpVariance = (
    before: string | number | null | undefined,
    after: string | number | null | undefined,
    currency: string,
  ) => {
    if (before == null || after == null || before === "" || after === "")
      return "—";
    const diff = Number(after) - Number(before);
    if (!Number.isFinite(diff)) return "—";
    if (diff === 0) {
      return (
        <Typography.Text type="secondary">{money(0, currency)}</Typography.Text>
      );
    }
    return (
      <Typography.Text type={diff < 0 ? "success" : "danger"} strong>
        {money(diff, currency)}
      </Typography.Text>
    );
  };

  function buildCmpColumns(
    quote: SupplierQuotationDetail,
    locIds: string[],
    viewMode: "all" | "unit" | "shipping",
    highlight: boolean,
  ): TableColumnsType<SupplierQuotationLineDetail> {
    const currency = quote.currency;
    const buyerDecision = quote.buyerDecision;
    const allLocations = cmpLocationsOf(quote);
    const locations = locIds.length
      ? allLocations.filter((l) => locIds.includes(l.id))
      : allLocations;
    const moneyOrDash = (v: string | null | undefined) =>
      v != null && v !== "" ? money(v, currency) : "—";

    const locationColumns: TableColumnsType<SupplierQuotationLineDetail> =
      locations.map((loc) => {
        const zone = highlight
          ? zoneColor(
              Math.max(
                0,
                allLocations.findIndex((l) => l.id === loc.id),
              ),
            )
          : undefined;
        return {
          title: (
            <Tooltip
              title={[loc.name || loc.code, loc.address]
                .filter(Boolean)
                .join(" — ")}
            >
              <span
                style={{
                  cursor: "help",
                  display: "block",
                  textAlign: "center",
                  width: "100%",
                }}
              >
                <span
                  style={{
                    fontWeight: 600,
                    display: "block",
                    color: zone?.text,
                  }}
                >
                  {loc.code}
                </span>
                {loc.name ? (
                  <span
                    style={{
                      display: "block",
                      fontWeight: 400,
                      fontSize: 11,
                      maxWidth: 280,
                      textAlign: "center",
                      margin: "0 auto",
                      whiteSpace: "normal",
                      wordBreak: "break-word",
                    }}
                  >
                    {loc.name}
                  </span>
                ) : null}
              </span>
            </Tooltip>
          ),
          key: `cmp-loc-${loc.id}`,
          align: "center",
          onHeaderCell: () =>
            zone
              ? { style: { backgroundColor: zone.bg, color: zone.text } }
              : {},
          children: [
            {
              title: t("pr.field.deliveryQty"),
              key: `cmp-qty-${loc.id}`,
              width: 150,
              align: "right",
              onCell: (row: SupplierQuotationLineDetail) =>
                cmpApplicable(row, loc.id)
                  ? zone
                    ? { style: { backgroundColor: zone.bg } }
                    : {}
                  : {
                      colSpan: 4,
                      style: { background: "#fafafa", textAlign: "center" },
                    },
              render: (_: unknown, row: SupplierQuotationLineDetail) => {
                if (!cmpApplicable(row, loc.id)) {
                  return <Typography.Text type="secondary">—</Typography.Text>;
                }
                const qty =
                  row.latestNegotiation?.deliveryFeeTargets.find(
                    (f) => f.deliveryLocationId === loc.id,
                  )?.quantity ??
                  row.latestNegotiation?.supplierResponse?.deliveryFeeTargets.find(
                    (f) => f.deliveryLocationId === loc.id,
                  )?.quantity ??
                  cmpAllocQtyByLoc(row).get(loc.id) ??
                  null;
                return qty != null ? formatIntQty(qty) : "—";
              },
            },
            {
              title: t("sourcingDetail.supplierQuotes.feeBefore"),
              key: `cmp-fee-prev-${loc.id}`,
              width: 205,
              align: "right",
              onCell: (row: SupplierQuotationLineDetail) =>
                cmpApplicable(row, loc.id)
                  ? zone
                    ? { style: { backgroundColor: zone.bg } }
                    : {}
                  : { colSpan: 0 },
              render: (_: unknown, row: SupplierQuotationLineDetail) => {
                if (!cmpApplicable(row, loc.id)) {
                  return <Typography.Text type="secondary">—</Typography.Text>;
                }
                return (
                  <Typography.Text type="secondary">
                    {moneyOrDash(
                      cmpPreviousFee(row, loc.id, cmpCurrentFeeByLoc(row)),
                    )}
                  </Typography.Text>
                );
              },
            },
            {
              title: t("sourcingDetail.supplierQuotes.cmpNegotiatedFee"),
              key: `cmp-fee-neg-${loc.id}`,
              width: 215,
              align: "right",
              onCell: (row: SupplierQuotationLineDetail) =>
                cmpApplicable(row, loc.id)
                  ? zone
                    ? { style: { backgroundColor: zone.bg } }
                    : {}
                  : { colSpan: 0 },
              render: (_: unknown, row: SupplierQuotationLineDetail) => {
                if (!cmpApplicable(row, loc.id)) {
                  return <Typography.Text type="secondary">—</Typography.Text>;
                }
                const v = cmpNegotiatedFee(
                  row,
                  loc.id,
                  buyerDecision,
                  cmpCurrentFeeByLoc(row),
                );
                return v != null ? (
                  <Typography.Text strong>{moneyOrDash(v)}</Typography.Text>
                ) : (
                  "—"
                );
              },
            },
            {
              title: t("sourcingDetail.supplierQuotes.variance"),
              key: `cmp-fee-diff-${loc.id}`,
              width: 195,
              align: "right",
              onCell: (row: SupplierQuotationLineDetail) =>
                cmpApplicable(row, loc.id)
                  ? zone
                    ? { style: { backgroundColor: zone.bg } }
                    : {}
                  : { colSpan: 0 },
              render: (_: unknown, row: SupplierQuotationLineDetail) => {
                if (!cmpApplicable(row, loc.id)) {
                  return <Typography.Text type="secondary">—</Typography.Text>;
                }
                const currentByLoc = cmpCurrentFeeByLoc(row);
                return renderCmpVariance(
                  cmpPreviousFee(row, loc.id, currentByLoc),
                  cmpNegotiatedFee(row, loc.id, buyerDecision, currentByLoc),
                  currency,
                );
              },
            },
          ],
        };
      });

    return [
      {
        title: "#",
        key: "cmpIndex",
        width: 64,
        fixed: "left",
        align: "center",
        render: (_: unknown, row: SupplierQuotationLineDetail) =>
          (quote.lines ?? []).findIndex(
            (l) => l.sourcingEventLineId === row.sourcingEventLineId,
          ) + 1,
      },
      {
        title: t("sourcingDetail.col.description"),
        key: "cmpDescription",
        width: 520,
        fixed: "left",
        render: (_: unknown, row: SupplierQuotationLineDetail) => (
          <span>
            <strong>
              {row.itemCode
                ? `${row.itemCode} — ${row.itemName ?? row.description ?? ""}`
                : (row.itemName ?? row.description ?? "—")}
            </strong>
            {row.itemName &&
            row.description &&
            row.description !== row.itemName ? (
              <span style={{ display: "block" }}>
                <Typography.Text type="secondary">
                  {row.description}
                </Typography.Text>
              </span>
            ) : null}
          </span>
        ),
      },
      {
        title: t("pr.field.quantity"),
        key: "cmpQuantity",
        width: 130,
        align: "right",
        render: (_: unknown, row: SupplierQuotationLineDetail) =>
          formatIntQty(row.quantity),
      },
      ...(viewMode !== "shipping"
        ? [
            {
              title: t("sourcingDetail.supplierQuotes.groupItemPrice"),
              key: "cmpUnitGroup",
              align: "center" as const,
              children: [
                {
                  title: t(
                    "sourcingDetail.supplierQuotes.cmpPreviousUnitPrice",
                  ),
                  key: "cmpPrevUnit",
                  width: 205,
                  align: "right" as const,
                  render: (_: unknown, row: SupplierQuotationLineDetail) => (
                    <Typography.Text type="secondary">
                      {moneyOrDash(cmpPreviousUnit(row))}
                    </Typography.Text>
                  ),
                },
                {
                  title: t(
                    "sourcingDetail.supplierQuotes.cmpNegotiatedUnitPrice",
                  ),
                  key: "cmpNegUnit",
                  width: 205,
                  align: "right" as const,
                  render: (_: unknown, row: SupplierQuotationLineDetail) => (
                    <Typography.Text strong>
                      {moneyOrDash(cmpNegotiatedUnit(row, buyerDecision))}
                    </Typography.Text>
                  ),
                },
                {
                  title: t("sourcingDetail.supplierQuotes.variance"),
                  key: "cmpUnitDiff",
                  width: 195,
                  align: "right" as const,
                  render: (_: unknown, row: SupplierQuotationLineDetail) =>
                    renderCmpVariance(
                      cmpPreviousUnit(row),
                      cmpNegotiatedUnit(row, buyerDecision),
                      currency,
                    ),
                },
              ],
            },
          ]
        : []),
      ...(viewMode !== "unit" && locations.length
        ? [
            {
              title: t("sourcingDetail.supplierQuotes.groupShippingCost"),
              key: "cmpShippingGroup",
              align: "center" as const,
              children: locationColumns,
            },
          ]
        : []),
      ...(viewMode === "all"
        ? [
            {
              title: t("sourcingDetail.supplierQuotes.cmpGroupAmount"),
              key: "cmpAmountGroup",
              align: "center" as const,
              children: [
                {
                  title: t("sourcingDetail.supplierQuotes.cmpPrevItemAmount"),
                  key: "cmpPrevAmount",
                  width: 215,
                  align: "right" as const,
                  render: (_: unknown, row: SupplierQuotationLineDetail) => (
                    <Typography.Text type="secondary">
                      {money(
                        cmpItemAmounts(
                          row,
                          buyerDecision,
                          allLocations,
                        ).previous.toFixed(2),
                        currency,
                      )}
                    </Typography.Text>
                  ),
                },
                {
                  title: t("sourcingDetail.supplierQuotes.cmpNegItemAmount"),
                  key: "cmpNegAmount",
                  width: 215,
                  align: "right" as const,
                  render: (_: unknown, row: SupplierQuotationLineDetail) => (
                    <Typography.Text strong>
                      {money(
                        cmpItemAmounts(
                          row,
                          buyerDecision,
                          allLocations,
                        ).negotiated.toFixed(2),
                        currency,
                      )}
                    </Typography.Text>
                  ),
                },
                {
                  title: t("sourcingDetail.supplierQuotes.cmpTotalDifference"),
                  key: "cmpTotalDiff",
                  width: 215,
                  align: "right" as const,
                  fixed: "right" as const,
                  render: (_: unknown, row: SupplierQuotationLineDetail) => {
                    const a = cmpItemAmounts(row, buyerDecision, allLocations);
                    return renderCmpVariance(
                      a.previous,
                      a.negotiated,
                      currency,
                    );
                  },
                },
              ],
            },
          ]
        : []),
    ];
  }

  const cmpColumnsByQuote = useMemo(() => {
    const map = new Map<
      string,
      TableColumnsType<SupplierQuotationLineDetail>
    >();
    for (const quote of quotes) {
      const mode = cmpViewMode[quote.id] ?? "all";
      const locFilter = cmpLocFilter[quote.id] ?? [];
      map.set(
        quote.id,
        buildCmpColumns(quote, locFilter, mode, highlightLocations),
      );
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quotes, money, t, cmpViewMode, cmpLocFilter, highlightLocations]);
  const columns: TableColumnsType<SupplierQuotationDetail> = useMemo(
    () => [
      {
        title: t("sourcingDetail.col.quote"),
        dataIndex: "documentNumber",
        width: 150,
        render: (v: string) => <Typography.Text strong>{v}</Typography.Text>,
      },
      {
        title: t("sourcingDetail.col.supplier"),
        key: "supplier",
        width: 200,
        render: (_, quote) => supplierDisplayLabel(quote.supplierTenantId),
      },
      {
        title: t("common.status"),
        key: "status",
        width: 130,
        render: (_, quote) => (
          <StatusTag
            status={
              quote.negotiationStatus === "negotiating"
                ? "negotiating"
                : quote.negotiationStatus === "negotiated"
                  ? "negotiated"
                  : quote.status
            }
          />
        ),
      },
      {
        title: t("sourcingDetail.supplierQuotes.col.decision"),
        key: "buyerDecision",
        width: 150,
        render: (_, quote) => {
          if (quote.buyerDecision === "accepted") {
            return (
              <SemanticTag tone="success" size="compact">
                {t("sourcingDetail.supplierQuotes.decisionAccepted")}
              </SemanticTag>
            );
          }
          if (quote.buyerDecision === "rejected") {
            return (
              <SemanticTag tone="danger" size="compact">
                {t("sourcingDetail.supplierQuotes.decisionRejected")}
              </SemanticTag>
            );
          }
          return (
            <SemanticTag tone="neutral" size="compact">
              {t("sourcingDetail.supplierQuotes.decisionPending")}
            </SemanticTag>
          );
        },
      },
      {
        title: t("sourcingDetail.supplierQuotes.col.decisionAt"),
        key: "buyerDecisionAt",
        width: 170,
        render: (_, quote) =>
          quote.buyerDecisionAt
            ? formatDate(quote.buyerDecisionAt, locale, true)
            : "—",
      },
      {
        title: t("common.total"),
        dataIndex: "totalAmount",
        width: 180,
        align: "right",
        render: (v: string, quote) => (
          <Typography.Text strong>{money(v, quote.currency)}</Typography.Text>
        ),
      },
      {
        title: t("sourcingDetail.col.revision"),
        dataIndex: "revisionNumber",
        width: 100,
        align: "center",
        render: (v: number) => `v${v}`,
      },
      {
        title: t("status.submitted"),
        key: "submittedAt",
        width: 170,
        render: (_, quote) =>
          quote.submittedAt ? formatDate(quote.submittedAt, locale, true) : "—",
      },
      {
        title: t("sourcingDetail.supplierQuotes.col.actions"),
        key: "actions",
        width: 320,
        render: (_, quote) => {
          // Once the buyer has decided (accepted or rejected) or
          // the supplier withdrew, ALL deal actions disappear —
          // the decision is final for this quotation document.
          if (quote.status !== "submitted" || quote.buyerDecision) {
            return "—";
          }
          return (
            <Space>
              <Button
                size="small"
                type="primary"
                onClick={() => openDecision(quote, "accepted")}
              >
                {t("sourcingDetail.supplierQuotes.accept")}
              </Button>
              <Button
                size="small"
                danger
                onClick={() => openDecision(quote, "rejected")}
              >
                {t("sourcingDetail.supplierQuotes.reject")}
              </Button>
              {quote.negotiationStatus !== "negotiating" &&
              !(
                quote.negotiationStatus === "negotiated" &&
                quote.latestNegotiationAt &&
                quote.submittedAt &&
                new Date(quote.latestNegotiationAt).getTime() >
                  new Date(quote.submittedAt).getTime()
              ) ? (
                <Button size="small" onClick={() => openNegotiate(quote)}>
                  {t("sourcingDetail.supplierQuotes.negotiate")}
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

  const negCurrency = negQuote?.currency ?? "VND";
  const negSupplierName = supplierDisplayLabel(negQuote?.supplierTenantId);

  const closeNegotiation = () => {
    setConfirmNegOpen(false);
    setNegQuote(null);
  };

  // Unique delivery points across the whole quotation, in first-seen
  // order — drives the dynamic grouped shipping-fee columns.
  const negLocations = useMemo(() => {
    const map = new Map<
      string,
      { id: string; code: string; label: string; address: string }
    >();
    for (const line of negQuote?.lines ?? []) {
      for (const alloc of allocationsOfNegLine(line)) {
        if (!map.has(alloc.id)) {
          const code =
            alloc.code?.trim() ||
            alloc.label.split(" · ")[0]?.trim() ||
            alloc.id.slice(0, 8);
          map.set(alloc.id, {
            id: alloc.id,
            code,
            label: alloc.label || code,
            address: alloc.address ?? "",
          });
        }
      }
    }
    return [...map.values()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [negQuote]);

  const currentPaymentTermLabel = (() => {
    const resp = negQuote?.paymentTermsResponse;
    const agreed = (resp?.agreedValue ??
      resp?.proposedValue ??
      resp?.requestedValue) as unknown;
    if (agreed && typeof agreed === "object") {
      const o = agreed as Record<string, unknown>;
      const code = typeof o.code === "string" ? o.code : "";
      const name = typeof o.name === "string" ? o.name : "";
      if (code || name) return [code, name].filter(Boolean).join(" — ");
    }
    if (typeof agreed === "string" && agreed) return agreed;
    const opts = paymentOptionsOf(negQuote?.paymentTerms);
    const only = opts[0];
    return opts.length === 1 && only ? `${only.code} — ${only.name}` : "—";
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

  const negSavingsType: "success" | "danger" | undefined =
    negSummary.savings > 0.005
      ? "success"
      : negSummary.savings < -0.005
        ? "danger"
        : undefined;

  const negPayloadLines = buildNegotiationLines();
  const negCanSend =
    !!negQuote &&
    negQuote.status === "submitted" &&
    !negQuote.buyerDecision &&
    negPayloadLines.length > 0 &&
    !negBusy;

  const negColumns = useMemo<
    TableColumnsType<SupplierQuotationLineDetail>
  >(() => {
    const rawValue = (raw?: string): number | undefined => {
      if (raw == null || raw === "") return undefined;
      const n = Number(raw);
      return Number.isFinite(n) ? n : undefined;
    };
    const locationColumns: TableColumnsType<SupplierQuotationLineDetail> =
      negLocations.map((loc) => ({
        title: (
          <Tooltip
            title={loc.address ? `${loc.label} — ${loc.address}` : loc.label}
          >
            <span
              style={{
                fontWeight: 600,
                cursor: "help",
                display: "block",
                textAlign: "center",
                width: "100%",
              }}
            >
              {loc.code}
            </span>
          </Tooltip>
        ),
        key: `loc-${loc.id}`,
        align: "center",
        children: [
          {
            title: t("sourcingDetail.supplierQuotes.negotiateColCurrentFee"),
            key: `fee-current-${loc.id}`,
            width: 140,
            align: "right",
            render: (_: unknown, row: SupplierQuotationLineDetail) => {
              const alloc = allocationsOfNegLine(row).find(
                (a) => a.id === loc.id,
              );
              if (!alloc)
                return <Typography.Text type="secondary">—</Typography.Text>;
              return (
                <Typography.Text type="secondary">
                  {alloc.currentFeeAmount != null
                    ? money(alloc.currentFeeAmount, negCurrency)
                    : "—"}
                </Typography.Text>
              );
            },
          },
          {
            title: t("sourcingDetail.supplierQuotes.negotiateColTargetFee"),
            key: `fee-target-${loc.id}`,
            width: 160,
            align: "right",
            onCell: (row: SupplierQuotationLineDetail) =>
              allocationsOfNegLine(row).some((a) => a.id === loc.id)
                ? {}
                : { style: { background: "#fafafa" } },
            render: (_: unknown, row: SupplierQuotationLineDetail) => {
              const alloc = allocationsOfNegLine(row).find(
                (a) => a.id === loc.id,
              );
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
                  style={{ width: "100%", height: 32 }}
                  placeholder="—"
                  disabled={!negChecked.includes(row.sourcingEventLineId)}
                  value={rawValue(negFees[row.sourcingEventLineId]?.[loc.id])}
                  onChange={(v) =>
                    setNegFees((prev) => ({
                      ...prev,
                      [row.sourcingEventLineId]: {
                        ...(prev[row.sourcingEventLineId] ?? {}),
                        [loc.id]: v?.toString() ?? "",
                      },
                    }))
                  }
                  aria-label={`${t("sourcingDetail.supplierQuotes.negotiateColTargetFee")} ${loc.label}`}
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
            aria-label={t("sourcingDetail.supplierQuotes.negotiateSelectAll")}
          />
        ),
        key: "select",
        width: 48,
        fixed: "left",
        align: "center",
        render: (_: unknown, row: SupplierQuotationLineDetail) => (
          <Checkbox
            checked={negChecked.includes(row.sourcingEventLineId)}
            onChange={(e) =>
              toggleNegLine(row.sourcingEventLineId, e.target.checked)
            }
          />
        ),
      },
      {
        title: "#",
        key: "index",
        width: 48,
        fixed: "left",
        align: "center",
        render: (_: unknown, __: SupplierQuotationLineDetail, index: number) =>
          index + 1,
      },
      {
        title: t("rfq.col.item"),
        key: "item",
        width: 300,
        fixed: "left",
        render: (_: unknown, row: SupplierQuotationLineDetail) => (
          <strong>{row.description || "—"}</strong>
        ),
      },
      {
        title: t("rfq.col.qty"),
        key: "quantity",
        width: 110,
        align: "right",
        render: (_: unknown, row: SupplierQuotationLineDetail) =>
          formatIntQty(row.quantity),
      },
      {
        title: t("sourcingDetail.supplierQuotes.negotiateColUnitPrice"),
        key: "unitPriceGroup",
        align: "center",
        children: [
          {
            title: t(
              "sourcingDetail.supplierQuotes.negotiateColCurrentUnitPrice",
            ),
            key: "currentUnitPrice",
            width: 150,
            align: "right",
            render: (_: unknown, row: SupplierQuotationLineDetail) => (
              <Typography.Text type="secondary">
                {money(row.unitPrice, negCurrency)}
              </Typography.Text>
            ),
          },
          {
            title: t(
              "sourcingDetail.supplierQuotes.negotiateColTargetUnitPrice",
            ),
            key: "targetUnitPrice",
            width: 170,
            align: "right",
            render: (_: unknown, row: SupplierQuotationLineDetail) => (
              <InputNumber
                min={0}
                precision={2}
                step={0.01}
                formatter={(v) => moneyInputFormatter(v, locale)}
                parser={(v) => moneyInputParser(v, locale)}
                style={{ width: "100%", height: 32 }}
                placeholder="—"
                disabled={!negChecked.includes(row.sourcingEventLineId)}
                value={rawValue(negUnitPrices[row.sourcingEventLineId])}
                onChange={(v) =>
                  setNegUnitPrices((prev) => ({
                    ...prev,
                    [row.sourcingEventLineId]: v?.toString() ?? "",
                  }))
                }
                aria-label={`${t("sourcingDetail.supplierQuotes.negotiateColTargetUnitPrice")} ${row.description ?? row.sourcingEventLineId}`}
              />
            ),
          },
          {
            title: t("sourcingDetail.supplierQuotes.negotiateColDifference"),
            key: "unitDifference",
            width: 110,
            align: "right",
            render: (_: unknown, row: SupplierQuotationLineDetail) => {
              const raw = negUnitPrices[row.sourcingEventLineId];
              if (!raw) return "—";
              const cur = Number(row.unitPrice) || 0;
              const tgt = Number(raw) || 0;
              if (!cur) return "—";
              const pct = ((tgt - cur) / cur) * 100;
              return (
                <Typography.Text
                  type={pct < 0 ? "success" : pct > 0 ? "danger" : undefined}
                >
                  {pct > 0 ? "+" : ""}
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
              title: t("sourcingDetail.supplierQuotes.negotiateColShippingFee"),
              key: "shippingFees",
              align: "center" as const,
              children: locationColumns,
            },
          ]
        : []),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    allNegChecked,
    someNegChecked,
    locale,
    money,
    negChecked,
    negCurrency,
    negFees,
    negLocations,
    negUnitPrices,
    negQuote,
    t,
  ]);

  return (
    <>
      <Card variant="borderless">
        {showNotOpened ? (
          <Typography.Text
            type="secondary"
            style={{ display: "block", marginBottom: drafts.length ? 12 : 0 }}
          >
            {t("sourcingDetail.quotesNotOpened")}
          </Typography.Text>
        ) : null}
        {drafts.length ? (
          <div style={{ marginBottom: 16 }}>
            <Table<SupplierQuotationDetail>
              rowKey="id"
              size="small"
              pagination={false}
              loading={loading}
              scroll={{ x: "max-content" }}
              dataSource={drafts}
              columns={[
                {
                  title: t("sourcingDetail.documentNumber"),
                  dataIndex: "documentNumber",
                  key: "documentNumber",
                  render: (v: string) => <strong>{v}</strong>,
                },
                {
                  title: t("po.col.supplier"),
                  key: "supplier",
                  render: (_: unknown, row: SupplierQuotationDetail) =>
                    supplierDisplayLabel(row.supplierTenantId),
                },
                {
                  title: t("common.total"),
                  dataIndex: "totalAmount",
                  key: "totalAmount",
                  align: "right",
                  render: (v: string, row: SupplierQuotationDetail) =>
                    money(v, row.currency),
                },
                {
                  title: t("common.status"),
                  key: "status",
                  render: (_: unknown, row: SupplierQuotationDetail) => (
                    <StatusTag status={row.status} />
                  ),
                },
                {
                  title: t("common.updated"),
                  dataIndex: "updatedAt",
                  key: "updatedAt",
                  render: (v: string) => formatDate(v, locale, true),
                },
              ]}
            />
          </div>
        ) : null}
        {quotes.length === 0 && !loading && openedAt ? (
          <Typography.Text type="secondary">
            {t("sourcingDetail.supplierQuotes.empty")}
          </Typography.Text>
        ) : (
          <>
            <Flex wrap gap="small" align="center" style={{ marginBottom: 12 }}>
              <Space wrap>
                <Button
                  type="primary"
                  disabled={selectedQuoteIds.length === 0 || bulkBusy}
                  onClick={() => openBulk("accepted")}
                >
                  {t("sourcingDetail.supplierQuotes.bulkAccept")} (
                  {selectedQuoteIds.length})
                </Button>
                <Button
                  danger
                  disabled={selectedQuoteIds.length === 0 || bulkBusy}
                  onClick={() => openBulk("rejected")}
                >
                  {t("sourcingDetail.supplierQuotes.bulkReject")} (
                  {selectedQuoteIds.length})
                </Button>
                {selectedQuoteIds.length > 0 ? (
                  <Button
                    type="text"
                    disabled={bulkBusy}
                    onClick={() => setSelectedQuoteIds([])}
                  >
                    {t("sourcingDetail.supplierQuotes.bulkClear")}
                  </Button>
                ) : null}
              </Space>
              <Typography.Text type="secondary">
                {selectedQuoteIds.length}{" "}
                {t("sourcingDetail.supplierQuotes.bulkSelected")} ·{" "}
                {t("sourcingDetail.supplierQuotes.bulkHint")}
              </Typography.Text>
            </Flex>
            <Table<SupplierQuotationDetail>
              rowKey="id"
              size="middle"
              pagination={false}
              loading={loading}
              columns={columns}
              dataSource={quotes}
              rowSelection={{
                selectedRowKeys: selectedQuoteIds,
                onChange: (keys) => setSelectedQuoteIds(keys.map(String)),
                getCheckboxProps: (quote) => ({
                  disabled:
                    quote.status !== "submitted" ||
                    Boolean(quote.buyerDecision),
                  title: t("sourcingDetail.supplierQuotes.bulkHint"),
                }),
              }}
              scroll={{ x: "max-content" }}
              expandable={{
                expandedRowRender: (quote) => (
                  <Space
                    direction="vertical"
                    size="middle"
                    style={{ width: "100%" }}
                  >
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "6px 32px",
                        padding: "2px 0 10px",
                      }}
                    >
                      <span>
                        <Typography.Text type="secondary">
                          {t("infoSurvey.field.currency")}:{" "}
                        </Typography.Text>
                        <Typography.Text strong>
                          {quote.currency}
                        </Typography.Text>
                      </span>
                      <span>
                        <Typography.Text type="secondary">
                          {t("supplier.quote.validityDate")}:{" "}
                        </Typography.Text>
                        <Typography.Text strong>
                          {formatDate(quote.validityDate, locale)}
                        </Typography.Text>
                      </span>
                      <span>
                        <Typography.Text type="secondary">
                          {t("terms.field.leadTime")}:{" "}
                        </Typography.Text>
                        <Typography.Text strong>
                          {quote.leadTimeDays != null
                            ? `${quote.leadTimeDays} ${t("terms.leadUnit.day")}`
                            : "—"}
                        </Typography.Text>
                      </span>
                      <span>
                        <Typography.Text type="secondary">
                          {t("common.total")}:{" "}
                        </Typography.Text>
                        <Typography.Text strong>
                          {money(quote.totalAmount, quote.currency)}
                        </Typography.Text>
                      </span>
                    </div>
                    {quote.buyerDecisionNote ? (
                      <div style={{ paddingBottom: 10 }}>
                        <Typography.Text strong>
                          {t("sourcingDetail.supplierQuotes.noteLabel")}:{" "}
                        </Typography.Text>
                        {quote.buyerDecisionNote}
                      </div>
                    ) : null}
                    <Flex justify="flex-start" align="center" wrap gap="middle">
                      <Space wrap>
                        <Select
                          allowClear
                          showSearch
                          optionFilterProp="label"
                          placeholder={t(
                            "sourcingDetail.supplierQuotes.cmpSelectItem",
                          )}
                          style={{ minWidth: 300, maxWidth: 460 }}
                          value={cmpItemFilter[quote.id]}
                          onChange={(v) =>
                            setCmpItemFilter((prev) => ({
                              ...prev,
                              [quote.id]: v,
                            }))
                          }
                          options={(quote.lines ?? []).map((l) => ({
                            value: l.sourcingEventLineId,
                            label: l.itemCode
                              ? `${l.itemCode} — ${l.itemName ?? l.description ?? ""}`
                              : (l.itemName ??
                                l.description ??
                                l.sourcingEventLineId),
                          }))}
                        />
                        <Select
                          mode="multiple"
                          allowClear
                          placeholder={t(
                            "sourcingDetail.supplierQuotes.cmpFilterLocation",
                          )}
                          style={{ minWidth: 240, maxWidth: 380 }}
                          value={cmpLocFilter[quote.id] ?? []}
                          onChange={(v) =>
                            setCmpLocFilter((prev) => ({
                              ...prev,
                              [quote.id]: v,
                            }))
                          }
                          options={cmpLocationsOf(quote).map((l) => ({
                            value: l.id,
                            label: l.name ? `${l.code} · ${l.name}` : l.code,
                          }))}
                        />
                        <Button
                          onClick={() => {
                            setCmpItemFilter((prev) => ({
                              ...prev,
                              [quote.id]: undefined,
                            }));
                            setCmpLocFilter((prev) => ({
                              ...prev,
                              [quote.id]: [],
                            }));
                            setCmpViewMode((prev) => ({
                              ...prev,
                              [quote.id]: "all",
                            }));
                          }}
                        >
                          {t("common.reset")}
                        </Button>
                      </Space>
                      <Divider type="vertical" />
                      <Space align="center" wrap>
                        <Typography.Text>
                          {t(
                            "sourcingDetail.supplierQuotes.cmpHighlightLocations",
                          )}
                        </Typography.Text>
                        <Switch
                          checked={highlightLocations}
                          onChange={setHighlightLocations}
                          aria-label={t(
                            "sourcingDetail.supplierQuotes.cmpHighlightLocations",
                          )}
                        />
                        <Segmented
                          value={cmpViewMode[quote.id] ?? "all"}
                          onChange={(v) =>
                            setCmpViewMode((prev) => ({
                              ...prev,
                              [quote.id]: v as "all" | "unit" | "shipping",
                            }))
                          }
                          options={[
                            { label: t("common.all"), value: "all" },
                            {
                              label: t(
                                "sourcingDetail.supplierQuotes.cmpViewUnitOnly",
                              ),
                              value: "unit",
                            },
                            {
                              label: t(
                                "sourcingDetail.supplierQuotes.cmpViewShippingOnly",
                              ),
                              value: "shipping",
                            },
                          ]}
                        />
                      </Space>
                    </Flex>
                    {(() => {
                      const sum = cmpSummaryOf(quote);
                      return (
                        <div
                          style={{
                            border: "1px solid #f0f0f0",
                            background: "#fafafa",
                            borderRadius: 8,
                            padding: "10px 12px",
                          }}
                        >
                          <Flex wrap gap={24} align="center">
                            <span>
                              <Typography.Text type="secondary">
                                {t(
                                  "sourcingDetail.supplierQuotes.cmpPreviousQuotationAmount",
                                )}
                                :{" "}
                              </Typography.Text>
                              <Typography.Text strong>
                                {money(sum.previous.toFixed(2), quote.currency)}
                              </Typography.Text>
                            </span>
                            <span>
                              <Typography.Text type="secondary">
                                {t(
                                  "sourcingDetail.supplierQuotes.cmpNegotiatedQuotationAmount",
                                )}
                                :{" "}
                              </Typography.Text>
                              <Typography.Text strong>
                                {money(
                                  sum.negotiated.toFixed(2),
                                  quote.currency,
                                )}
                              </Typography.Text>
                            </span>
                            <span>
                              <Typography.Text type="secondary">
                                {t(
                                  "sourcingDetail.supplierQuotes.cmpTotalDifference",
                                )}
                                :{" "}
                              </Typography.Text>
                              <Typography.Text
                                type={
                                  sum.diff < 0
                                    ? "success"
                                    : sum.diff > 0
                                      ? "danger"
                                      : undefined
                                }
                                strong
                              >
                                {money(sum.diff.toFixed(2), quote.currency)}
                              </Typography.Text>
                            </span>
                            <span>
                              <Typography.Text type="secondary">
                                {t(
                                  "sourcingDetail.supplierQuotes.cmpReductionPct",
                                )}
                                :{" "}
                              </Typography.Text>
                              <Typography.Text
                                type={
                                  sum.reductionPct > 0
                                    ? "success"
                                    : sum.reductionPct < 0
                                      ? "danger"
                                      : undefined
                                }
                                strong
                              >
                                {sum.reductionPct > 0 ? "+" : ""}
                                {sum.reductionPct.toFixed(1)}%
                              </Typography.Text>
                            </span>
                            <span>
                              <Typography.Text type="secondary">
                                {t(
                                  "sourcingDetail.supplierQuotes.cmpTotalItems",
                                )}
                                :{" "}
                              </Typography.Text>
                              <Typography.Text strong>
                                {sum.totalItems}
                              </Typography.Text>
                            </span>
                            <span>
                              <Typography.Text type="secondary">
                                {t(
                                  "sourcingDetail.supplierQuotes.cmpTotalLocations",
                                )}
                                :{" "}
                              </Typography.Text>
                              <Typography.Text strong>
                                {sum.totalLocations}
                              </Typography.Text>
                            </span>
                            <span>
                              <Typography.Text type="secondary">
                                {t(
                                  "sourcingDetail.supplierQuotes.cmpNegotiatedScope",
                                )}
                                :{" "}
                              </Typography.Text>
                              <Typography.Text strong>
                                {sum.negotiatedScopeCount}/{sum.totalItems}
                              </Typography.Text>
                            </span>
                          </Flex>
                        </div>
                      );
                    })()}

                    {highlightLocations && cmpLocationsOf(quote).length ? (
                      <Flex wrap gap={4}>
                        {cmpLocationsOf(quote).map((l, i) => {
                          const z = zoneColor(i);
                          return (
                            <Tag
                              key={l.id}
                              style={{
                                backgroundColor: z.bg,
                                color: z.text,
                                borderColor: z.border,
                              }}
                            >
                              {l.code}
                            </Tag>
                          );
                        })}
                      </Flex>
                    ) : null}
                    <Table<SupplierQuotationLineDetail>
                      bordered
                      className="cmp-matrix-table"
                      rowKey="sourcingEventLineId"
                      size="small"
                      pagination={false}
                      columns={cmpColumnsByQuote.get(quote.id) ?? []}
                      dataSource={(quote.lines ?? []).filter((line) => {
                        const selectedItem = cmpItemFilter[quote.id];
                        return (
                          !selectedItem ||
                          line.sourcingEventLineId === selectedItem
                        );
                      })}
                      scroll={{
                        x: columnsScrollX(
                          cmpColumnsByQuote.get(quote.id) ?? [],
                        ),
                      }}
                    />
                  </Space>
                ),
              }}
            />
          </>
        )}
      </Card>

      <Modal
        open={target != null}
        title={
          target
            ? `${t(
                target.decision === "accepted"
                  ? "sourcingDetail.supplierQuotes.confirmAccept"
                  : "sourcingDetail.supplierQuotes.confirmReject",
              )} — ${targetQuote?.documentNumber ?? ""}`
            : undefined
        }
        onOk={() => void confirmDecision()}
        onCancel={() => setTarget(null)}
        confirmLoading={busy}
        okText={
          target?.decision === "accepted"
            ? t("sourcingDetail.supplierQuotes.accept")
            : t("sourcingDetail.supplierQuotes.reject")
        }
        okButtonProps={
          target?.decision === "rejected" ? { danger: true } : undefined
        }
        destroyOnHidden
      >
        <Space direction="vertical" size="middle" style={{ width: "100%" }}>
          {targetQuote ? (
            <Descriptions size="small" column={2} bordered>
              <Descriptions.Item label={t("sourcingDetail.col.quote")}>
                {targetQuote.documentNumber}
              </Descriptions.Item>
              <Descriptions.Item label={t("sourcingDetail.col.supplier")}>
                {supplierDisplayLabel(targetQuote.supplierTenantId)}
              </Descriptions.Item>
              <Descriptions.Item label={t("common.total")} span={2}>
                <Typography.Text strong>
                  {money(targetQuote.totalAmount, targetQuote.currency)}
                </Typography.Text>
              </Descriptions.Item>
            </Descriptions>
          ) : null}
          <div>
            <Typography.Text strong>
              {t("sourcingDetail.supplierQuotes.noteLabel")}
            </Typography.Text>
            <Input.TextArea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t("sourcingDetail.supplierQuotes.notePlaceholder")}
              rows={3}
              maxLength={1000}
              style={{ marginTop: 8 }}
            />
          </div>
        </Space>
      </Modal>

      <Modal
        open={bulkDecision != null}
        title={
          bulkDecision === "accepted"
            ? t("sourcingDetail.supplierQuotes.bulkTitleAccept")
            : bulkDecision === "rejected"
              ? t("sourcingDetail.supplierQuotes.bulkTitleReject")
              : ""
        }
        onOk={() => void confirmBulk()}
        onCancel={() => {
          if (!bulkBusy) {
            setBulkDecision(null);
            setBulkNote("");
          }
        }}
        confirmLoading={bulkBusy}
        closable={!bulkBusy}
        maskClosable={!bulkBusy}
        okText={
          bulkDecision === "accepted"
            ? `${t("sourcingDetail.supplierQuotes.bulkAccept")} (${selectedQuoteIds.length})`
            : bulkDecision === "rejected"
              ? `${t("sourcingDetail.supplierQuotes.bulkReject")} (${selectedQuoteIds.length})`
              : ""
        }
        okButtonProps={
          bulkDecision === "rejected" ? { danger: true } : undefined
        }
        destroyOnHidden
      >
        <Space direction="vertical" size="middle" style={{ width: "100%" }}>
          <div
            style={{
              maxHeight: 180,
              overflowY: "auto",
              border: "1px solid var(--color-border)",
              borderRadius: 6,
              padding: "8px 12px",
            }}
          >
            <Space direction="vertical" size={2}>
              {selectedQuoteIds.map((qid) => {
                const q = quotes.find((x) => x.id === qid);
                return (
                  <Typography.Text key={qid}>
                    {q?.documentNumber ?? qid.slice(0, 8)} ·{" "}
                    {supplierDisplayLabel(q?.supplierTenantId)}
                    {q ? ` · ${money(q.totalAmount, q.currency)}` : ""}
                  </Typography.Text>
                );
              })}
            </Space>
          </div>
          <div>
            <Typography.Text strong>
              {t("sourcingDetail.supplierQuotes.noteLabel")}
            </Typography.Text>
            <Input.TextArea
              value={bulkNote}
              onChange={(e) => setBulkNote(e.target.value)}
              placeholder={t("sourcingDetail.supplierQuotes.notePlaceholder")}
              rows={3}
              maxLength={1000}
              style={{ marginTop: 8 }}
            />
          </div>
        </Space>
      </Modal>

      <Modal
        open={negQuote != null}
        title={`${t("sourcingDetail.supplierQuotes.negotiateTitle")} — ${negQuote?.documentNumber ?? ""}`}
        onCancel={closeNegotiation}
        width="96vw"
        centered
        destroyOnHidden
        styles={{
          body: {
            maxHeight: "calc(90vh - 120px)",
            overflowY: "auto",
            paddingRight: 4,
          },
        }}
        footer={
          <Flex justify="space-between" align="center" wrap gap="small">
            <Space wrap>
              <Typography.Text type="secondary">
                {t("sourcingDetail.supplierQuotes.negotiateSelectedItems")}:{" "}
                <Typography.Text strong>{negChecked.length}</Typography.Text>
              </Typography.Text>
              <Typography.Text type="secondary">
                {t("sourcingDetail.supplierQuotes.negotiateEstimatedSavings")}:{" "}
                <Typography.Text type={negSavingsType} strong>
                  {money(negSummary.savings.toFixed(2), negCurrency)} (
                  {negSummary.savings > 0 ? "+" : ""}
                  {negSummary.pct.toFixed(1)}%)
                </Typography.Text>
              </Typography.Text>
              {negChecked.length > 0 && !negPayloadLines.length ? (
                <Typography.Text type="warning">
                  {t("sourcingDetail.supplierQuotes.negotiateEmpty")}
                </Typography.Text>
              ) : null}
            </Space>
            <Space>
              <Button onClick={closeNegotiation}>{t("common.cancel")}</Button>
              <Button
                type="primary"
                disabled={
                  !negCanSend ||
                  negQuote?.status !== "submitted" ||
                  !!negQuote?.buyerDecision
                }
                loading={negBusy}
                onClick={() => setConfirmNegOpen(true)}
              >
                {t("sourcingDetail.supplierQuotes.negotiateSend")}
              </Button>
            </Space>
          </Flex>
        }
      >
        <Space direction="vertical" size="middle" style={{ width: "100%" }}>
          <div
            style={{
              background: "#fafafa",
              border: "1px solid #f0f0f0",
              borderRadius: 8,
              padding: "10px 12px",
            }}
          >
            <Flex wrap gap={24}>
              <span>
                <Typography.Text type="secondary">RFQ: </Typography.Text>
                <Typography.Text strong>
                  {eventDocumentNumber ?? "—"}
                </Typography.Text>
              </span>
              <span>
                <Typography.Text type="secondary">
                  {t("sourcingDetail.col.quote")}:{" "}
                </Typography.Text>
                <Typography.Text strong>
                  {negQuote?.documentNumber ?? "—"}
                </Typography.Text>
              </span>
              <span>
                <Typography.Text type="secondary">
                  {t("sourcingDetail.col.supplier")}:{" "}
                </Typography.Text>
                <Typography.Text strong>{negSupplierName}</Typography.Text>
              </span>
              <span>
                <Typography.Text type="secondary">
                  {t("infoSurvey.field.currency")}:{" "}
                </Typography.Text>
                <Typography.Text strong>{negCurrency}</Typography.Text>
              </span>
              <span>
                <Typography.Text type="secondary">
                  {t(
                    "sourcingDetail.supplierQuotes.negotiateQuotationRevision",
                  )}
                  :{" "}
                </Typography.Text>
                <Typography.Text strong>
                  {negQuote ? `v${negQuote.revisionNumber}` : "—"}
                </Typography.Text>
              </span>
              <span>
                <Typography.Text type="secondary">
                  {t("common.status")}:{" "}
                </Typography.Text>
                {negQuote ? <StatusTag status={negQuote.status} /> : "—"}
              </span>
            </Flex>
          </div>

          <div
            style={{
              border: "1px solid #f0f0f0",
              borderRadius: 8,
              padding: "10px 12px",
            }}
          >
            <Flex wrap gap={32}>
              <span>
                <Typography.Text type="secondary">
                  {t("sourcingDetail.supplierQuotes.negotiateCurrentAmount")}
                  :{" "}
                </Typography.Text>
                <Typography.Text strong>
                  {money(negSummary.current.toFixed(2), negCurrency)}
                </Typography.Text>
              </span>
              <span>
                <Typography.Text type="secondary">
                  {t("sourcingDetail.supplierQuotes.negotiateTargetAmount")}
                  :{" "}
                </Typography.Text>
                <Typography.Text strong>
                  {money(negSummary.target.toFixed(2), negCurrency)}
                </Typography.Text>
              </span>
              <span>
                <Typography.Text type="secondary">
                  {t("sourcingDetail.supplierQuotes.negotiateEstimatedSavings")}
                  :{" "}
                </Typography.Text>
                <Typography.Text type={negSavingsType} strong>
                  {money(negSummary.savings.toFixed(2), negCurrency)} (
                  {negSummary.savings > 0 ? "+" : ""}
                  {negSummary.pct.toFixed(1)}%)
                </Typography.Text>
              </span>
              <span>
                <Typography.Text type="secondary">
                  {t("sourcingDetail.supplierQuotes.negotiateScopeSelected")}
                  :{" "}
                </Typography.Text>
                <Typography.Text strong>
                  {negChecked.length}/{negQuote?.lines?.length ?? 0}
                </Typography.Text>
              </span>
            </Flex>
            <Typography.Text
              type="secondary"
              style={{ display: "block", marginTop: 6 }}
            >
              {t("sourcingDetail.supplierQuotes.negotiateSavingsNote")}
            </Typography.Text>
          </div>

          <Flex justify="space-between" align="center" wrap gap="small">
            <Space wrap>
              <Button
                size="small"
                disabled={allNegChecked}
                onClick={() => toggleAllNegLines(true)}
              >
                {t("sourcingDetail.supplierQuotes.negotiateSelectAll")}
              </Button>
              <Button
                size="small"
                disabled={!negChecked.length}
                onClick={() => toggleAllNegLines(false)}
              >
                {t("sourcingDetail.supplierQuotes.negotiateClearSelection")}
              </Button>
              <Button
                size="small"
                disabled={!negChecked.length}
                onClick={resetNegTargets}
              >
                {t("sourcingDetail.supplierQuotes.negotiateResetTargets")}
              </Button>
            </Space>
            <Space wrap align="center">
              <Typography.Text type="secondary">
                {t("sourcingDetail.supplierQuotes.negotiateUnitDiscount")}
              </Typography.Text>
              <InputNumber
                min={0}
                max={100}
                precision={1}
                step={1}
                style={{ width: 90, height: 32 }}
                placeholder="%"
                value={
                  negDiscount !== "" && Number.isFinite(Number(negDiscount))
                    ? Number(negDiscount)
                    : undefined
                }
                onChange={(v) => setNegDiscount(v?.toString() ?? "")}
                aria-label={t(
                  "sourcingDetail.supplierQuotes.negotiateUnitDiscount",
                )}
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
                {t("sourcingDetail.supplierQuotes.negotiateApplyDiscount")}
              </Button>
              <Typography.Text type="secondary">
                {t("sourcingDetail.supplierQuotes.negotiateShipDiscount")}
              </Typography.Text>
              <InputNumber
                min={0}
                max={100}
                precision={1}
                step={1}
                style={{ width: 90, height: 32 }}
                placeholder="%"
                value={
                  negShipDiscount !== "" &&
                  Number.isFinite(Number(negShipDiscount))
                    ? Number(negShipDiscount)
                    : undefined
                }
                onChange={(v) => setNegShipDiscount(v?.toString() ?? "")}
                aria-label={t(
                  "sourcingDetail.supplierQuotes.negotiateShipDiscount",
                )}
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
                {t("sourcingDetail.supplierQuotes.negotiateApplyDiscount")}
              </Button>
            </Space>
          </Flex>

          <Table<SupplierQuotationLineDetail>
            bordered
            className="cmp-matrix-table"
            size="small"
            rowKey="sourcingEventLineId"
            pagination={false}
            columns={negColumns}
            dataSource={negQuote?.lines ?? []}
            scroll={{ x: "max-content" }}
          />

          <div>
            <Typography.Text strong>
              {t("terms.negotiationSection")}
            </Typography.Text>
            <Flex wrap gap={16} style={{ marginTop: 8 }}>
              <div style={{ flex: "1 1 300px", minWidth: 260 }}>
                <Typography.Text type="secondary">
                  {t(
                    "sourcingDetail.supplierQuotes.negotiateCurrentPaymentTerm",
                  )}
                  : {currentPaymentTermLabel}
                </Typography.Text>
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  style={{ width: "100%", marginTop: 6 }}
                  placeholder={t("terms.paymentTerm")}
                  value={negPaymentTermId}
                  onChange={(v) => setNegPaymentTermId(v)}
                  options={activePaymentTerms.map((x) => ({
                    value: x.id,
                    label: `${x.code} — ${x.name}`,
                  }))}
                />
              </div>
              <div style={{ flex: "1 1 220px", minWidth: 200 }}>
                <Typography.Text type="secondary">
                  {t("sourcingDetail.supplierQuotes.negotiateCurrentLeadTime")}:{" "}
                  {negQuote?.leadTimeDays != null
                    ? `${negQuote.leadTimeDays} ${t("terms.leadUnit.day")}`
                    : "—"}
                </Typography.Text>
                <InputNumber
                  min={0}
                  precision={0}
                  placeholder={t("terms.field.leadTime")}
                  value={negLeadDays}
                  onChange={(v) => setNegLeadDays(v ?? undefined)}
                  style={{ width: "100%", marginTop: 6 }}
                />
              </div>
            </Flex>
          </div>

          <div>
            <Typography.Text strong>
              {t("sourcingDetail.supplierQuotes.noteLabel")}
            </Typography.Text>
            <Input.TextArea
              value={negNote}
              onChange={(e) => setNegNote(e.target.value)}
              placeholder={t("sourcingDetail.supplierQuotes.notePlaceholder")}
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
        title={t("sourcingDetail.supplierQuotes.negotiateConfirmTitle")}
        onOk={() => void confirmNegotiate()}
        onCancel={() => setConfirmNegOpen(false)}
        confirmLoading={negBusy}
        okButtonProps={{ disabled: negBusy || !negPayloadLines.length }}
        okText={t("sourcingDetail.supplierQuotes.negotiateSend")}
        cancelText={t("common.cancel")}
        width={640}
        centered
        destroyOnHidden
      >
        <Space direction="vertical" size="middle" style={{ width: "100%" }}>
          <Descriptions size="small" column={2} bordered>
            <Descriptions.Item
              label={t("sourcingDetail.col.supplier")}
              span={2}
            >
              {negSupplierName}
            </Descriptions.Item>
            <Descriptions.Item label={t("sourcingDetail.col.quote")} span={2}>
              {negQuote?.documentNumber ?? "—"}
            </Descriptions.Item>
            <Descriptions.Item
              label={t("sourcingDetail.supplierQuotes.negotiateSelectedItems")}
            >
              {negPayloadLines.length}
            </Descriptions.Item>
            <Descriptions.Item
              label={t("sourcingDetail.supplierQuotes.negotiateTermsSummary")}
            >
              {[
                ...(negPaymentTermId
                  ? [
                      `${t("terms.paymentTerm")}: ${
                        activePaymentTerms.find(
                          (x) => x.id === negPaymentTermId,
                        )?.code ?? negPaymentTermId
                      }`,
                    ]
                  : []),
                ...(negLeadDays !== undefined
                  ? [
                      `${t("terms.field.leadTime")}: ${negLeadDays} ${t("terms.leadUnit.day")}`,
                    ]
                  : []),
              ].join(" · ") ||
                t("sourcingDetail.supplierQuotes.negotiateTermsNone")}
            </Descriptions.Item>
            <Descriptions.Item
              label={t("sourcingDetail.supplierQuotes.negotiateCurrentAmount")}
            >
              {money(negSummary.current.toFixed(2), negCurrency)}
            </Descriptions.Item>
            <Descriptions.Item
              label={t("sourcingDetail.supplierQuotes.negotiateTargetAmount")}
            >
              {money(negSummary.target.toFixed(2), negCurrency)}
            </Descriptions.Item>
            <Descriptions.Item
              label={t(
                "sourcingDetail.supplierQuotes.negotiateEstimatedSavings",
              )}
              span={2}
            >
              <Typography.Text type={negSavingsType} strong>
                {money(negSummary.savings.toFixed(2), negCurrency)} (
                {negSummary.savings > 0 ? "+" : ""}
                {negSummary.pct.toFixed(1)}%)
              </Typography.Text>
            </Descriptions.Item>
          </Descriptions>
          <Typography.Text type="secondary">
            {t("sourcingDetail.supplierQuotes.negotiateSavingsNote")}
          </Typography.Text>
        </Space>
      </Modal>
    </>
  );
}
