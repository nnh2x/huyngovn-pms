import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  Alert,
  App as AntApp,
  Button,
  Card,
  Checkbox,
  DatePicker,
  Flex,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Progress,
  Select,
  Radio,
  Space,
  Steps,
  Switch,
  Table,
  Tag,
  Tabs,
  Tooltip,
  Typography,
} from "antd";
import type { TableColumnsType } from "antd";
import { CheckOutlined, LockOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { useSourcingInvitationsApi } from "../../api/sourcing-invitations";
import { useSupplierQuotationsApi } from "../../api/supplier-quotations";
import { useProcurementTermsApi } from "../../api/procurement-terms";
import type {
  DeliveryTerm,
  PaymentTerm,
  TermResponseStatus,
} from "../../types/procurement-terms";
import {
  deliveryOptionsOf,
  leadTimeSummary,
  paymentOptionsOf,
  paymentScheduleSummary,
} from "../../types/procurement-terms";
import {
  CategoryTag,
  SemanticTag,
  StatusTag,
  TrendIndicator,
} from "../../components/layout/StatusTag";
import { EnterpriseTable } from "../../components/ui/EnterpriseTable";
import { ErrorState } from "../../components/ui/ErrorState";
import { LoadingSkeleton } from "../../components/ui/LoadingSkeleton";
import { PageHeader } from "../../components/ui/PageHeader";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n/LocaleProvider";
import type {
  QuoteFormContext,
  SupplierQuotationDetail,
  DeliveryLocationRef,
  AllocationLocationRef,
  QuotationLatestNegotiation,
  QuotationNegotiationHistoryEntry,
} from "../../types/sourcing";
import {
  formatDate,
  formatMoney,
  moneyInputFormatter,
  moneyInputParser,
} from "../../utils/format";
import { payloadFromToken } from "../../utils/auth-token";
import { QuotationDetailView } from "../../components/quotation-entry/QuotationDetailView";
import { QuotationFinancialSummary } from "../../components/quotation-entry/QuotationFinancialSummary";
import {
  QuotationViewSwitcher,
  useQuotationViewMode,
} from "../../components/quotation-entry/QuotationViewSwitcher";
import { summarizeQuotation } from "../../components/quotation-entry/calculations";
import type {
  LinesUpdater,
  QuotationEntryLine,
} from "../../components/quotation-entry/types";
import { PortalRole } from "../../types/enums";
import { useInformationSurveyApi } from "../../api/information-survey";
import { QuotationRfqRequirementsDrawer } from "../../components/information-survey/QuotationRfqRequirementsDrawer";
import {
  CompletionTag,
  completionProgressColor,
  completionProgressTextType,
  RequirementLevelTag,
} from "../../components/information-survey/rfq-requirement-shared";
import type { QuotationRequirementsContext } from "../../types/information-survey";

function formatIntQty(value?: string | null): string {
  if (value == null) return "\u2014";
  const n = Number(value);
  return Number.isFinite(n) ? String(Math.trunc(n)) : String(value);
}

function renderVariance(
  before: string | null | undefined,
  after: string | null | undefined,
  currency: string,
  locale: "vi" | "en",
) {
  if (before == null || after == null) return "—";
  const diff = Number(after) - Number(before);
  if (!Number.isFinite(diff)) return "—";
  if (diff === 0) {
    return (
      <Typography.Text type="secondary">
        {formatMoney(0, currency, locale)}
      </Typography.Text>
    );
  }
  return (
    <Typography.Text
      strong
      style={{ color: diff < 0 ? "#389e0d" : "#cf1322", whiteSpace: "nowrap" }}
    >
      {formatMoney(diff, currency, locale)}
    </Typography.Text>
  );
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

type LineInput = {
  sourcingEventLineId: string;
  lineNumber: number;
  amount: string;
  unitPrice: string;
  quantity?: string;
  description?: string | null;
  neededByDate?: string | null;
  expectedDeliveryDate?: string | null;
  lineType?: string | null;
  deliveryLocation?: DeliveryLocationRef | null;
  deliveryLocations?: AllocationLocationRef[];
  /** Supplier-entered shipping fee per allocation, parallel to deliveryLocations. */
  deliveryFeeAmounts?: string[];
  /** Latest buyer negotiation proposal for this line, when present. */
  latestNegotiation?: QuotationLatestNegotiation | null;
};

export function SupplierQuotationEditorPage() {
  const {
    getSupplierQuotation,
    createSupplierQuotation,
    updateSupplierQuotationDraft,
    submitSupplierQuotation,
    reviseSupplierQuotation,
    respondNegotiationQuotation,
    listMySupplierQuotations,
  } = useSupplierQuotationsApi();
  const { getInvitationQuoteForm } = useSourcingInvitationsApi();
  const infoApi = useInformationSurveyApi();

  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const invitationId = searchParams.get("invitationId");
  const isCreate = id === "new";
  const { session } = useAuth();
  const { t, locale } = useI18n();
  const { message } = AntApp.useApp();
  const termsApi = useProcurementTermsApi();
  const navigate = useNavigate();

  const [quote, setQuote] = useState<SupplierQuotationDetail | null>(null);
  const [formCtx, setFormCtx] = useState<QuoteFormContext | null>(null);
  const [currency, setCurrency] = useState("VND");
  const [validityDate, setValidityDate] = useState("2030-12-31");
  const [leadTimeDays, setLeadTimeDays] = useState(14);
  const [lines, setLines] = useState<LineInput[]>([]);

  // Shared quotation-entry adapter: the supplier editor keeps LineInput
  // as its source of truth; the shared detail view reads/writes through
  // this mapping so both views always edit the same data.
  const toEntryLines = (src: LineInput[]): QuotationEntryLine[] =>
    src.map((l) => ({
      eventLineId: l.sourcingEventLineId,
      description: l.description ?? `#${l.lineNumber}`,
      quantity: l.quantity ?? null,
      unitPrice: l.unitPrice,
      neededByDate: l.neededByDate ?? "",
      expectedDeliveryDate: l.expectedDeliveryDate ?? "",
      fees: (l.deliveryLocations ?? []).map((loc, i) => ({
        deliveryLocationId: loc.id,
        code: loc.code,
        name: loc.name,
        address: loc.address ?? "",
        quantity: loc.quantity ?? null,
        feeAmount: l.deliveryFeeAmounts?.[i] ?? "",
      })),
    }));

  const entryLines = useMemo(() => toEntryLines(lines), [lines]);
  const entrySummary = useMemo(
    () => summarizeQuotation(entryLines),
    [entryLines],
  );

  const handleEntryLinesChange: LinesUpdater = (updater) => {
    setLines((prev) => {
      const nextEntry = updater(toEntryLines(prev));
      const byId = new Map(nextEntry.map((e) => [e.eventLineId, e]));
      return prev.map((l) => {
        const e = byId.get(l.sourcingEventLineId);
        if (!e) return l;
        return {
          ...l,
          unitPrice: e.unitPrice,
          neededByDate: e.neededByDate || null,
          expectedDeliveryDate: e.expectedDeliveryDate || null,
          deliveryFeeAmounts: (l.deliveryLocations ?? []).map(
            (loc) =>
              e.fees.find((f) => f.deliveryLocationId === loc.id)?.feeAmount ??
              "",
          ),
        };
      });
    });
  };

  const entryUserId =
    (payloadFromToken(session?.token ?? "") as { sub?: string } | null)?.sub ??
    session?.email ??
    "anon";
  const [quotationView, setQuotationView] = useQuotationViewMode(
    PortalRole.Supplier,
    entryUserId,
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<"save" | "submit" | "revise" | null>(null);
  const [respSelected, setRespSelected] = useState<string[]>([]);
  const [respAccepted, setRespAccepted] = useState<Record<string, boolean>>({});
  const [respCounterUnit, setRespCounterUnit] = useState<
    Record<string, string>
  >({});
  const [respCounterFees, setRespCounterFees] = useState<
    Record<string, Record<string, string>>
  >({});
  const [respNote, setRespNote] = useState("");
  const [respBusy, setRespBusy] = useState(false);
  const [showPriceComparison, setShowPriceComparison] = useState(false);
  const [activePaymentTerms, setActivePaymentTerms] = useState<PaymentTerm[]>(
    [],
  );
  const [activeDeliveryTerms, setActiveDeliveryTerms] = useState<
    DeliveryTerm[]
  >([]);
  const [payStatus, setPayStatus] = useState<TermResponseStatus>("accepted");
  const [payProposedTermId, setPayProposedTermId] = useState<
    string | undefined
  >(undefined);
  const [payRemark, setPayRemark] = useState("");
  const [delStatus, setDelStatus] = useState<TermResponseStatus>("accepted");
  const [delProposedTermId, setDelProposedTermId] = useState<
    string | undefined
  >(undefined);
  const [delLeadDays, setDelLeadDays] = useState<number | undefined>(undefined);
  const [delRemark, setDelRemark] = useState("");

  useEffect(() => {
    if (!session?.token) return;
    void Promise.allSettled([
      termsApi.listActivePaymentTerms(),
      termsApi.listActiveDeliveryTerms(),
    ]).then(([pRes, dRes]) => {
      if (pRes.status === "fulfilled") setActivePaymentTerms(pRes.value);
      if (dRes.status === "fulfilled") setActiveDeliveryTerms(dRes.value);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.token]);
  const [reqCtx, setReqCtx] = useState<QuotationRequirementsContext | null>(
    null,
  );
  const [stageKey, setStageKey] = useState<
    "requirements" | "commercial" | "review"
  >("commercial");
  const stageInitRef = useRef(false);
  const [reqDrawer, setReqDrawer] = useState<{
    open: boolean;
    reqId: string | null;
  }>({
    open: false,
    reqId: null,
  });

  const refreshReqCtx = useCallback(
    async (quotationId: string) => {
      try {
        const ctx = await infoApi.getQuotationRequirements(quotationId);
        setReqCtx(ctx);
        return ctx;
      } catch {
        setReqCtx(null);
        return null;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [infoApi],
  );

  const windowStart =
    formCtx?.responseStartAt ?? quote?.responseStartAt ?? null;
  const windowEnd =
    formCtx?.responseDeadline ?? quote?.responseDeadline ?? null;
  const nowMs = Date.now();
  const beforeWindow = windowStart
    ? nowMs < new Date(windowStart).getTime()
    : false;
  const afterWindow = windowEnd ? nowMs > new Date(windowEnd).getTime() : false;
  const rfqCancelled =
    formCtx?.eventStatus === "cancelled" ||
    quote?.status === "cancelled" ||
    quote?.sourcingEventStatus === "cancelled";
  const rfqCancellationPending = Boolean(
    formCtx?.cancellationPendingApproval ??
    quote?.cancellationPendingApproval ??
    false,
  );
  const rfqSupplierMessage =
    formCtx?.cancellationSupplierMessage ??
    quote?.cancellationSupplierMessage ??
    null;
  const editable =
    (quote?.status === "draft" || isCreate) &&
    !beforeWindow &&
    !afterWindow &&
    !rfqCancelled &&
    !rfqCancellationPending;
  const paymentReq = quote?.paymentTerms ?? formCtx?.paymentTerms ?? null;
  const deliveryReq = quote?.deliveryTerms ?? formCtx?.deliveryTerms ?? null;
  const paymentOptions = paymentOptionsOf(paymentReq);
  const deliveryOptions = deliveryOptionsOf(deliveryReq);
  const paymentOptionIds = paymentOptions.map((o) => o.termId).join(",");
  const deliveryOptionIds = deliveryOptions.map((o) => o.termId).join(",");

  const reqCtxByLine = useMemo(() => {
    const map = new Map<
      string,
      NonNullable<typeof reqCtx>["lines"][number]["requirements"]
    >();
    for (const l of reqCtx?.lines ?? [])
      map.set(l.sourcingEventLineId, l.requirements);
    return map;
  }, [reqCtx]);
  const hasReqs =
    (reqCtx?.lines.some((l) => l.requirements.length) ?? false) ||
    (formCtx?.lines.some((l) => l.requirements?.length) ?? false);
  const stageKeys: Array<"requirements" | "commercial" | "review"> = hasReqs
    ? ["requirements", "commercial", "review"]
    : ["commercial", "review"];
  const requiredIncompleteCount = reqCtx
    ? reqCtx.lines
        .flatMap((l) => l.requirements)
        .filter(
          (r) =>
            r.requirementLevel === "required" &&
            r.completionStatus !== "completed",
        ).length
    : formCtx
      ? formCtx.lines
          .flatMap((l) => l.requirements ?? [])
          .filter((r) => r.requirementLevel === "required").length
      : 0;
  const commercialMissing =
    lines.length === 0 ||
    lines.some(
      (l) => !l.unitPrice || Number(l.unitPrice) <= 0 || !l.neededByDate,
    );
  const commercialComplete = !commercialMissing;
  const stageStatusOf = (k: (typeof stageKeys)[number]) => {
    if (k === "requirements") {
      return requiredIncompleteCount === 0 ? "finish" : "process";
    }
    if (k === "commercial") {
      if (requiredIncompleteCount > 0) return "wait";
      return commercialComplete ? "finish" : "process";
    }
    return requiredIncompleteCount > 0 || !commercialComplete
      ? "wait"
      : "process";
  };
  const stepItems = stageKeys.map((k) => {
    const st = stageStatusOf(k);
    const locked =
      (k === "commercial" && requiredIncompleteCount > 0) ||
      (k === "review" && (requiredIncompleteCount > 0 || !commercialComplete));
    return {
      title: t(
        k === "requirements"
          ? "sourcing.suppliers.stageRequirements"
          : k === "commercial"
            ? "sourcing.suppliers.stageCommercial"
            : "sourcing.suppliers.stageReview",
      ),
      status: st as "wait" | "process" | "finish",
      icon:
        st === "finish" ? (
          <CheckOutlined />
        ) : locked ? (
          <LockOutlined />
        ) : undefined,
    };
  });
  const currentStageIdx = Math.max(0, stageKeys.indexOf(stageKey));
  const showStageNav = !loading;

  // Resume at the furthest valid stage from actual saved data (once).
  useEffect(() => {
    if (stageInitRef.current) return;
    if (isCreate) {
      if (!formCtx) return;
      stageInitRef.current = true;
      setStageKey(requiredIncompleteCount > 0 ? "requirements" : "commercial");
      return;
    }
    if (!quote || !reqCtx) return;
    stageInitRef.current = true;
    // A quotation under negotiation must open on the negotiation
    // panel (commercial stage), not auto-resume at Review; once the
    // supplier has responded, open the negotiation history tab.
    if (quote.negotiationStatus === "negotiating") {
      setStageKey("commercial");
      return;
    }
    if (quote.negotiationStatus === "negotiated" && !searchParams.get("tab")) {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("tab", "history");
          return next;
        },
        { replace: true },
      );
    }
    if (requiredIncompleteCount > 0) setStageKey("requirements");
    else if (commercialComplete) setStageKey("review");
    else setStageKey("commercial");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quote?.id, formCtx && !isCreate ? null : formCtx, reqCtx]);

  const ctxReqOf = (reqId: string) =>
    reqCtx?.lines
      .flatMap((l) => l.requirements)
      .find((x) => x.rfqLineRequirementId === reqId);

  const reqRows = lines.map((line, index) => {
    const reqs =
      reqCtxByLine.get(line.sourcingEventLineId) ??
      formCtx?.lines.find((l) => l.id === line.sourcingEventLineId)
        ?.requirements ??
      [];
    const requiredReqs = reqs.filter((r) => r.requirementLevel === "required");
    const progress = requiredReqs.length
      ? Math.round(
          requiredReqs.reduce(
            (acc, r) => acc + (ctxReqOf(r.rfqLineRequirementId)?.progress ?? 0),
            0,
          ) / requiredReqs.length,
        )
      : 100;
    const status =
      requiredReqs.length &&
      requiredReqs.every(
        (r) =>
          ctxReqOf(r.rfqLineRequirementId)?.completionStatus === "completed",
      )
        ? "completed"
        : reqs.some((r) => {
              const st = ctxReqOf(r.rfqLineRequirementId)?.completionStatus;
              return st && st !== "not_started";
            })
          ? "in_progress"
          : "not_started";
    return { line, index, reqs, progress, status };
  });

  const reqStageColumnsEditor: TableColumnsType<(typeof reqRows)[number]> = [
    {
      title: "#",
      key: "index",
      width: 48,
      align: "center",
      render: (_: unknown, row: (typeof reqRows)[number]) => row.index + 1,
    },
    {
      title: t("rfq.col.item"),
      key: "item",
      width: 300,
      render: (_: unknown, row: (typeof reqRows)[number]) => (
        <strong>{row.line.description || "—"}</strong>
      ),
    },
    {
      title: t("sourcing.suppliers.colReqTemplates"),
      key: "templates",
      width: 220,
      render: (_: unknown, row: (typeof reqRows)[number]) =>
        row.reqs.length ? (
          <Space size={4} wrap>
            {row.reqs.map((r) => (
              <CategoryTag key={r.rfqLineRequirementId}>
                {r.templateName ?? r.rfqLineRequirementId.slice(0, 8)}
              </CategoryTag>
            ))}
          </Space>
        ) : (
          "—"
        ),
    },
    {
      title: t("sourcing.suppliers.colRequiredReqs"),
      key: "requiredReqs",
      width: 200,
      render: (_: unknown, row: (typeof reqRows)[number]) => {
        const reqd = row.reqs.filter((r) => r.requirementLevel === "required");
        return reqd.length
          ? reqd
              .map((r) => r.templateName ?? r.rfqLineRequirementId.slice(0, 8))
              .join(", ")
          : "—";
      },
    },
    {
      title: t("sourcing.suppliers.colOptionalReqs"),
      key: "optionalReqs",
      width: 200,
      render: (_: unknown, row: (typeof reqRows)[number]) => {
        const opt = row.reqs.filter((r) => r.requirementLevel !== "required");
        return opt.length
          ? opt
              .map((r) => r.templateName ?? r.rfqLineRequirementId.slice(0, 8))
              .join(", ")
          : "—";
      },
    },
    {
      title: t("infoSurvey.my.progress"),
      key: "progress",
      width: 150,
      render: (_: unknown, row: (typeof reqRows)[number]) => (
        <Progress
          percent={row.progress}
          size="small"
          strokeColor={completionProgressColor(row.status, row.progress)}
        />
      ),
    },
    {
      title: t("common.status"),
      key: "status",
      width: 150,
      render: (_: unknown, row: (typeof reqRows)[number]) => (
        <CompletionTag status={row.status as never} />
      ),
    },
    {
      title: "",
      key: "action",
      width: 150,
      render: (_: unknown, row: (typeof reqRows)[number]) => {
        const target =
          row.reqs.find(
            (r) =>
              r.requirementLevel === "required" &&
              ctxReqOf(r.rfqLineRequirementId)?.completionStatus !==
                "completed",
          ) ?? row.reqs[0];
        if (!target) return "—";
        const completed =
          ctxReqOf(target.rfqLineRequirementId)?.completionStatus ===
          "completed";
        return (
          <Button
            size="small"
            onClick={() => {
              if (!quote?.id) {
                void saveDraft();
                return;
              }
              setReqDrawer({ open: true, reqId: target.rfqLineRequirementId });
            }}
          >
            {completed
              ? t("infoSurvey.rfq.viewRequirements")
              : t("infoSurvey.rfq.openRequirement")}
          </Button>
        );
      },
    },
  ];

  useEffect(() => {
    if (
      !payProposedTermId &&
      paymentOptions.length === 1 &&
      paymentOptions[0]
    ) {
      setPayProposedTermId(paymentOptions[0].termId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentOptionIds]);
  useEffect(() => {
    if (
      !delProposedTermId &&
      deliveryOptions.length === 1 &&
      deliveryOptions[0]
    ) {
      setDelProposedTermId(deliveryOptions[0].termId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deliveryOptionIds]);

  const liveTotal = useMemo(
    () =>
      lines.reduce((sum, l) => {
        const goods =
          (parseFloat(l.unitPrice) || 0) * (parseFloat(l.quantity || "1") || 1);
        const fees = (l.deliveryFeeAmounts ?? []).reduce(
          (acc, f) => acc + (parseFloat(f) || 0),
          0,
        );
        return sum + goods + fees;
      }, 0),
    [lines],
  );

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      if (isCreate) {
        if (!invitationId) {
          throw new Error("Missing invitationId query parameter.");
        }
        const mine = await listMySupplierQuotations().catch(() => []);
        const existingActive = mine.find(
          (q) =>
            q.sourcingEventSupplierInvitationId === invitationId &&
            (q.status === "draft" || q.status === "submitted"),
        );
        if (existingActive) {
          void navigate(`/supplier/quotations/${existingActive.id}`, {
            replace: true,
          });
          return;
        }
        const ctx = await getInvitationQuoteForm(invitationId);
        setFormCtx(ctx);
        setLines(
          ctx.lines.map((l) => ({
            sourcingEventLineId: l.id,
            lineNumber: l.lineNumber,
            amount: l.amount,
            unitPrice: l.amount,
            quantity: l.quantity ?? "1.0000",
            description: l.description,
            neededByDate: l.neededByDate ?? null,
            expectedDeliveryDate: null,
            lineType: l.lineType,
            deliveryLocation: l.deliveryLocation,
            deliveryLocations: l.deliveryLocations,
            deliveryFeeAmounts: (l.deliveryLocations ?? []).map(() => ""),
          })),
        );
        setQuote(null);
      } else if (id) {
        const detail = await getSupplierQuotation(id);
        setQuote(detail);
        {
          const pr = detail.paymentTermsResponse;
          const termIdOf = (v: unknown) =>
            v && typeof v === "object"
              ? (v as { termId?: string }).termId
              : undefined;
          setPayStatus(pr?.status ?? "accepted");
          setPayProposedTermId(
            termIdOf(pr?.proposedValue) ??
              termIdOf(pr?.agreedValue) ??
              termIdOf(pr?.requestedValue),
          );
          setPayRemark(pr?.remark ?? "");
          const dr = detail.deliveryTermsResponse;
          setDelStatus(dr?.status ?? "accepted");
          setDelProposedTermId(
            termIdOf(dr?.proposedValue) ??
              termIdOf(dr?.agreedValue) ??
              termIdOf(dr?.requestedValue),
          );
          setDelLeadDays(
            (dr?.proposedValue as { leadTimeDays?: number } | null)
              ?.leadTimeDays ??
              (dr?.agreedValue as { leadTimeDays?: number } | null)
                ?.leadTimeDays ??
              detail.leadTimeDays ??
              undefined,
          );
          setDelRemark(dr?.remark ?? "");
        }
        void refreshReqCtx(detail.id);
        setCurrency(detail.currency);
        setValidityDate(detail.validityDate.slice(0, 10));
        setLeadTimeDays(detail.leadTimeDays ?? 0);
        setLines(
          detail.lines.map((l, index) => ({
            sourcingEventLineId: l.sourcingEventLineId,
            lineNumber: index + 1,
            amount: l.lineTotal,
            // An accepted negotiation target locks the unit price on
            // the backend; a draft reopened before saving must show
            // (and submit) that locked price, not the pre-negotiation
            // server price. Same for a counter price that was applied
            // locally but never saved (server price still untouched).
            unitPrice: (() => {
              const neg = l.latestNegotiation;
              const resp = neg?.supplierResponse;
              if (resp?.acceptedTarget && neg?.targetUnitPrice != null) {
                return neg.targetUnitPrice;
              }
              if (
                resp &&
                !resp.acceptedTarget &&
                resp.counterUnitPrice &&
                l.unitPrice === neg?.currentUnitPrice
              ) {
                return resp.counterUnitPrice;
              }
              return l.unitPrice;
            })(),
            quantity: l.quantity ?? "1.0000",
            description: l.description,
            neededByDate: l.neededByDate ?? null,
            expectedDeliveryDate: l.expectedDeliveryDate ?? null,
            lineType: l.lineType,
            deliveryLocation: l.deliveryLocation,
            deliveryLocations: l.deliveryLocations,
            latestNegotiation: l.latestNegotiation ?? null,
            deliveryFeeAmounts: (l.deliveryLocations ?? []).map((loc) => {
              const recorded = (l.deliveryFees ?? []).find(
                (fee) => fee.deliveryLocationId === loc.id,
              );
              return recorded && Number(recorded.feeAmount) > 0
                ? recorded.feeAmount
                : "";
            }),
          })),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [session?.token, id, isCreate, invitationId, refreshReqCtx]);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveDraft(opts?: {
    requireTerms?: boolean;
  }): Promise<boolean> {
    if (!session?.token) return false;
    setBusy("save");
    setError(null);
    // Draft saves (including the auto-create when declaring item
    // requirements at Stage 1) may stay incomplete: a missing term
    // selection is only enforced when submitting (requireTerms).
    const termSelectionError = !opts?.requireTerms
      ? null
      : paymentReq &&
          payStatus === "accepted" &&
          paymentOptions.length > 1 &&
          (!payProposedTermId ||
            !paymentOptions.some((o) => o.termId === payProposedTermId))
        ? t("supplier.quote.payTermRequired")
        : deliveryReq &&
            delStatus === "accepted" &&
            deliveryOptions.length > 1 &&
            (!delProposedTermId ||
              !deliveryOptions.some((o) => o.termId === delProposedTermId))
          ? t("supplier.quote.delTermRequired")
          : (paymentReq &&
                payStatus === "deviation_proposed" &&
                !payProposedTermId) ||
              (deliveryReq &&
                delStatus === "deviation_proposed" &&
                !delProposedTermId &&
                delLeadDays == null)
            ? t("supplier.quote.deviationTermRequired")
            : null;
    if (termSelectionError) {
      message.error(termSelectionError);
      setError(termSelectionError);
      setBusy(null);
      return false;
    }
    try {
      const paySelectionMissing =
        !!paymentReq &&
        ((payStatus === "accepted" &&
          paymentOptions.length > 1 &&
          (!payProposedTermId ||
            !paymentOptions.some((o) => o.termId === payProposedTermId))) ||
          (payStatus === "deviation_proposed" && !payProposedTermId));
      const delSelectionMissing =
        !!deliveryReq &&
        ((delStatus === "accepted" &&
          deliveryOptions.length > 1 &&
          (!delProposedTermId ||
            !deliveryOptions.some((o) => o.termId === delProposedTermId))) ||
          (delStatus === "deviation_proposed" &&
            !delProposedTermId &&
            delLeadDays == null));
      const payload = {
        paymentTermsResponse: paySelectionMissing
          ? undefined
          : paymentReq || payStatus !== "accepted" || payProposedTermId
            ? {
                status: payStatus,
                proposedTermId:
                  payStatus === "rejected" ? undefined : payProposedTermId,
                remark: payRemark.trim() || undefined,
              }
            : undefined,
        deliveryTermsResponse: delSelectionMissing
          ? undefined
          : deliveryReq || delStatus !== "accepted" || delProposedTermId
            ? {
                status: delStatus,
                proposedTermId:
                  delStatus === "rejected" ? undefined : delProposedTermId,
                proposedLeadTimeDays:
                  delStatus === "deviation_proposed" ? delLeadDays : undefined,
                remark: delRemark.trim() || undefined,
              }
            : undefined,
        currency,
        validityDate,
        leadTimeDays: Number(leadTimeDays) || 0,
        lines: lines.map((l) => ({
          sourcingEventLineId: l.sourcingEventLineId,
          neededByDate: l.neededByDate ?? undefined,
          expectedDeliveryDate: l.expectedDeliveryDate ?? undefined,
          unitPrice: l.unitPrice,
          quantity: l.quantity || "1.0000",
          lineTotal: (
            (Number(l.unitPrice) || 0) * (Number(l.quantity) || 1)
          ).toFixed(2),
          deliveryFees: l.deliveryLocations?.length
            ? l.deliveryLocations.map((loc, i) => ({
                deliveryLocationId: loc.id,
                feeAmount: l.deliveryFeeAmounts?.[i] || "0",
              }))
            : undefined,
        })),
      };
      if (isCreate && invitationId) {
        const created = await createSupplierQuotation({
          sourcingEventSupplierInvitationId: invitationId,
          ...payload,
        });
        message.success(t("common.createdSuccess"));
        void navigate(`/supplier/quotations/${created.id}`, { replace: true });
        return true;
      } else if (id) {
        const updated = await updateSupplierQuotationDraft(id, payload);
        setQuote(updated);
        void refreshReqCtx(updated.id);
        message.success(t("common.saved"));
        return true;
      }
      return false;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function submitQuotation(): Promise<void> {
    if (!session?.token || !quote?.id) return;
    // Persist the current form state first: the backend submits the
    // stored draft lines, so prices applied locally (e.g. an accepted
    // negotiation target, which the backend locks) must be saved
    // before submitting or the server still holds the old price.
    const saved = await saveDraft({ requireTerms: true });
    if (!saved) return;
    setBusy("submit");
    setError(null);
    try {
      await submitSupplierQuotation(quote.id);
      message.success(t("common.submittedSuccess"));
      await load();
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : "Submit failed";
      const msg = rawMsg.includes("NEEDED_BY_DATE_REQUIRED")
        ? t("supplier.quote.neededByRequired")
        : rawMsg.includes("QUOTATION_WINDOW_NOT_STARTED")
          ? t("supplier.quote.windowNotStarted")
          : rawMsg.includes("Response deadline has passed")
            ? t("supplier.quote.windowEnded")
            : rawMsg.includes("PAYMENT_TERMS_RESPONSE_REQUIRED") ||
                rawMsg.includes("PAYMENT_TERM_SELECTION_REQUIRED")
              ? t("supplier.quote.payTermRequired")
              : rawMsg.includes("DELIVERY_TERMS_RESPONSE_REQUIRED") ||
                  rawMsg.includes("DELIVERY_TERM_SELECTION_REQUIRED")
                ? t("supplier.quote.delTermRequired")
                : rawMsg;
      setError(msg);
      // Backend requirement gate: keep the entered quotation data intact and
      // open the first incomplete required item so the supplier can fix it.
      if (msg.includes("RFQ_ITEM_REQUIREMENT_INCOMPLETE") && quote?.id) {
        const ctx = await refreshReqCtx(quote.id);
        const first = ctx?.lines
          .flatMap((l) => l.requirements)
          .find(
            (r) =>
              r.requirementLevel === "required" &&
              r.completionStatus !== "completed",
          );
        if (first)
          setReqDrawer({ open: true, reqId: first.rfqLineRequirementId });
      }
    } finally {
      setBusy(null);
    }
  }

  async function reviseQuotation(): Promise<void> {
    if (!session?.token || !quote?.id) return;
    setBusy("revise");
    setError(null);
    try {
      await reviseSupplierQuotation(quote.id);
      message.success(t("common.updatedSuccess"));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Revise failed");
    } finally {
      setBusy(null);
    }
  }

  function toggleRespLine(lineId: string, checked: boolean) {
    setRespSelected((prev) =>
      checked
        ? prev.includes(lineId)
          ? prev
          : [...prev, lineId]
        : prev.filter((id) => id !== lineId),
    );
    if (checked) {
      setRespAccepted((prev) =>
        prev[lineId] == null ? { ...prev, [lineId]: true } : prev,
      );
    }
  }

  async function decideTermRevision(revisionId: string, accepted: boolean) {
    if (!quote?.id) return;
    setRespBusy(true);
    try {
      await respondNegotiationQuotation({
        quotationId: quote.id,
        lines: [],
        termDecisions: [{ revisionId, accepted }],
        note: respNote.trim() || undefined,
      });
      message.success(t("common.updatedSuccess"));
      await load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setRespBusy(false);
    }
  }

  function termValueLabel(v: unknown): string {
    if (v == null) return "—";
    if (Array.isArray(v)) return paymentScheduleSummary(v as never);
    if (typeof v === "object") {
      const o = v as {
        code?: string;
        name?: string;
        leadTimeDays?: number | null;
      };
      if (o.code) return o.name ? `${o.code} — ${o.name}` : o.code;
      if (o.leadTimeDays != null) return leadTimeSummary(o as never);
      return JSON.stringify(v);
    }
    return String(v);
  }

  async function submitNegotiationResponse() {
    if (!quote?.id) return;
    const negotiatedLines = lines.filter((l) => l.latestNegotiation);
    const respLines = negotiatedLines
      .filter((l) => respSelected.includes(l.sourcingEventLineId))
      .map((l) => {
        const accepted = respAccepted[l.sourcingEventLineId] ?? true;
        const neg = l.latestNegotiation!;
        return {
          sourcingEventLineId: l.sourcingEventLineId,
          acceptedTarget: accepted,
          counterUnitPrice:
            !accepted && Number(respCounterUnit[l.sourcingEventLineId]) > 0
              ? respCounterUnit[l.sourcingEventLineId]
              : undefined,
          deliveryFeeTargets: !accepted
            ? neg.deliveryFeeTargets
                .map((f) => ({
                  deliveryLocationId: f.deliveryLocationId,
                  counterFeeAmount:
                    respCounterFees[l.sourcingEventLineId]?.[
                      f.deliveryLocationId
                    ] || undefined,
                }))
                .filter(
                  (f) => f.counterFeeAmount && Number(f.counterFeeAmount) > 0,
                )
            : neg.deliveryFeeTargets.map((f) => ({
                deliveryLocationId: f.deliveryLocationId,
              })),
        };
      })
      .filter(
        (l) =>
          l.acceptedTarget ||
          l.counterUnitPrice ||
          l.deliveryFeeTargets.length > 0,
      );
    if (!respLines.length) {
      message.error(t("supplier.quote.respondEmpty"));
      return;
    }
    // Prices to apply into the editor once the quote is revised to draft.
    const appliedByLine = new Map<
      string,
      { unitPrice: string; fees: Record<string, string> }
    >();
    for (const l of negotiatedLines) {
      const resp = respLines.find(
        (r) => r.sourcingEventLineId === l.sourcingEventLineId,
      );
      if (!resp) continue;
      const neg = l.latestNegotiation!;
      const fees: Record<string, string> = {};
      for (const loc of l.deliveryLocations ?? []) {
        if (resp.acceptedTarget) {
          const targetFee = neg.deliveryFeeTargets.find(
            (f) => f.deliveryLocationId === loc.id,
          );
          if (targetFee) fees[loc.id] = targetFee.targetFeeAmount;
        } else {
          const counter = (
            resp.deliveryFeeTargets?.find(
              (f) => f.deliveryLocationId === loc.id,
            ) as { counterFeeAmount?: string } | undefined
          )?.counterFeeAmount;
          if (counter) fees[loc.id] = counter;
        }
      }
      appliedByLine.set(l.sourcingEventLineId, {
        unitPrice: resp.acceptedTarget
          ? (neg.targetUnitPrice ?? l.unitPrice)
          : (resp.counterUnitPrice ?? l.unitPrice),
        fees,
      });
    }
    setRespBusy(true);
    setError(null);
    try {
      await respondNegotiationQuotation({
        quotationId: quote.id,
        lines: respLines,
        note: respNote.trim() || undefined,
      });
      message.success(t("supplier.quote.respondSent"));
      if (quote.status === "submitted") {
        await reviseSupplierQuotation(quote.id);
      }
      await load();
      setLines((prev) =>
        prev.map((l) => {
          const ap = appliedByLine.get(l.sourcingEventLineId);
          if (!ap) return l;
          return {
            ...l,
            unitPrice: ap.unitPrice,
            deliveryFeeAmounts: (l.deliveryLocations ?? []).map(
              (loc, i) => ap.fees[loc.id] ?? l.deliveryFeeAmounts?.[i] ?? "",
            ),
          };
        }),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Negotiation response failed",
      );
    } finally {
      setRespBusy(false);
    }
  }

  const lineColumns: TableColumnsType<LineInput> = useMemo(() => {
    // Dynamic delivery-location groups, unioned across all lines and
    // keyed by deliveryLocationId. Each location gets its own column
    // group (quantity, previous fee, editable fee, negotiated fee,
    // difference) instead of stacked text inside shared cells. Fee
    // amounts stay parallel to each line's deliveryLocations (index
    // resolved by location id), matching the save payload mapping.
    const locationMap = new Map<
      string,
      { id: string; code: string; label: string; address: string }
    >();
    const addLocation = (
      id: string | null | undefined,
      code: string | null | undefined,
      name: string | null | undefined,
      address: string | null | undefined,
    ) => {
      if (!id || locationMap.has(id)) return;
      const label = [code, name].filter(Boolean).join(" · ");
      locationMap.set(id, {
        id,
        code: code?.trim() || label.split(" · ")[0]?.trim() || id.slice(0, 8),
        label: label || id.slice(0, 8),
        address: address?.trim() || "",
      });
    };
    for (const line of lines) {
      for (const loc of line.deliveryLocations ?? []) {
        addLocation(loc.id, loc.code, loc.name, loc.address);
      }
      if (line.deliveryLocation) {
        addLocation(
          line.deliveryLocation.id,
          line.deliveryLocation.code,
          line.deliveryLocation.name,
          line.deliveryLocation.address,
        );
      }
      for (const f of line.latestNegotiation?.deliveryFeeTargets ?? []) {
        addLocation(f.deliveryLocationId, f.code, f.name, f.address);
      }
      for (const f of line.latestNegotiation?.supplierResponse
        ?.deliveryFeeTargets ?? []) {
        addLocation(f.deliveryLocationId, f.code, f.name, f.address);
      }
    }
    const entryLocations = [...locationMap.values()];

    const locIndexOf = (line: LineInput, locId: string) =>
      (line.deliveryLocations ?? []).findIndex((l) => l.id === locId);
    const negFeeOf = (line: LineInput, locId: string) =>
      line.latestNegotiation?.deliveryFeeTargets.find(
        (f) => f.deliveryLocationId === locId,
      );
    const respFeeOf = (line: LineInput, locId: string) =>
      line.latestNegotiation?.supplierResponse?.deliveryFeeTargets.find(
        (f) => f.deliveryLocationId === locId,
      );
    const isApplicable = (line: LineInput, locId: string) =>
      locIndexOf(line, locId) >= 0 ||
      Boolean(negFeeOf(line, locId)) ||
      Boolean(respFeeOf(line, locId)) ||
      line.deliveryLocation?.id === locId;
    const naCell = <Typography.Text type="secondary">—</Typography.Text>;

    const locationColumns: TableColumnsType<LineInput> = entryLocations.map(
      (loc) => ({
        title: (
          <Tooltip
            title={loc.address ? `${loc.label} — ${loc.address}` : loc.label}
          >
            <span
              style={{
                cursor: "help",
                display: "block",
                textAlign: "center",
                width: "100%",
              }}
            >
              <span style={{ fontWeight: 600, display: "block" }}>
                {loc.code}
              </span>
              {loc.label !== loc.code ? (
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
                  {loc.label}
                </span>
              ) : null}
            </span>
          </Tooltip>
        ),
        key: `entry-loc-${loc.id}`,
        align: "center",
        children: [
          {
            title: t("pr.field.deliveryQty"),
            key: `entry-qty-${loc.id}`,
            width: 150,
            align: "right",
            onCell: (row: LineInput) =>
              isApplicable(row, loc.id)
                ? {}
                : {
                    colSpan: showPriceComparison ? 5 : 2,
                    style: { background: "#fafafa", textAlign: "center" },
                  },
            render: (_: unknown, row: LineInput) => {
              if (!isApplicable(row, loc.id)) return naCell;
              const idx = locIndexOf(row, loc.id);
              const qty =
                idx >= 0
                  ? row.deliveryLocations![idx].quantity
                  : (negFeeOf(row, loc.id)?.quantity ??
                    respFeeOf(row, loc.id)?.quantity ??
                    null);
              return qty != null ? (
                <Typography.Text strong>{formatIntQty(qty)}</Typography.Text>
              ) : (
                "—"
              );
            },
          },
          ...(showPriceComparison
            ? [
                {
                  title: t("sourcingDetail.supplierQuotes.feeBefore"),
                  key: `entry-fee-prev-${loc.id}`,
                  width: 205,
                  align: "right",
                  onCell: (row: LineInput) =>
                    isApplicable(row, loc.id) ? {} : { colSpan: 0 },
                  render: (_: unknown, row: LineInput) => {
                    if (!isApplicable(row, loc.id)) return naCell;
                    const prev = negFeeOf(row, loc.id)?.currentFeeAmount;
                    return prev != null ? (
                      <Typography.Text type="secondary">
                        {formatMoney(prev, currency, locale)}
                      </Typography.Text>
                    ) : (
                      "—"
                    );
                  },
                },
              ]
            : []),
          {
            title: t("pr.field.deliveryCharge"),
            key: `entry-fee-input-${loc.id}`,
            width: 230,
            align: "right",
            onCell: (row: LineInput) =>
              isApplicable(row, loc.id) ? {} : { colSpan: 0 },
            render: (_: unknown, row: LineInput) => {
              const idx = locIndexOf(row, loc.id);
              if (idx < 0) return naCell;
              const raw = row.deliveryFeeAmounts?.[idx];
              return (
                <InputNumber
                  min={0}
                  precision={2}
                  step={0.01}
                  formatter={(v) => moneyInputFormatter(v, locale)}
                  parser={(v) => moneyInputParser(v, locale)}
                  value={
                    raw !== "" && raw != null && Number.isFinite(Number(raw))
                      ? Number(raw)
                      : undefined
                  }
                  onChange={(v) =>
                    setLines((prev) =>
                      prev.map((r) =>
                        r.sourcingEventLineId === row.sourcingEventLineId
                          ? {
                              ...r,
                              deliveryFeeAmounts: (
                                r.deliveryLocations ?? []
                              ).map((_l, li) =>
                                li === idx
                                  ? (v?.toString() ?? "")
                                  : (r.deliveryFeeAmounts?.[li] ?? ""),
                              ),
                            }
                          : r,
                      ),
                    )
                  }
                  disabled={!editable}
                  placeholder="—"
                  aria-label={`${t("pr.field.deliveryCharge")} ${loc.label}`}
                  style={{ width: "100%", height: 32 }}
                />
              );
            },
          },
          ...(showPriceComparison
            ? [
                {
                  title: t("sourcingDetail.supplierQuotes.cmpNegotiatedFee"),
                  key: `entry-fee-neg-${loc.id}`,
                  width: 205,
                  align: "right",
                  onCell: (row: LineInput) =>
                    isApplicable(row, loc.id) ? {} : { colSpan: 0 },
                  render: (_: unknown, row: LineInput) => {
                    if (!isApplicable(row, loc.id)) return naCell;
                    const negFee = negFeeOf(row, loc.id);
                    if (!negFee) return "—";
                    const agreed =
                      respFeeOf(row, loc.id)?.counterFeeAmount ??
                      negFee.targetFeeAmount;
                    return (
                      <Typography.Text strong>
                        {formatMoney(agreed, currency, locale)}
                      </Typography.Text>
                    );
                  },
                },
                {
                  title: t("sourcingDetail.supplierQuotes.variance"),
                  key: `entry-fee-diff-${loc.id}`,
                  width: 195,
                  align: "right",
                  onCell: (row: LineInput) =>
                    isApplicable(row, loc.id) ? {} : { colSpan: 0 },
                  render: (_: unknown, row: LineInput) => {
                    if (!isApplicable(row, loc.id)) return naCell;
                    const negFee = negFeeOf(row, loc.id);
                    if (!negFee) return "—";
                    const agreed =
                      respFeeOf(row, loc.id)?.counterFeeAmount ??
                      negFee.targetFeeAmount;
                    return renderVariance(
                      negFee.currentFeeAmount,
                      agreed,
                      currency,
                      locale,
                    );
                  },
                },
              ]
            : []),
        ],
      }),
    );

    return [
      {
        title: "#",
        dataIndex: "lineNumber",
        key: "lineNumber",
        width: 64,
        fixed: "left",
        align: "center",
      },
      {
        title: t("sourcingDetail.col.description"),
        key: "description",
        width: 540,
        fixed: "left",
        render: (_: unknown, line: LineInput) => (
          <strong>{line.description || "—"}</strong>
        ),
      },
      {
        title: t("pr.field.quantity"),
        key: "quantity",
        width: 130,
        align: "right",
        render: (_: unknown, line: LineInput) => formatIntQty(line.quantity),
      },
      {
        title: editable
          ? `${t("sourcingDetail.col.neededBy")} *`
          : t("sourcingDetail.col.neededBy"),
        key: "neededByDate",
        width: 220,
        render: (_: unknown, line: LineInput) =>
          editable ? (
            <DatePicker
              format="YYYY-MM-DD"
              style={{ width: "100%" }}
              value={line.neededByDate ? dayjs(line.neededByDate) : null}
              onChange={(d) =>
                setLines((prev) =>
                  prev.map((r) =>
                    r.sourcingEventLineId === line.sourcingEventLineId
                      ? { ...r, neededByDate: d?.format("YYYY-MM-DD") ?? null }
                      : r,
                  ),
                )
              }
              aria-label={`${t("sourcingDetail.col.neededBy")} #${line.lineNumber}`}
            />
          ) : line.neededByDate ? (
            formatDate(line.neededByDate, locale)
          ) : (
            "—"
          ),
      },
      {
        title: t("sourcing.expectedDeliveryDate"),
        key: "expectedDeliveryDate",
        width: 220,
        render: (_: unknown, line: LineInput) =>
          editable ? (
            <DatePicker
              format="YYYY-MM-DD"
              style={{ width: "100%" }}
              value={
                line.expectedDeliveryDate
                  ? dayjs(line.expectedDeliveryDate)
                  : null
              }
              onChange={(d) =>
                setLines((prev) =>
                  prev.map((r) =>
                    r.sourcingEventLineId === line.sourcingEventLineId
                      ? {
                          ...r,
                          expectedDeliveryDate: d?.format("YYYY-MM-DD") ?? null,
                        }
                      : r,
                  ),
                )
              }
              aria-label={`${t("sourcing.expectedDeliveryDate")} #${line.lineNumber}`}
            />
          ) : line.expectedDeliveryDate ? (
            formatDate(line.expectedDeliveryDate, locale)
          ) : (
            "—"
          ),
      },
      {
        title: t("sourcingDetail.col.unitPrice"),
        key: "unitPrice",
        width: 220,
        align: "right",
        render: (_: unknown, line: LineInput) => {
          const lockedAgreed = Boolean(
            line.latestNegotiation?.supplierResponse?.acceptedTarget &&
            line.latestNegotiation.targetUnitPrice != null,
          );
          return (
            <span>
              <InputNumber
                min={0}
                precision={2}
                step={0.01}
                formatter={(v) => moneyInputFormatter(v, locale)}
                parser={(v) => moneyInputParser(v, locale)}
                value={
                  line.unitPrice !== "" &&
                  line.unitPrice != null &&
                  Number.isFinite(Number(line.unitPrice))
                    ? Number(line.unitPrice)
                    : undefined
                }
                onChange={(v) =>
                  setLines((prev) =>
                    prev.map((r) =>
                      r.sourcingEventLineId === line.sourcingEventLineId
                        ? { ...r, unitPrice: v?.toString() ?? "" }
                        : r,
                    ),
                  )
                }
                disabled={!editable || lockedAgreed}
                placeholder="—"
                aria-label={`${t("sourcingDetail.col.unitPrice")} #${line.lineNumber}`}
                style={{ width: "100%", height: 32 }}
              />
              {lockedAgreed ? (
                <span style={{ display: "block", marginTop: 2 }}>
                  <Typography.Text type="secondary">
                    {t("supplier.quote.priceAgreedLock")}
                  </Typography.Text>
                </span>
              ) : null}
            </span>
          );
        },
      },
      ...(showPriceComparison
        ? [
            {
              title: (
                <div style={{ textAlign: "center" }}>
                  {t("sourcingDetail.supplierQuotes.groupItemPrice")}
                </div>
              ),
              children: [
                {
                  title: t("supplier.quote.priceBefore"),
                  key: "priceBefore",
                  width: 205,
                  align: "right",
                  render: (_: unknown, line: LineInput) => {
                    const neg = line.latestNegotiation;
                    if (!neg) return "—";
                    return formatMoney(
                      neg.currentUnitPrice ?? line.unitPrice,
                      currency,
                      locale,
                    );
                  },
                },
                {
                  title: t("sourcingDetail.supplierQuotes.negotiationPrice"),
                  key: "negotiationPrice",
                  width: 205,
                  align: "right",
                  render: (_: unknown, line: LineInput) => {
                    const neg = line.latestNegotiation;
                    if (!neg) return "—";
                    const resp = neg.supplierResponse;
                    const agreed =
                      quote?.buyerDecision === "accepted"
                        ? line.unitPrice
                        : resp
                          ? resp.acceptedTarget
                            ? neg.targetUnitPrice
                            : (resp.counterUnitPrice ?? neg.currentUnitPrice)
                          : neg.targetUnitPrice;
                    return agreed != null
                      ? formatMoney(agreed, currency, locale)
                      : "—";
                  },
                },
                {
                  title: t("sourcingDetail.supplierQuotes.variance"),
                  key: "priceVariance",
                  width: 190,
                  align: "right",
                  render: (_: unknown, line: LineInput) => {
                    const neg = line.latestNegotiation;
                    if (!neg) return "—";
                    const resp = neg.supplierResponse;
                    const agreed =
                      quote?.buyerDecision === "accepted"
                        ? line.unitPrice
                        : resp
                          ? resp.acceptedTarget
                            ? neg.targetUnitPrice
                            : (resp.counterUnitPrice ?? neg.currentUnitPrice)
                          : neg.targetUnitPrice;
                    return renderVariance(
                      neg.currentUnitPrice ?? line.unitPrice,
                      agreed,
                      currency,
                      locale,
                    );
                  },
                },
              ],
            },
          ]
        : []),
      ...(entryLocations.length
        ? [
            {
              title: t("sourcingDetail.supplierQuotes.groupShippingCost"),
              key: "entryShippingFees",
              align: "center" as const,
              children: locationColumns,
            },
          ]
        : []),
      {
        title: t("infoSurvey.rfq.column"),
        key: "buyerRequirements",
        width: 380,
        render: (_: unknown, line: LineInput) => {
          if (isCreate) {
            return (
              <Typography.Text type="secondary">
                {t("infoSurvey.rfq.createFirstHint")}
              </Typography.Text>
            );
          }
          const ctxLine = reqCtx?.lines.find(
            (l) => l.sourcingEventLineId === line.sourcingEventLineId,
          );
          if (!ctxLine?.requirements.length) {
            return <Tag>{t("infoSurvey.rfq.noRequirement")}</Tag>;
          }
          return (
            <Space direction="vertical" size={6} style={{ width: "100%" }}>
              {ctxLine.requirements.map((req) => (
                <div key={req.rfqLineRequirementId}>
                  <Space wrap size={4}>
                    <RequirementLevelTag level={req.requirementLevel} />
                    <CompletionTag status={req.completionStatus} />
                    <Typography.Text
                      type={completionProgressTextType(
                        req.completionStatus,
                        req.progress,
                      )}
                      strong={req.progress >= 100}
                    >
                      {req.progress}%
                    </Typography.Text>
                    <Button
                      size="small"
                      onClick={() =>
                        setReqDrawer({
                          open: true,
                          reqId: req.rfqLineRequirementId,
                        })
                      }
                    >
                      {req.completionStatus === "completed"
                        ? t("infoSurvey.rfq.viewRequirements")
                        : t("infoSurvey.rfq.openRequirement")}
                    </Button>
                  </Space>
                  {/* <Progress
                    percent={req.progress}
                    showInfo={false}
                    size="small"
                    strokeColor={completionProgressColor(req.completionStatus, req.progress)}
                  /> */}
                </div>
              ))}
            </Space>
          );
        },
      },
    ];
  }, [
    editable,
    currency,
    locale,
    t,
    lines,
    quote?.buyerDecision,
    reqCtx,
    isCreate,
    showPriceComparison,
  ]);
  function agreedUnitPrice(line: LineInput): string {
    const neg = line.latestNegotiation;
    if (!neg) return line.unitPrice;
    if (!respSelected.includes(line.sourcingEventLineId)) {
      return neg.currentUnitPrice ?? line.unitPrice;
    }
    const accepted = respAccepted[line.sourcingEventLineId] ?? true;
    if (accepted) return neg.targetUnitPrice ?? line.unitPrice;
    const counter = respCounterUnit[line.sourcingEventLineId];
    return counter && Number(counter) > 0 ? counter : line.unitPrice;
  }

  function renderPriceChange(before: string, after: string) {
    const cur = Number(before);
    const aft = Number(after);
    if (!before || !after || cur === 0) return "—";
    const pct = ((aft - cur) / cur) * 100;
    if (pct === 0) {
      return (
        <Typography.Text type="secondary">
          {t("sourcingDetail.supplierQuotes.priceUnchanged")}
        </Typography.Text>
      );
    }
    const pctText = new Intl.NumberFormat(locale === "vi" ? "vi-VN" : "en-US", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(Math.abs(pct));
    return (
      <TrendIndicator
        direction={pct < 0 ? "decrease" : "increase"}
        impact={pct < 0 ? "favorable" : "unfavorable"}
        secondary={formatMoney(Math.abs(aft - cur), currency, locale)}
      >
        {pct < 0
          ? `${t("sourcingDetail.supplierQuotes.priceDown")} ${pctText}%`
          : `${t("sourcingDetail.supplierQuotes.priceUp")} ${pctText}%`}
      </TrendIndicator>
    );
  }

  const negotiatedLines = lines.filter((l) => l.latestNegotiation);

  function selectAllRespLines() {
    const ids = negotiatedLines.map((l) => l.sourcingEventLineId);
    setRespSelected(ids);
    setRespAccepted((prev) => {
      const next = { ...prev };
      for (const id of ids) {
        if (next[id] == null) next[id] = true;
      }
      return next;
    });
  }

  function clearRespSelection() {
    setRespSelected([]);
  }

  const rawRespValue = (raw?: string): number | undefined => {
    if (raw == null || raw === "") return undefined;
    const n = Number(raw);
    return Number.isFinite(n) ? n : undefined;
  };

  // Unique delivery points across negotiated fee targets, in
  // first-seen order — drives the dynamic grouped shipping columns.
  // Once the supplier ticks items, only the delivery points of the
  // selected items are shown; before any selection every negotiated
  // point previews with its inputs disabled.
  const negRespLocations = (() => {
    const map = new Map<
      string,
      { id: string; code: string; label: string; address: string }
    >();
    const sourceLines = respSelected.length
      ? negotiatedLines.filter((l) =>
          respSelected.includes(l.sourcingEventLineId),
        )
      : negotiatedLines;
    for (const line of sourceLines) {
      for (const fee of line.latestNegotiation?.deliveryFeeTargets ?? []) {
        if (!map.has(fee.deliveryLocationId)) {
          const label = [fee.code, fee.name].filter(Boolean).join(" · ");
          map.set(fee.deliveryLocationId, {
            id: fee.deliveryLocationId,
            code:
              fee.code?.trim() ||
              label.split(" · ")[0]?.trim() ||
              fee.deliveryLocationId.slice(0, 8),
            label: label || fee.deliveryLocationId.slice(0, 8),
            address: fee.address ?? "",
          });
        }
      }
    }
    return [...map.values()];
  })();

  function agreedCounterFee(
    line: LineInput,
    fee: NonNullable<
      LineInput["latestNegotiation"]
    >["deliveryFeeTargets"][number],
  ): string {
    if (!respSelected.includes(line.sourcingEventLineId)) {
      return fee.currentFeeAmount ?? "";
    }
    const accepted = respAccepted[line.sourcingEventLineId] ?? true;
    if (accepted) return fee.targetFeeAmount;
    const counter =
      respCounterFees[line.sourcingEventLineId]?.[fee.deliveryLocationId];
    return counter && Number(counter) > 0
      ? counter
      : (fee.currentFeeAmount ?? "");
  }

  // Comparable amounts over the selected negotiated lines only:
  // before = negotiated snapshot prices, buyer target = buyer
  // proposal (blank falls back to before), agreed = accept/counter
  // outcome currently entered by the supplier.
  const negRespSummary = (() => {
    let before = 0;
    let target = 0;
    let agreed = 0;
    for (const line of negotiatedLines) {
      if (!respSelected.includes(line.sourcingEventLineId)) continue;
      const neg = line.latestNegotiation!;
      const qty = Number(line.quantity) || 0;
      const beforeUnit = Number(neg.currentUnitPrice ?? line.unitPrice) || 0;
      const targetUnit = Number(neg.targetUnitPrice ?? beforeUnit) || 0;
      const agreedUnit = Number(agreedUnitPrice(line)) || 0;
      before += qty * beforeUnit;
      target += qty * targetUnit;
      agreed += qty * agreedUnit;
      for (const fee of neg.deliveryFeeTargets) {
        const curFee = Number(fee.currentFeeAmount ?? 0) || 0;
        const tgtFee = Number(fee.targetFeeAmount) || 0;
        const agrFee = Number(agreedCounterFee(line, fee)) || 0;
        before += curFee;
        target += tgtFee;
        agreed += agrFee;
      }
    }
    const change = agreed - before;
    const pct = before > 0 ? (change / before) * 100 : 0;
    return { before, target, agreed, change, pct };
  })();

  const negRespChangeType: "success" | "danger" | undefined =
    negRespSummary.change < -0.005
      ? "success"
      : negRespSummary.change > 0.005
        ? "danger"
        : undefined;

  const negRespSelectedCount = negotiatedLines.filter((l) =>
    respSelected.includes(l.sourcingEventLineId),
  ).length;
  const allRespSelected =
    negotiatedLines.length > 0 &&
    negRespSelectedCount === negotiatedLines.length;
  const someRespSelected = negRespSelectedCount > 0 && !allRespSelected;

  // Mirrors the payload filter in submitNegotiationResponse.
  const negRespCanSend = negotiatedLines.some((line) => {
    if (!respSelected.includes(line.sourcingEventLineId)) return false;
    if (respAccepted[line.sourcingEventLineId] ?? true) return true;
    if (Number(respCounterUnit[line.sourcingEventLineId]) > 0) return true;
    const neg = line.latestNegotiation!;
    return neg.deliveryFeeTargets.some((f) => {
      const c =
        respCounterFees[line.sourcingEventLineId]?.[f.deliveryLocationId];
      return Boolean(c) && Number(c) > 0;
    });
  });

  const negRespLocationColumns: TableColumnsType<LineInput> =
    negRespLocations.map((loc) => ({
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
      key: `resp-loc-${loc.id}`,
      align: "center",
      children: [
        {
          title: t("sourcingDetail.supplierQuotes.negotiateColCurrentFee"),
          key: `resp-fee-current-${loc.id}`,
          width: 205,
          align: "right",
          onCell: (row: LineInput) =>
            row.latestNegotiation?.deliveryFeeTargets.some(
              (f) => f.deliveryLocationId === loc.id,
            )
              ? {}
              : {
                  colSpan: 3,
                  style: { background: "#fafafa", textAlign: "center" },
                },
          render: (_: unknown, row: LineInput) => {
            const fee = row.latestNegotiation?.deliveryFeeTargets.find(
              (f) => f.deliveryLocationId === loc.id,
            );
            if (!fee)
              return <Typography.Text type="secondary">—</Typography.Text>;
            return (
              <Typography.Text type="secondary">
                {fee.currentFeeAmount != null
                  ? formatMoney(fee.currentFeeAmount, currency, locale)
                  : "—"}
              </Typography.Text>
            );
          },
        },
        {
          title: t("sourcingDetail.supplierQuotes.negotiateColTargetFee"),
          key: `resp-fee-target-${loc.id}`,
          width: 205,
          align: "right",
          onCell: (row: LineInput) =>
            row.latestNegotiation?.deliveryFeeTargets.some(
              (f) => f.deliveryLocationId === loc.id,
            )
              ? {}
              : { colSpan: 0 },
          render: (_: unknown, row: LineInput) => {
            const fee = row.latestNegotiation?.deliveryFeeTargets.find(
              (f) => f.deliveryLocationId === loc.id,
            );
            if (!fee)
              return <Typography.Text type="secondary">—</Typography.Text>;
            return formatMoney(fee.targetFeeAmount, currency, locale);
          },
        },
        {
          title: t("supplier.quote.counterDeliveryFee"),
          key: `resp-fee-counter-${loc.id}`,
          width: 235,
          align: "right",
          onCell: (row: LineInput) =>
            row.latestNegotiation?.deliveryFeeTargets.some(
              (f) => f.deliveryLocationId === loc.id,
            )
              ? {}
              : { colSpan: 0 },
          render: (_: unknown, row: LineInput) => {
            const fee = row.latestNegotiation?.deliveryFeeTargets.find(
              (f) => f.deliveryLocationId === loc.id,
            );
            if (!fee)
              return <Typography.Text type="secondary">—</Typography.Text>;
            const lineId = row.sourcingEventLineId;
            const selected = respSelected.includes(lineId);
            const accepted = respAccepted[lineId] ?? true;
            const agreedFee = agreedCounterFee(row, fee);
            if (selected && accepted) {
              return (
                <span>
                  <Typography.Text strong>
                    {formatMoney(fee.targetFeeAmount, currency, locale)}
                  </Typography.Text>
                  {fee.currentFeeAmount ? (
                    <span style={{ display: "block", marginTop: 4 }}>
                      {renderPriceChange(fee.currentFeeAmount, agreedFee)}
                    </span>
                  ) : null}
                </span>
              );
            }
            return (
              <span>
                <InputNumber
                  min={0}
                  precision={2}
                  step={0.01}
                  formatter={(v) => moneyInputFormatter(v, locale)}
                  parser={(v) => moneyInputParser(v, locale)}
                  style={{ width: "100%", height: 32 }}
                  placeholder="—"
                  disabled={!selected || accepted}
                  value={rawRespValue(respCounterFees[lineId]?.[loc.id])}
                  onChange={(v) =>
                    setRespCounterFees((prev) => ({
                      ...prev,
                      [lineId]: {
                        ...(prev[lineId] ?? {}),
                        [loc.id]: v?.toString() ?? "",
                      },
                    }))
                  }
                  aria-label={`${t("supplier.quote.counterDeliveryFee")} ${loc.label}`}
                />
                {selected && agreedFee && fee.currentFeeAmount ? (
                  <span style={{ display: "block", marginTop: 4 }}>
                    {renderPriceChange(fee.currentFeeAmount, agreedFee)}
                  </span>
                ) : null}
              </span>
            );
          },
        },
      ],
    }));

  const negotiationColumns: TableColumnsType<LineInput> = [
    {
      title: (
        <Checkbox
          checked={allRespSelected}
          indeterminate={someRespSelected}
          onChange={(e) =>
            e.target.checked ? selectAllRespLines() : clearRespSelection()
          }
          aria-label={t("supplier.quote.negotiationPanel")}
        />
      ),
      key: "respSelect",
      width: 56,
      fixed: "left",
      align: "center",
      render: (_: unknown, line: LineInput) => (
        <Checkbox
          checked={respSelected.includes(line.sourcingEventLineId)}
          onChange={(e) =>
            toggleRespLine(line.sourcingEventLineId, e.target.checked)
          }
          aria-label={line.description || ""}
        />
      ),
    },
    {
      title: "#",
      key: "negIndex",
      width: 64,
      fixed: "left",
      align: "center",
      render: (_: unknown, __: LineInput, index: number) => index + 1,
    },
    {
      title: t("sourcingDetail.supplierQuotes.negotiateItem"),
      key: "negItem",
      width: 420,
      fixed: "left",
      render: (_: unknown, line: LineInput) => (
        <strong>{`#${line.lineNumber} ${line.description || "—"}`}</strong>
      ),
    },
    {
      title: t("rfq.col.qty"),
      key: "negQty",
      width: 120,
      align: "right",
      render: (_: unknown, line: LineInput) => formatIntQty(line.quantity),
    },
    {
      title: t("sourcingDetail.supplierQuotes.negotiateColUnitPrice"),
      key: "respUnitPriceGroup",
      align: "center",
      children: [
        {
          title: t("supplier.quote.priceBefore"),
          key: "priceBefore",
          width: 190,
          align: "right",
          render: (_: unknown, line: LineInput) => (
            <Typography.Text type="secondary">
              {formatMoney(
                line.latestNegotiation?.currentUnitPrice ?? line.unitPrice,
                currency,
                locale,
              )}
            </Typography.Text>
          ),
        },
        {
          title: t("sourcingDetail.supplierQuotes.targetUnitPrice"),
          key: "targetUnitPrice",
          width: 190,
          align: "right",
          render: (_: unknown, line: LineInput) =>
            line.latestNegotiation?.targetUnitPrice != null
              ? formatMoney(
                  line.latestNegotiation.targetUnitPrice,
                  currency,
                  locale,
                )
              : "—",
        },
        {
          title: t("supplier.quote.negotiateAcceptTarget"),
          key: "respAccept",
          width: 125,
          align: "center",
          render: (_: unknown, line: LineInput) => (
            <Checkbox
              checked={respAccepted[line.sourcingEventLineId] ?? true}
              disabled={!respSelected.includes(line.sourcingEventLineId)}
              onChange={(e) =>
                setRespAccepted((prev) => ({
                  ...prev,
                  [line.sourcingEventLineId]: e.target.checked,
                }))
              }
            />
          ),
        },
        {
          title: t("supplier.quote.counterUnitPrice"),
          key: "counterUnitPrice",
          width: 220,
          align: "right",
          render: (_: unknown, line: LineInput) => (
            <InputNumber
              min={0}
              precision={2}
              step={0.01}
              formatter={(v) => moneyInputFormatter(v, locale)}
              parser={(v) => moneyInputParser(v, locale)}
              value={rawRespValue(respCounterUnit[line.sourcingEventLineId])}
              onChange={(v) =>
                setRespCounterUnit((prev) => ({
                  ...prev,
                  [line.sourcingEventLineId]: v?.toString() ?? "",
                }))
              }
              disabled={
                !respSelected.includes(line.sourcingEventLineId) ||
                (respAccepted[line.sourcingEventLineId] ?? true)
              }
              placeholder="—"
              style={{ width: "100%", height: 32 }}
              aria-label={`${t("supplier.quote.counterUnitPrice")} #${line.lineNumber}`}
            />
          ),
        },
        {
          title: t("supplier.quote.priceAfter"),
          key: "priceAfter",
          width: 190,
          align: "right",
          render: (_: unknown, line: LineInput) => (
            <Typography.Text strong>
              {formatMoney(agreedUnitPrice(line), currency, locale)}
            </Typography.Text>
          ),
        },
        {
          title: t("sourcingDetail.supplierQuotes.priceChange"),
          key: "respPriceChange",
          width: 195,
          align: "right",
          render: (_: unknown, line: LineInput) =>
            respSelected.includes(line.sourcingEventLineId)
              ? renderPriceChange(
                  line.latestNegotiation?.currentUnitPrice ?? line.unitPrice,
                  agreedUnitPrice(line),
                )
              : "—",
        },
      ],
    },
    ...(negRespLocations.length
      ? [
          {
            title: t("sourcingDetail.supplierQuotes.negotiateColShippingFee"),
            key: "respShippingFees",
            align: "center" as const,
            children: negRespLocationColumns,
          },
        ]
      : []),
  ];
  const historyBeforeOf = (h: QuotationNegotiationHistoryEntry) =>
    h.currentUnitPrice ??
    quote?.lines.find((l) => l.sourcingEventLineId === h.sourcingEventLineId)
      ?.unitPrice ??
    null;

  const historyAgreedOf = (h: QuotationNegotiationHistoryEntry) => {
    const resp = h.supplierResponse;
    if (!resp) return null;
    return resp.acceptedTarget
      ? h.targetUnitPrice
      : (resp.counterUnitPrice ?? historyBeforeOf(h));
  };

  const roundByHistoryId = (() => {
    const map = new Map<string, number>();
    const counts = new Map<string, number>();
    for (const h of quote?.negotiationHistory ?? []) {
      const next = (counts.get(h.sourcingEventLineId) ?? 0) + 1;
      counts.set(h.sourcingEventLineId, next);
      map.set(h.id, next);
    }
    return map;
  })();

  const negotiationHistoryColumns: TableColumnsType<QuotationNegotiationHistoryEntry> =
    [
      {
        title: t("sourcingDetail.trend.roundAxis"),
        key: "round",
        width: 80,
        align: "center",
        render: (_, h) => roundByHistoryId.get(h.id) ?? "—",
      },
      {
        title: t("sourcingDetail.negotiationHistory.col.time"),
        key: "time",
        width: 170,
        render: (_, h) => formatDate(h.createdAt, locale, true),
      },
      {
        title: t("sourcingDetail.supplierQuotes.negotiateItem"),
        key: "item",
        width: 220,
        render: (_, h) =>
          lines.find((l) => l.sourcingEventLineId === h.sourcingEventLineId)
            ?.description ??
          quote?.lines.find(
            (l) => l.sourcingEventLineId === h.sourcingEventLineId,
          )?.description ??
          h.sourcingEventLineId.slice(0, 8),
      },
      {
        title: t("supplier.quote.priceBefore"),
        key: "priceBefore",
        width: 150,
        align: "right",
        render: (_, h) => {
          const before = historyBeforeOf(h);
          return before != null ? formatMoney(before, currency, locale) : "—";
        },
      },
      {
        title: t("sourcingDetail.supplierQuotes.targetUnitPrice"),
        key: "targetUnitPrice",
        width: 150,
        align: "right",
        render: (_, h) =>
          h.targetUnitPrice != null
            ? formatMoney(h.targetUnitPrice, currency, locale)
            : "—",
      },
      {
        title: t("sourcingDetail.negotiationHistory.col.targetChange"),
        key: "targetChange",
        width: 150,
        align: "right",
        render: (_, h) => {
          const before = historyBeforeOf(h);
          return before && h.targetUnitPrice
            ? renderPriceChange(before, h.targetUnitPrice)
            : "—";
        },
      },
      {
        title: t("sourcingDetail.negotiationResponded"),
        key: "response",
        width: 220,
        render: (_, h) => {
          const resp = h.supplierResponse;
          if (!resp) {
            return (
              <StatusTag
                domain="negotiation"
                status="pending"
                size="compact"
                label={t("sourcingDetail.negotiationPending")}
              />
            );
          }
          return (
            <span>
              {resp.acceptedTarget ? (
                <StatusTag
                  domain="negotiation"
                  status="accepted_target"
                  size="compact"
                  label={t("sourcingDetail.negotiationAcceptedTarget")}
                />
              ) : (
                <span>
                  {t("sourcingDetail.negotiationCountered")}
                  {resp.counterUnitPrice != null
                    ? `: ${formatMoney(resp.counterUnitPrice, currency, locale)}`
                    : ""}
                </span>
              )}
              <span style={{ display: "block" }}>
                <Typography.Text type="secondary">
                  {formatDate(resp.createdAt, locale, true)}
                </Typography.Text>
              </span>
            </span>
          );
        },
      },
      {
        title: t("supplier.quote.priceAfter"),
        key: "priceAfter",
        width: 150,
        align: "right",
        render: (_, h) => {
          const agreed = historyAgreedOf(h);
          return agreed != null ? formatMoney(agreed, currency, locale) : "—";
        },
      },
      {
        title: t("sourcingDetail.negotiationHistory.col.afterChange"),
        key: "afterChange",
        width: 160,
        align: "right",
        render: (_, h) => {
          const before = historyBeforeOf(h);
          const agreed = historyAgreedOf(h);
          return h.supplierResponse && before && agreed
            ? renderPriceChange(before, agreed)
            : "—";
        },
      },
      {
        title: t("sourcingDetail.supplierQuotes.noteLabel"),
        key: "note",
        width: 220,
        render: (_, h) => (
          <span>
            {h.note ? <span style={{ display: "block" }}>{h.note}</span> : null}
            {h.supplierResponse?.note ? (
              <span style={{ display: "block" }}>
                <Typography.Text type="secondary">
                  {h.supplierResponse.note}
                </Typography.Text>
              </span>
            ) : null}
            {!h.note && !h.supplierResponse?.note ? "—" : null}
          </span>
        ),
      },
    ];

  const shippingTotals = (() => {
    const byLoc = new Map<string, { label: string; cents: number }>();
    let grand = 0;
    for (const l of lines) {
      (l.deliveryLocations ?? []).forEach((loc, i) => {
        const fee = Number(l.deliveryFeeAmounts?.[i] || 0);
        if (!fee) return;
        const cents = Math.round(fee * 100);
        grand += cents;
        const cur = byLoc.get(loc.id) ?? {
          label: loc.code ?? loc.name ?? loc.id.slice(0, 8),
          cents: 0,
        };
        cur.cents += cents;
        byLoc.set(loc.id, cur);
      });
    }
    return { byLoc, grand };
  })();
  const reviewGrandTotal =
    lines.reduce(
      (acc, l) => acc + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0),
      0,
    ) +
    shippingTotals.grand / 100;

  if (loading) {
    return (
      <LoadingSkeleton
        variant="form"
        formFields={3}
        formColumns={3}
        sections={1}
        tableRows={4}
        tableColumns={3}
      />
    );
  }

  const title =
    quote?.documentNumber ?? formCtx?.documentNumber ?? "New quotation";
  const description =
    formCtx?.title ??
    (quote
      ? `Event #${quote.sourcingEventId.slice(0, 8)}`
      : "Compose quote lines before deadline");

  const incompleteRequired = (reqCtx?.lines ?? []).flatMap((l) =>
    l.requirements
      .filter(
        (r) =>
          r.requirementLevel === "required" &&
          r.completionStatus !== "completed",
      )
      .map((r) => ({
        ...r,
        lineLabel:
          lines.find((x) => x.sourcingEventLineId === l.sourcingEventLineId)
            ?.description ?? l.sourcingEventLineId.slice(0, 8),
      })),
  );
  const submitBlockedByReq =
    quote?.status === "draft" && incompleteRequired.length > 0;
  const missingNeededByLines =
    quote?.status === "draft" ? lines.filter((l) => !l.neededByDate) : [];
  const submitBlockedByDate = missingNeededByLines.length > 0;

  return (
    <div className="ws-form">
      <PageHeader
        kicker="Supplier / Quotations"
        title={title}
        description={description}
        actions={
          <Space wrap>
            <Link to="/supplier/quotations">
              <Button>Back to list</Button>
            </Link>
            {quote?.status === "draft" ? (
              <Button
                type="primary"
                loading={busy === "submit"}
                disabled={
                  busy !== null ||
                  submitBlockedByReq ||
                  submitBlockedByDate ||
                  beforeWindow ||
                  afterWindow
                }
                onClick={() => void submitQuotation()}
              >
                Submit quotation
              </Button>
            ) : null}
            {quote?.negotiationStatus === "negotiating" ? (
              <Button
                type="primary"
                onClick={() => {
                  setStageKey("commercial");
                  window.setTimeout(() => {
                    document
                      .getElementById("supplier-negotiation-panel")
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }, 80);
                }}
              >
                {t("supplier.quote.performNegotiation")}
              </Button>
            ) : null}
            {quote?.status === "submitted" &&
            quote.negotiationStatus !== "negotiating" &&
            quote.buyerDecision !== "accepted" ? (
              <Button
                loading={busy === "revise"}
                disabled={busy !== null}
                onClick={() => void reviseQuotation()}
              >
                {t("supplier.quote.revise")}
              </Button>
            ) : null}
          </Space>
        }
      />

      {error ? (
        <ErrorState
          message={error}
          onRetry={() => void load()}
          style={{ marginBottom: 16 }}
        />
      ) : null}

      {quote ? (
        <Space style={{ marginBottom: 16 }}>
          <StatusTag
            status={
              quote.negotiationStatus === "negotiating"
                ? "negotiating"
                : quote.negotiationStatus === "negotiated"
                  ? "negotiated"
                  : quote.status
            }
          />
          <Typography.Text>
            {t("common.total")}:{" "}
            {formatMoney(quote.totalAmount, quote.currency, locale)}
          </Typography.Text>
        </Space>
      ) : null}

      {rfqCancelled ? (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={t("supplier.quote.rfqCancelledTitle")}
          description={
            rfqSupplierMessage ?? t("supplier.quote.rfqCancelledBody")
          }
        />
      ) : null}

      {!rfqCancelled && rfqCancellationPending ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={t("supplier.quote.rfqPendingTitle")}
          description={t("supplier.quote.rfqPendingBody")}
        />
      ) : null}

      {quote?.status === "closed" ? (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={t("supplier.quote.closedTitle")}
          description={t("supplier.quote.closedHint")}
          action={
            quote.sourcingEventSupplierInvitationId ? (
              <Link
                to={`/supplier/quotations/new?invitationId=${quote.sourcingEventSupplierInvitationId}`}
              >
                <Button type="primary" size="small">
                  {t("supplier.quote.createNew")}
                </Button>
              </Link>
            ) : undefined
          }
        />
      ) : null}

      {beforeWindow ? (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message={t("supplier.quote.windowNotStarted")}
          description={windowStart ? formatDate(windowStart, locale, true) : ""}
        />
      ) : null}

      {afterWindow ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={t("supplier.quote.windowEnded")}
          description={windowEnd ? formatDate(windowEnd, locale, true) : ""}
        />
      ) : null}

      {submitBlockedByDate ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={t("supplier.quote.neededByRequired")}
          description={missingNeededByLines
            .map((l) => `#${l.lineNumber} ${l.description || ""}`)
            .join("; ")}
        />
      ) : null}

      {submitBlockedByReq ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={t("infoSurvey.rfq.submitBlocked")}
          description={incompleteRequired
            .map((r) => `${r.lineLabel} · ${r.templateName ?? ""}`)
            .join("; ")}
          action={
            <Button
              size="small"
              type="primary"
              onClick={() =>
                setReqDrawer({
                  open: true,
                  reqId: incompleteRequired[0].rfqLineRequirementId,
                })
              }
            >
              {t("infoSurvey.rfq.openRequirement")}
            </Button>
          }
        />
      ) : null}

      {quote?.negotiationStatus === "negotiating" &&
      lines.some((l) => l.latestNegotiation) ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={t("sourcingDetail.supplierQuotes.latestNegotiation")}
          description={
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {lines
                .filter((l) => l.latestNegotiation)
                .map((line) => {
                  const neg = line.latestNegotiation!;
                  return (
                    <li key={line.sourcingEventLineId}>
                      <strong>
                        {line.description || `#${line.lineNumber}`}
                      </strong>
                      {neg.targetUnitPrice != null ? (
                        <>
                          {" — "}
                          {t(
                            "sourcingDetail.supplierQuotes.targetUnitPrice",
                          )}:{" "}
                          <strong>
                            {formatMoney(neg.targetUnitPrice, currency, locale)}
                          </strong>
                        </>
                      ) : null}
                      {neg.deliveryFeeTargets.map((fee) => (
                        <span key={fee.deliveryLocationId}>
                          {" — "}
                          {t(
                            "sourcingDetail.supplierQuotes.targetDeliveryFee",
                          )}{" "}
                          {[fee.code, fee.name].filter(Boolean).join(" · ")}:{" "}
                          <strong>
                            {formatMoney(fee.targetFeeAmount, currency, locale)}
                          </strong>
                          {fee.currentFeeAmount != null
                            ? ` (${t("sourcingDetail.supplierQuotes.currentPrice")} ${formatMoney(fee.currentFeeAmount, currency, locale)})`
                            : ""}
                        </span>
                      ))}
                      {neg.note ? <span>{` — ${neg.note}`}</span> : null}
                    </li>
                  );
                })}
            </ul>
          }
        />
      ) : null}

      <Tabs
        activeKey={searchParams.get("tab") === "history" ? "history" : "quote"}
        onChange={(key) => {
          setSearchParams((prev) => {
            const next = new URLSearchParams(prev);
            if (key === "history") {
              next.set("tab", "history");
            } else {
              next.delete("tab");
            }
            return next;
          });
        }}
        items={[
          {
            key: "quote",
            label: t("supplier.quote.tabDetail"),
            children: (
              <>
                {showStageNav ? (
                  <div
                    style={{
                      position: "sticky",
                      top: 0,
                      zIndex: 3,
                      background: "#fff",
                      padding: "4px 0 12px",
                      marginBottom: 12,
                    }}
                  >
                    <Steps
                      size="small"
                      current={currentStageIdx}
                      items={stepItems}
                    />
                  </div>
                ) : null}

                {stageKey === "requirements" ? (
                  <Space
                    direction="vertical"
                    size="middle"
                    style={{ width: "100%", marginBottom: 16 }}
                  >
                    {requiredIncompleteCount ? (
                      <Alert
                        type="warning"
                        showIcon
                        message={t("sourcing.suppliers.priceReqWarning")}
                      />
                    ) : null}
                    <Table
                      size="small"
                      pagination={false}
                      rowKey={(row) => row.line.sourcingEventLineId}
                      dataSource={reqRows.filter((r) => r.reqs.length)}
                      columns={reqStageColumnsEditor}
                      scroll={{ x: "max-content" }}
                    />
                  </Space>
                ) : null}

                {stageKey === "review" ? (
                  <Space
                    direction="vertical"
                    size="middle"
                    style={{ width: "100%", marginBottom: 16 }}
                  >
                    <Descriptions
                      column={2}
                      bordered
                      size="small"
                      title={t("sourcing.suppliers.reviewTitle")}
                    >
                      <Descriptions.Item
                        label={t("terms.paymentTerm")}
                        span={2}
                      >
                        {paymentOptions.map((o) => o.code).join(", ") || "—"} ·{" "}
                        {t(`terms.status.${payStatus}` as never)}
                      </Descriptions.Item>
                      <Descriptions.Item
                        label={t("terms.deliveryTerm")}
                        span={2}
                      >
                        {deliveryOptions.map((o) => o.code).join(", ") || "—"} ·{" "}
                        {t(`terms.status.${delStatus}` as never)}
                      </Descriptions.Item>
                    </Descriptions>
                    <Table
                      size="small"
                      pagination={false}
                      rowKey={(row) => row.line.sourcingEventLineId}
                      dataSource={reqRows.filter((r) => r.reqs.length)}
                      scroll={{ x: "max-content" }}
                      columns={[
                        {
                          title: t("rfq.col.item"),
                          key: "item",
                          width: 300,
                          render: (
                            _: unknown,
                            row: (typeof reqRows)[number],
                          ) => <strong>{row.line.description || "—"}</strong>,
                        },
                        {
                          title: t("sourcing.suppliers.colReqTemplates"),
                          key: "templates",
                          width: 240,
                          render: (
                            _: unknown,
                            row: (typeof reqRows)[number],
                          ) => (
                            <Space size={4} wrap>
                              {row.reqs.map((r) => (
                                <CategoryTag key={r.rfqLineRequirementId}>
                                  {r.templateName ??
                                    r.rfqLineRequirementId.slice(0, 8)}
                                </CategoryTag>
                              ))}
                            </Space>
                          ),
                        },
                        {
                          title: t("common.status"),
                          key: "status",
                          width: 150,
                          render: (
                            _: unknown,
                            row: (typeof reqRows)[number],
                          ) => <CompletionTag status={row.status as never} />,
                        },
                      ]}
                    />
                    <Table
                      size="small"
                      pagination={false}
                      rowKey="sourcingEventLineId"
                      dataSource={lines}
                      scroll={{ x: "max-content" }}
                      columns={[
                        {
                          title: t("rfq.col.item"),
                          key: "item",
                          width: 280,
                          render: (_: unknown, row: LineInput) => (
                            <strong>{row.description || "—"}</strong>
                          ),
                        },
                        {
                          title: t("rfq.col.qty"),
                          key: "quantity",
                          width: 100,
                          align: "right",
                          render: (_: unknown, row: LineInput) =>
                            formatIntQty(row.quantity),
                        },
                        {
                          title: t("sourcingDetail.col.unitPrice"),
                          key: "unitPrice",
                          width: 160,
                          align: "right",
                          render: (_: unknown, row: LineInput) =>
                            row.unitPrice
                              ? formatMoney(row.unitPrice, currency, locale)
                              : "—",
                        },
                        {
                          title: t("sourcingDetail.col.neededBy"),
                          key: "neededByDate",
                          width: 150,
                          render: (_: unknown, row: LineInput) =>
                            row.neededByDate
                              ? formatDate(row.neededByDate, locale)
                              : "—",
                        },
                        {
                          title: t("sourcing.expectedDeliveryDate"),
                          key: "expectedDeliveryDate",
                          width: 170,
                          render: (_: unknown, row: LineInput) =>
                            row.expectedDeliveryDate
                              ? formatDate(row.expectedDeliveryDate, locale)
                              : "—",
                        },
                        {
                          title: t("rfq.col.lineAmount"),
                          key: "lineTotal",
                          width: 170,
                          align: "right",
                          render: (_: unknown, row: LineInput) =>
                            formatMoney(
                              (
                                (Number(row.quantity) || 0) *
                                (Number(row.unitPrice) || 0)
                              ).toFixed(2),
                              currency,
                              locale,
                            ),
                        },
                      ]}
                    />
                    <Flex
                      wrap
                      gap={24}
                      style={{ borderTop: "1px solid #f0f0f0", paddingTop: 10 }}
                    >
                      <span>
                        {t("sourcing.suppliers.priceSummaryItems")}:{" "}
                        <strong>{lines.length}</strong>
                      </span>
                      <span>
                        {t("sourcing.suppliers.priceLocations")}:{" "}
                        <strong>{shippingTotals.byLoc.size}</strong>
                      </span>
                      {[...shippingTotals.byLoc.entries()].map(([locId, v]) => (
                        <span key={locId}>
                          {v.label}:{" "}
                          <strong>
                            {formatMoney(
                              (v.cents / 100).toFixed(2),
                              currency,
                              locale,
                            )}
                          </strong>
                        </span>
                      ))}
                      <span>
                        {t("sourcing.suppliers.reviewGrandTotal")}:{" "}
                        <strong>
                          {formatMoney(
                            reviewGrandTotal.toFixed(2),
                            currency,
                            locale,
                          )}
                        </strong>
                      </span>
                    </Flex>
                  </Space>
                ) : null}

                {stageKey === "commercial" &&
                quote?.negotiationStatus === "negotiating" ? (
                  <Card
                    id="supplier-negotiation-panel"
                    title={t("supplier.quote.negotiationPanel")}
                    variant="borderless"
                    style={{ marginBottom: 16 }}
                  >
                    <Space
                      direction="vertical"
                      size="middle"
                      style={{ width: "100%" }}
                    >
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
                              {t("supplier.quote.respBeforeAmount")}:{" "}
                            </Typography.Text>
                            <Typography.Text strong>
                              {formatMoney(
                                negRespSummary.before.toFixed(2),
                                currency,
                                locale,
                              )}
                            </Typography.Text>
                          </span>
                          <span>
                            <Typography.Text type="secondary">
                              {t("supplier.quote.respBuyerTargetAmount")}:{" "}
                            </Typography.Text>
                            <Typography.Text strong>
                              {formatMoney(
                                negRespSummary.target.toFixed(2),
                                currency,
                                locale,
                              )}
                            </Typography.Text>
                          </span>
                          <span>
                            <Typography.Text type="secondary">
                              {t("supplier.quote.respAgreedAmount")}:{" "}
                            </Typography.Text>
                            <Typography.Text strong>
                              {formatMoney(
                                negRespSummary.agreed.toFixed(2),
                                currency,
                                locale,
                              )}
                            </Typography.Text>
                          </span>
                          <span>
                            <Typography.Text type="secondary">
                              {t("supplier.quote.respChangeAmount")}:{" "}
                            </Typography.Text>
                            <Typography.Text type={negRespChangeType} strong>
                              {formatMoney(
                                negRespSummary.change.toFixed(2),
                                currency,
                                locale,
                              )}{" "}
                              ({negRespSummary.change > 0 ? "+" : ""}
                              {negRespSummary.pct.toFixed(1)}%)
                            </Typography.Text>
                          </span>
                          <span>
                            <Typography.Text type="secondary">
                              {t(
                                "sourcingDetail.supplierQuotes.negotiateScopeSelected",
                              )}
                              :{" "}
                            </Typography.Text>
                            <Typography.Text strong>
                              {negRespSelectedCount}/{negotiatedLines.length}
                            </Typography.Text>
                          </span>
                        </Flex>
                      </div>
                      <Flex
                        justify="space-between"
                        align="center"
                        wrap
                        gap="small"
                      >
                        <Space wrap>
                          <Button
                            size="small"
                            disabled={allRespSelected}
                            onClick={selectAllRespLines}
                          >
                            {t(
                              "sourcingDetail.supplierQuotes.negotiateSelectAll",
                            )}
                          </Button>
                          <Button
                            size="small"
                            disabled={!negRespSelectedCount}
                            onClick={clearRespSelection}
                          >
                            {t(
                              "sourcingDetail.supplierQuotes.negotiateClearSelection",
                            )}
                          </Button>
                        </Space>
                        <Typography.Text type="secondary">
                          {t(
                            "sourcingDetail.supplierQuotes.negotiateSelectedItems",
                          )}
                          :{" "}
                          <Typography.Text strong>
                            {negRespSelectedCount}
                          </Typography.Text>
                        </Typography.Text>
                      </Flex>
                      <Table
                        bordered
                        className="cmp-matrix-table"
                        size="small"
                        rowKey="sourcingEventLineId"
                        pagination={false}
                        columns={negotiationColumns}
                        dataSource={negotiatedLines}
                        scroll={{ x: columnsScrollX(negotiationColumns) }}
                      />
                      {quote.termRevisions?.filter(
                        (r) => r.status === "pending",
                      ).length ? (
                        <div>
                          <Typography.Text strong>
                            {t("terms.negotiationSection")}
                          </Typography.Text>
                          <Space
                            direction="vertical"
                            size={6}
                            style={{ width: "100%", marginTop: 8 }}
                          >
                            {quote.termRevisions
                              .filter((r) => r.status === "pending")
                              .map((rev) => (
                                <Space key={rev.id} wrap>
                                  <CategoryTag>{rev.termType}</CategoryTag>
                                  <Typography.Text>
                                    {rev.fieldKey}:{" "}
                                    {termValueLabel(rev.buyerProposedValue)}
                                  </Typography.Text>
                                  <Button
                                    size="small"
                                    type="primary"
                                    loading={respBusy}
                                    disabled={respBusy}
                                    onClick={() =>
                                      void decideTermRevision(rev.id, true)
                                    }
                                  >
                                    {t("terms.accept")}
                                  </Button>
                                  <Button
                                    size="small"
                                    danger
                                    disabled={respBusy}
                                    onClick={() =>
                                      void decideTermRevision(rev.id, false)
                                    }
                                  >
                                    {t("terms.status.rejected")}
                                  </Button>
                                </Space>
                              ))}
                          </Space>
                        </div>
                      ) : null}
                      <div>
                        <Typography.Text strong>
                          {t("sourcingDetail.supplierQuotes.noteLabel")}
                        </Typography.Text>
                        <Input.TextArea
                          value={respNote}
                          onChange={(e) => setRespNote(e.target.value)}
                          placeholder={t(
                            "sourcingDetail.supplierQuotes.notePlaceholder",
                          )}
                          rows={2}
                          maxLength={1000}
                          showCount
                          style={{ marginTop: 8 }}
                        />
                      </div>
                      <Flex
                        justify="space-between"
                        align="center"
                        wrap
                        gap="small"
                      >
                        <span>
                          {negRespSelectedCount > 0 && !negRespCanSend ? (
                            <Typography.Text type="warning">
                              {t("supplier.quote.respondEmpty")}
                            </Typography.Text>
                          ) : null}
                        </span>
                        <Button
                          type="primary"
                          loading={respBusy}
                          disabled={respBusy || !negRespCanSend}
                          onClick={() => void submitNegotiationResponse()}
                        >
                          {t("supplier.quote.negotiateRespond")}
                        </Button>
                      </Flex>
                    </Space>
                  </Card>
                ) : null}

                {stageKey === "commercial" ? (
                  <>
                    <Card
                      title={t("terms.supplierSection")}
                      variant="borderless"
                      style={{ marginBottom: 16 }}
                    >
                      <Space
                        direction="vertical"
                        size="middle"
                        style={{ width: "100%" }}
                      >
                        <div
                          style={{
                            border: "1px solid #f0f0f0",
                            borderRadius: 8,
                            padding: 12,
                          }}
                        >
                          <Flex
                            justify="space-between"
                            align="center"
                            wrap
                            gap="small"
                          >
                            <Space wrap size={6}>
                              <Typography.Text strong>
                                {t("terms.paymentTerm")}
                              </Typography.Text>
                              {paymentReq?.isRequired ? (
                                <SemanticTag tone="danger" size="compact">
                                  {t("terms.isRequired")}
                                </SemanticTag>
                              ) : null}
                              {paymentReq?.isNegotiable ? (
                                <SemanticTag
                                  tone="neutral"
                                  variant="outline"
                                  size="compact"
                                >
                                  {t("terms.isNegotiable")}
                                </SemanticTag>
                              ) : null}
                              {paymentReq && !paymentReq.allowDeviation ? (
                                <SemanticTag tone="warning" size="compact">
                                  {t("terms.allowDeviation")}
                                </SemanticTag>
                              ) : null}
                            </Space>
                            {paymentReq ? (
                              <Radio.Group
                                size="small"
                                optionType="button"
                                value={payStatus}
                                disabled={!editable}
                                onChange={(e) =>
                                  setPayStatus(
                                    e.target.value as TermResponseStatus,
                                  )
                                }
                                options={[
                                  {
                                    label: t("terms.status.accepted"),
                                    value: "accepted",
                                  },
                                  {
                                    label: t("terms.status.deviation_proposed"),
                                    value: "deviation_proposed",
                                    disabled: !paymentReq.allowDeviation,
                                  },
                                  {
                                    label: t("terms.status.rejected"),
                                    value: "rejected",
                                  },
                                ]}
                              />
                            ) : null}
                          </Flex>

                          {paymentReq ? (
                            <>
                              {payStatus === "accepted" ? (
                                paymentOptions.length ? (
                                  <Radio.Group
                                    value={payProposedTermId}
                                    onChange={(e) =>
                                      setPayProposedTermId(e.target.value)
                                    }
                                    disabled={!editable}
                                    style={{ marginTop: 10, width: "100%" }}
                                  >
                                    <Space
                                      direction="vertical"
                                      size={8}
                                      style={{ width: "100%" }}
                                    >
                                      {paymentOptions.map((o) => (
                                        <Radio
                                          key={o.termId}
                                          value={o.termId}
                                          style={{
                                            display: "flex",
                                            marginInlineStart: 0,
                                          }}
                                        >
                                          <span>
                                            <Typography.Text strong>
                                              {o.code}
                                            </Typography.Text>
                                            <Typography.Text>
                                              {" "}
                                              — {o.name}
                                            </Typography.Text>
                                            <Typography.Text type="secondary">
                                              {" · "}
                                              {paymentScheduleSummary(
                                                o.schedules,
                                              )}
                                            </Typography.Text>
                                          </span>
                                        </Radio>
                                      ))}
                                    </Space>
                                  </Radio.Group>
                                ) : (
                                  <Typography.Text
                                    type="secondary"
                                    style={{ display: "block", marginTop: 8 }}
                                  >
                                    {t("terms.noTerms")}
                                  </Typography.Text>
                                )
                              ) : payStatus === "deviation_proposed" ? (
                                <div style={{ marginTop: 10 }}>
                                  <Typography.Text
                                    type="secondary"
                                    style={{
                                      display: "block",
                                      marginBottom: 6,
                                    }}
                                  >
                                    {t("terms.proposedTerm")}
                                  </Typography.Text>
                                  <Select
                                    showSearch
                                    optionFilterProp="label"
                                    allowClear
                                    style={{ width: "100%", maxWidth: 520 }}
                                    placeholder={t("terms.proposedTerm")}
                                    value={payProposedTermId}
                                    onChange={(v) => setPayProposedTermId(v)}
                                    disabled={!editable}
                                    options={activePaymentTerms.map((x) => ({
                                      value: x.id,
                                      label: `${x.code} — ${x.name} · ${paymentScheduleSummary(x.schedules)}`,
                                    }))}
                                  />
                                </div>
                              ) : null}
                              {payStatus === "accepted" &&
                              paymentOptions.length > 1 &&
                              !payProposedTermId ? (
                                <Typography.Text
                                  type="warning"
                                  style={{ display: "block", marginTop: 8 }}
                                >
                                  {t("supplier.quote.payTermRequired")}
                                </Typography.Text>
                              ) : null}
                            </>
                          ) : (
                            <Typography.Text
                              type="secondary"
                              style={{ display: "block", marginTop: 8 }}
                            >
                              {t("terms.noTerms")}
                            </Typography.Text>
                          )}

                          <Input
                            style={{
                              marginTop: 10,
                              width: "100%",
                              maxWidth: 520,
                            }}
                            placeholder={t("terms.supplierRemark")}
                            value={payRemark}
                            onChange={(e) => setPayRemark(e.target.value)}
                            disabled={!editable}
                          />
                        </div>

                        <div
                          style={{
                            border: "1px solid #f0f0f0",
                            borderRadius: 8,
                            padding: 12,
                          }}
                        >
                          <Flex
                            justify="space-between"
                            align="center"
                            wrap
                            gap="small"
                          >
                            <Space wrap size={6}>
                              <Typography.Text strong>
                                {t("terms.deliveryTerm")}
                              </Typography.Text>
                              {deliveryReq?.isRequired ? (
                                <SemanticTag tone="danger" size="compact">
                                  {t("terms.isRequired")}
                                </SemanticTag>
                              ) : null}
                              {deliveryReq?.isNegotiable ? (
                                <SemanticTag
                                  tone="neutral"
                                  variant="outline"
                                  size="compact"
                                >
                                  {t("terms.isNegotiable")}
                                </SemanticTag>
                              ) : null}
                              {deliveryReq && !deliveryReq.allowDeviation ? (
                                <SemanticTag tone="warning" size="compact">
                                  {t("terms.allowDeviation")}
                                </SemanticTag>
                              ) : null}
                            </Space>
                            {deliveryReq ? (
                              <Radio.Group
                                size="small"
                                optionType="button"
                                value={delStatus}
                                disabled={!editable}
                                onChange={(e) =>
                                  setDelStatus(
                                    e.target.value as TermResponseStatus,
                                  )
                                }
                                options={[
                                  {
                                    label: t("terms.status.accepted"),
                                    value: "accepted",
                                  },
                                  {
                                    label: t("terms.status.deviation_proposed"),
                                    value: "deviation_proposed",
                                    disabled: !deliveryReq.allowDeviation,
                                  },
                                  {
                                    label: t("terms.status.rejected"),
                                    value: "rejected",
                                  },
                                ]}
                              />
                            ) : null}
                          </Flex>

                          {deliveryReq ? (
                            <>
                              {delStatus === "accepted" ? (
                                deliveryOptions.length ? (
                                  <Radio.Group
                                    value={delProposedTermId}
                                    onChange={(e) =>
                                      setDelProposedTermId(e.target.value)
                                    }
                                    disabled={!editable}
                                    style={{ marginTop: 10, width: "100%" }}
                                  >
                                    <Space
                                      direction="vertical"
                                      size={8}
                                      style={{ width: "100%" }}
                                    >
                                      {deliveryOptions.map((o) => (
                                        <Radio
                                          key={o.termId}
                                          value={o.termId}
                                          style={{
                                            display: "flex",
                                            marginInlineStart: 0,
                                          }}
                                        >
                                          <span>
                                            <Typography.Text strong>
                                              {o.code}
                                            </Typography.Text>
                                            <Typography.Text>
                                              {" "}
                                              — {o.name}
                                            </Typography.Text>
                                            <Typography.Text type="secondary">
                                              {" · "}
                                              {leadTimeSummary(o)}
                                            </Typography.Text>
                                          </span>
                                        </Radio>
                                      ))}
                                    </Space>
                                  </Radio.Group>
                                ) : (
                                  <Typography.Text
                                    type="secondary"
                                    style={{ display: "block", marginTop: 8 }}
                                  >
                                    {t("terms.noTerms")}
                                  </Typography.Text>
                                )
                              ) : delStatus === "deviation_proposed" ? (
                                <div style={{ marginTop: 10 }}>
                                  <Typography.Text
                                    type="secondary"
                                    style={{
                                      display: "block",
                                      marginBottom: 6,
                                    }}
                                  >
                                    {t("terms.proposedTerm")}
                                  </Typography.Text>
                                  <Select
                                    showSearch
                                    optionFilterProp="label"
                                    allowClear
                                    style={{ width: "100%", maxWidth: 520 }}
                                    placeholder={t("terms.proposedTerm")}
                                    value={delProposedTermId}
                                    onChange={(v) => setDelProposedTermId(v)}
                                    disabled={!editable}
                                    options={activeDeliveryTerms.map((x) => ({
                                      value: x.id,
                                      label: `${x.code} — ${x.name} · ${leadTimeSummary(x)}`,
                                    }))}
                                  />
                                  <Typography.Text
                                    type="secondary"
                                    style={{
                                      display: "block",
                                      margin: "10px 0 6px",
                                    }}
                                  >
                                    {t("terms.field.leadTime")}
                                  </Typography.Text>
                                  <InputNumber
                                    min={0}
                                    placeholder={t("terms.field.leadTime")}
                                    value={delLeadDays}
                                    onChange={(v) =>
                                      setDelLeadDays(v ?? undefined)
                                    }
                                    disabled={!editable}
                                    style={{ width: 200 }}
                                  />
                                </div>
                              ) : null}
                              {delStatus === "accepted" &&
                              deliveryOptions.length > 1 &&
                              !delProposedTermId ? (
                                <Typography.Text
                                  type="warning"
                                  style={{ display: "block", marginTop: 8 }}
                                >
                                  {t("supplier.quote.delTermRequired")}
                                </Typography.Text>
                              ) : null}
                            </>
                          ) : (
                            <Typography.Text
                              type="secondary"
                              style={{ display: "block", marginTop: 8 }}
                            >
                              {t("terms.noTerms")}
                            </Typography.Text>
                          )}

                          <Input
                            style={{
                              marginTop: 10,
                              width: "100%",
                              maxWidth: 520,
                            }}
                            placeholder={t("terms.supplierRemark")}
                            value={delRemark}
                            onChange={(e) => setDelRemark(e.target.value)}
                            disabled={!editable}
                          />
                        </div>
                      </Space>
                    </Card>
                  </>
                ) : null}

                {stageKey === "commercial" ? (
                  <>
                    <Card variant="borderless">
                      <Form layout="vertical" onFinish={() => void saveDraft()}>
                        <FormFieldsGrid>
                          <Form.Item label="Currency">
                            <Input
                              value={currency}
                              maxLength={3}
                              onChange={(e) =>
                                setCurrency(e.target.value.toUpperCase())
                              }
                              disabled={!editable}
                            />
                          </Form.Item>
                          <Form.Item label="Validity date">
                            <DatePicker
                              style={{ width: "100%" }}
                              value={validityDate ? dayjs(validityDate) : null}
                              onChange={(d) =>
                                setValidityDate(d ? d.format("YYYY-MM-DD") : "")
                              }
                              disabled={!editable}
                            />
                          </Form.Item>
                          <Form.Item label="Lead time (days)">
                            <InputNumber
                              min={0}
                              style={{ width: "100%" }}
                              value={leadTimeDays}
                              onChange={(v) =>
                                setLeadTimeDays(typeof v === "number" ? v : 0)
                              }
                              disabled={!editable}
                            />
                          </Form.Item>
                        </FormFieldsGrid>

                        <Flex
                          justify="flex-end"
                          align="center"
                          gap="small"
                          style={{ marginTop: 16 }}
                        >
                          <Typography.Text>
                            {t("supplier.quote.togglePriceComparison")}
                          </Typography.Text>
                          <Switch
                            checked={showPriceComparison}
                            onChange={setShowPriceComparison}
                            aria-label={t(
                              "supplier.quote.togglePriceComparison",
                            )}
                          />
                        </Flex>

                        <div style={{ marginTop: 16 }}>
                          <QuotationFinancialSummary
                            summary={entrySummary}
                            currency={currency}
                          />
                        </div>
                        <Flex justify="flex-end" style={{ marginTop: 12 }}>
                          <QuotationViewSwitcher
                            value={quotationView}
                            onChange={setQuotationView}
                          />
                        </Flex>
                        {quotationView === "detail" ? (
                          <div style={{ marginTop: 12 }}>
                            <QuotationDetailView
                              lines={entryLines}
                              onLinesChange={handleEntryLinesChange}
                              currency={currency}
                              disabled={!editable}
                              detailExtra={(line) => {
                                if (!showPriceComparison) return null;
                                const orig = lines.find(
                                  (l) =>
                                    l.sourcingEventLineId === line.eventLineId,
                                );
                                const neg = orig?.latestNegotiation;
                                if (!orig || !neg) return null;
                                return (
                                  <div className="qentry-info-grid">
                                    <div className="qentry-info-field">
                                      <Typography.Text type="secondary">
                                        {t("supplier.quote.priceBefore")}
                                      </Typography.Text>
                                      <span>
                                        {neg.currentUnitPrice
                                          ? formatMoney(
                                              neg.currentUnitPrice,
                                              currency,
                                              locale,
                                            )
                                          : "—"}
                                      </span>
                                    </div>
                                    <div className="qentry-info-field">
                                      <Typography.Text type="secondary">
                                        {t(
                                          "sourcingDetail.supplierQuotes.negotiationPrice",
                                        )}
                                      </Typography.Text>
                                      <span>
                                        {neg.targetUnitPrice
                                          ? formatMoney(
                                              neg.targetUnitPrice,
                                              currency,
                                              locale,
                                            )
                                          : "—"}
                                      </span>
                                    </div>
                                    <div className="qentry-info-field">
                                      <Typography.Text type="secondary">
                                        {t(
                                          "sourcingDetail.supplierQuotes.variance",
                                        )}
                                      </Typography.Text>
                                      {renderVariance(
                                        neg.currentUnitPrice,
                                        neg.targetUnitPrice,
                                        currency,
                                        locale,
                                      )}
                                    </div>
                                  </div>
                                );
                              }}
                            />
                          </div>
                        ) : (
                          <Table
                            bordered
                            className="cmp-matrix-table"
                            size="small"
                            rowKey="sourcingEventLineId"
                            pagination={false}
                            columns={lineColumns}
                            dataSource={lines}
                            scroll={{ x: columnsScrollX(lineColumns) }}
                            style={{ marginTop: 8 }}
                          />
                        )}

                        {editable ? (
                          <div className="ws-form__actions">
                            <Typography.Text
                              strong
                              style={{ marginRight: "auto" }}
                            >
                              {t("common.total")}:{" "}
                              {formatMoney(
                                liveTotal.toFixed(2),
                                currency,
                                locale,
                              )}
                            </Typography.Text>
                            <Link to="/supplier/quotations">
                              <Button>Cancel</Button>
                            </Link>
                            <Button
                              type="primary"
                              htmlType="submit"
                              loading={busy === "save"}
                              disabled={busy !== null}
                            >
                              Save draft
                            </Button>
                          </div>
                        ) : null}
                      </Form>
                    </Card>
                  </>
                ) : null}

                {showStageNav ? (
                  <Flex
                    justify="space-between"
                    align="center"
                    wrap
                    gap="small"
                    style={{ marginTop: 16 }}
                  >
                    <span>
                      {currentStageIdx > 0 ? (
                        <Button
                          onClick={() =>
                            setStageKey(stageKeys[currentStageIdx - 1])
                          }
                        >
                          {t("sourcing.suppliers.prevStage")}
                        </Button>
                      ) : (
                        <span />
                      )}
                    </span>
                    <Space wrap>
                      {stageKey === "requirements" &&
                      requiredIncompleteCount > 0 ? (
                        <Typography.Text type="warning">
                          {requiredIncompleteCount}{" "}
                          {t("infoSurvey.rfq.requiredFieldsLeft")}
                        </Typography.Text>
                      ) : null}
                      {stageKey === "commercial" && commercialMissing ? (
                        <Typography.Text type="warning">
                          {t("supplier.quote.neededByRequired")}
                        </Typography.Text>
                      ) : null}
                      {stageKey === "requirements" ? (
                        <Button
                          type="primary"
                          disabled={requiredIncompleteCount > 0}
                          onClick={() => setStageKey("commercial")}
                        >
                          {t("sourcing.suppliers.nextStage")}
                        </Button>
                      ) : null}
                      {stageKey === "commercial" ? (
                        <Button
                          type="primary"
                          disabled={commercialMissing}
                          onClick={() => setStageKey("review")}
                        >
                          {t("sourcing.suppliers.nextStage")}
                        </Button>
                      ) : null}
                      {stageKey === "review" ? (
                        <Button
                          type="primary"
                          loading={busy === "submit"}
                          disabled={
                            busy !== null ||
                            submitBlockedByReq ||
                            submitBlockedByDate ||
                            requiredIncompleteCount > 0
                          }
                          onClick={() => void submitQuotation()}
                        >
                          {t("sourcing.suppliers.priceComplete")}
                        </Button>
                      ) : null}
                    </Space>
                  </Flex>
                ) : null}
              </>
            ),
          },
          {
            key: "history",
            label: t("sourcingDetail.negotiationHistory"),
            children: (
              <>
                {quote?.negotiationHistory?.length ? (
                  <EnterpriseTable
                    rowKey="id"
                    pagination={false}
                    columns={negotiationHistoryColumns}
                    dataSource={quote.negotiationHistory}
                  />
                ) : (
                  <Typography.Text type="secondary">
                    {t("sourcingDetail.negotiationHistoryEmpty")}
                  </Typography.Text>
                )}
              </>
            ),
          },
        ]}
      />

      <QuotationRfqRequirementsDrawer
        open={reqDrawer.open}
        onClose={() => setReqDrawer({ open: false, reqId: null })}
        quotationId={quote?.id ?? null}
        mode="supplier"
        editable={quote?.status === "draft"}
        initialRequirementId={reqDrawer.reqId}
        lineLabels={Object.fromEntries(
          lines.map((l) => [
            l.sourcingEventLineId,
            l.description || `#${l.lineNumber}`,
          ]),
        )}
        onChanged={() => {
          if (quote?.id) void refreshReqCtx(quote.id);
        }}
      />
    </div>
  );
}

function FormFieldsGrid({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
        gap: 16,
      }}
    >
      {children}
    </div>
  );
}
