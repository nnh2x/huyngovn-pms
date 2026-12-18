import {
  lazy,
  startTransition,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  Alert,
  Avatar,
  Button,
  Card,
  Descriptions,
  Drawer,
  Result,
  Select,
  Space,
  Table,
  Tabs,
  Typography,
  message,
} from "antd";
import type { TableColumnsType, TabsProps } from "antd";
import { DownOutlined, RightOutlined } from "@ant-design/icons";
import type { ReactNode } from "react";
import { SupplierNegotiationDrawer } from "../../components/sourcing/comparison/SupplierNegotiationDrawer";
import { AiAssistantDrawer } from "../../components/ai/AiAssistantDrawer";
import {
  useSourcingEventsApi,
  useListPurchaseOrdersForSourcingEventQuery,
} from "../../api/sourcing-events";
import { downloadTextFile, rowsToCsv } from "../../utils/csv";
import { usePurchaseRequisitionsApi } from "../../api/purchase-requisitions";
import {
  useBudgetAccountsApi,
  type BudgetAccount,
} from "../../api/budget-accounts";
import { useItemsApi } from "../../api/items";
import {
  useDeliveryLocationsApi,
  type DeliveryLocationListItem,
} from "../../api/delivery-locations";
import { useBuyerSuppliersApi } from "../../api/buyer-suppliers";
import { useBuyerSupplierDirectoryApi } from "../../api/buyer-supplier-directory";
import { useSourcingInvitationsApi } from "../../api/sourcing-invitations";
import { useSupplierQuotationsApi } from "../../api/supplier-quotations";
import {
  RobotOutlined,
  SendOutlined,
  StopOutlined,
  UnlockOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";
import { useAuth } from "../../context/AuthContext";
import { NegotiationHistoryPanel } from "../../components/sourcing/NegotiationHistoryPanel";
import {
  CategoryTag,
  SemanticTag,
  StatusTag,
} from "../../components/layout/StatusTag";
import { LoadingSkeleton } from "../../components/ui/LoadingSkeleton";
import { PageHeader } from "../../components/ui/PageHeader";
import { CancelSourcingEventDialog } from "../../components/sourcing/CancelSourcingEventDialog";
import { en, type MessageKey } from "../../i18n/messages";
import { DevQuotationDumpButton } from "../../components/sourcing/DevQuotationDump";
import type { ItemMaster } from "../../types/item";
import type { PurchaseOrderListItem } from "../../types/purchase-order";
import type { PurchaseRequisitionDetail } from "../../types/purchase-requisition";
import type {
  PriceTrend,
  QuotationComparison,
  SourcingAward,
  SupplierQuotationDetail,
  SourcingEvaluationResult,
  SourcingEventDetail,
} from "../../types/sourcing";
import { useSupplierLookup } from "../../hooks/useSupplierLookup";
import { DynamicFormRenderer } from "../../components/information-survey/DynamicFormRenderer";
import { flattenFields } from "../../utils/dynamic-form";
import { useInformationSurveyApi } from "../../api/information-survey";
import type { RfqLineRequirementEntry } from "../../types/information-survey";
import { useI18n } from "../../i18n/LocaleProvider";
import { formatDate, formatMoney } from "../../utils/format";
import { markInteractionStart, measureAfterPaint } from "../../utils/perf";
import {
  deliveryOptionsOf,
  paymentOptionsOf,
} from "../../types/procurement-terms";

import { SourcingEventTab } from "../../types/enums";

type TabKey = SourcingEventTab;

function CollapsibleCell({
  summary,
  children,
}: {
  summary: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <Button
        type="text"
        size="small"
        icon={open ? <DownOutlined /> : <RightOutlined />}
        onClick={() => setOpen((v) => !v)}
        style={{ paddingInline: 4, maxWidth: "100%" }}
      >
        <span
          style={{
            display: "inline-block",
            maxWidth: 520,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
            verticalAlign: "bottom",
          }}
        >
          {summary}
        </span>
      </Button>
      {open ? <div style={{ marginTop: 6 }}>{children}</div> : null}
    </div>
  );
}

// Heavy tab panels load on first activation instead of inflating
// the RFQ detail chunk parsed at route entry.
const SourcingSuppliersPanel = lazy(() =>
  import("../../components/sourcing/SourcingSuppliersPanel").then((m) => ({
    default: m.SourcingSuppliersPanel,
  })),
);
const SourcingSupplierQuotesPanel = lazy(() =>
  import("../../components/sourcing/SourcingSupplierQuotesPanel").then((m) => ({
    default: m.SourcingSupplierQuotesPanel,
  })),
);
const QuotationComparisonWorkspace = lazy(() =>
  import("../../components/sourcing/comparison/QuotationComparisonWorkspace").then(
    (m) => ({ default: m.QuotationComparisonWorkspace }),
  ),
);
const SourcingAwardPanel = lazy(() =>
  import("../../components/sourcing/SourcingAwardPanel").then((m) => ({
    default: m.SourcingAwardPanel,
  })),
);
const SourcingEvaluationPanel = lazy(() =>
  import("../../components/sourcing/SourcingEvaluationPanel").then((m) => ({
    default: m.SourcingEvaluationPanel,
  })),
);
const SourcingProgressStepper = lazy(() =>
  import("../../components/sourcing/SourcingProgressStepper").then((m) => ({
    default: m.SourcingProgressStepper,
  })),
);
const RfqBuyerRequirementsPanel = lazy(() =>
  import("../../components/information-survey/RfqBuyerRequirementsPanel").then(
    (m) => ({ default: m.RfqBuyerRequirementsPanel }),
  ),
);

function TabPanelFallback() {
  return <LoadingSkeleton variant="table" tableRows={6} tableColumns={5} />;
}

function cancelReasonLabel(
  code: string | null | undefined,
  t: (key: MessageKey) => string,
): string {
  if (!code) return "—";
  const key = `cancel.reason.${code}`;
  return key in en ? t(key as MessageKey) : code.replaceAll("_", " ");
}

export function BuyerSourcingEventDetailPage() {
  const {
    getSourcingEvent,
    getQuotationComparison,
    getPriceTrend,
    getEvaluationResults,
    getSourcingAward,
    openSourcingQuotations,
    closeSourcingEvent,
  } = useSourcingEventsApi();
  const infoApi = useInformationSurveyApi();
  const { getPurchaseRequisition } = usePurchaseRequisitionsApi();
  const { listBudgetAccounts } = useBudgetAccountsApi();
  const { listItems } = useItemsApi();
  const { listActiveDeliveryLocations } = useDeliveryLocationsApi();
  const { listBuyerSuppliers } = useBuyerSuppliersApi();
  const { listBuyerSupplierDirectory } = useBuyerSupplierDirectoryApi();
  const { listSourcingEventInvitations, inviteSuppliersToSourcingEvent } =
    useSourcingInvitationsApi();
  const { listSupplierQuotationsByEvent } = useSupplierQuotationsApi();

  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = (searchParams.get("tab") as TabKey) || SourcingEventTab.Overview;
  const { session } = useAuth();
  const { t, locale } = useI18n();
  const { getSupplierLabel } = useSupplierLookup();
  const [event, setEvent] = useState<SourcingEventDetail | null>(null);
  const [comparison, setComparison] = useState<QuotationComparison | null>(
    null,
  );
  const [results, setResults] = useState<SourcingEvaluationResult[]>([]);
  const [award, setAward] = useState<SourcingAward | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [openBusy, setOpenBusy] = useState(false);
  const [closeBusy, setCloseBusy] = useState(false);
  const [sendBusy, setSendBusy] = useState(false);
  const ordersQuery = useListPurchaseOrdersForSourcingEventQuery(id ?? "", {
    skip: !id || !session?.token,
  });
  const eventPos = ordersQuery.currentData ?? [];
  const [trendData, setTrendData] = useState<PriceTrend | null>(null);
  const [trendLineId, setTrendLineId] = useState<string | undefined>(undefined);
  const [aiOpen, setAiOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [aiWsContext, setAiWsContext] = useState<{
    view: string;
    metric: string;
    selectedQuotationIds: string[];
  } | null>(null);
  const [drawerQuoteId, setDrawerQuoteId] = useState<string | null>(null);
  const [drawerFocusRound, setDrawerFocusRound] = useState<number | null>(null);
  const [supplierQuotes, setSupplierQuotes] = useState<
    SupplierQuotationDetail[]
  >([]);
  const pageRootRef = useRef<HTMLDivElement>(null);

  // Keep the tab bar pinned under the sticky PageHeader while the
  // workspace scrolls: feed the measured header height into the
  // --rfq-tabs-top CSS variable (set on the scroll container and
  // inherited by .rfq-detail-tabs).
  useEffect(() => {
    const root = pageRootRef.current;
    const header = root?.querySelector(".page-header");
    if (!root || !header) return;
    const apply = () => {
      root.style.setProperty(
        "--rfq-tabs-top",
        `${header.getBoundingClientRect().height}px`,
      );
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(header);
    return () => observer.disconnect();
    // Re-run once the detail finishes loading (refs are null during
    // the skeleton state).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event?.id, loading]);
  const [supplierQuotesOpenedAt, setSupplierQuotesOpenedAt] = useState<
    string | null
  >(null);
  const [previewReq, setPreviewReq] = useState<RfqLineRequirementEntry | null>(
    null,
  );
  const [reqByRfqLine, setReqByRfqLine] = useState<
    Record<string, RfqLineRequirementEntry[]>
  >({});
  const [reqTemplateNameById, setReqTemplateNameById] = useState<
    Record<string, string>
  >({});
  /** Linked PR details + lookup tables used to enrich the Overview tab
   * (source PR, budget account, item name per line). */
  const [prDetails, setPrDetails] = useState<
    Record<string, PurchaseRequisitionDetail>
  >({});
  const [budgetById, setBudgetById] = useState<Record<string, BudgetAccount>>(
    {},
  );
  const [itemById, setItemById] = useState<Record<string, ItemMaster>>({});
  const [deliveryLocationById, setDeliveryLocationById] = useState<
    Record<string, DeliveryLocationListItem>
  >({});

  const tabExtrasLoadedRef = useRef<Set<string>>(new Set());

  // Comparison/evaluation/award payloads are only needed by the
  // Quotes, Evaluation and Award tabs — fetch them on first
  // activation instead of blocking the initial detail render.
  const loadTabExtras = useCallback(async () => {
    if (!session?.token || !id || tabExtrasLoadedRef.current.has(id)) return;
    tabExtrasLoadedRef.current.add(id);
    try {
      const [cmp, rank, aw] = await Promise.all([
        getQuotationComparison(id).catch(() => null),
        getEvaluationResults(id).catch(() => []),
        getSourcingAward(id),
      ]);
      setComparison(cmp);
      setResults(rank);
      setAward(aw);
    } catch {
      tabExtrasLoadedRef.current.delete(id);
    }
  }, [
    session?.token,
    id,
    getQuotationComparison,
    getEvaluationResults,
    getSourcingAward,
  ]);

  const load = useCallback(
    async (withExtras = true) => {
      if (!session?.token || !id) return;
      setLoading(true);
      setError(null);
      try {
        const ev = await getSourcingEvent(id);
        setEvent(ev);
        if (withExtras) {
          const [cmp, rank, aw] = await Promise.all([
            getQuotationComparison(id).catch(() => null),
            getEvaluationResults(id).catch(() => []),
            getSourcingAward(id),
          ]);
          setComparison(cmp);
          setResults(rank);
          setAward(aw);
          tabExtrasLoadedRef.current.add(id);
        }
        const [trend, sq] = await Promise.all([
          getPriceTrend(id).catch(() => null),
          listSupplierQuotationsByEvent(id).catch(() => null),
        ]);
        setTrendData(trend);
        if (trend?.sourcingEventLineId) {
          setTrendLineId(trend.sourcingEventLineId);
        }
        setSupplierQuotes(sq?.quotations ?? []);
        setSupplierQuotesOpenedAt(sq?.quotationsOpenedAt ?? null);

        // Enrichment fetches (best-effort): distinct linked PRs, budget
        // account directory and item catalog for line-level display.
        const prIds = [
          ...new Set(
            ev.lines
              .map((l) => l.purchaseRequisitionId)
              .filter((v): v is string => Boolean(v)),
          ),
        ];
        const [
          prList,
          budgets,
          items,
          deliveryLocations,
          eventReqs,
          reqTemplates,
        ] = await Promise.all([
          Promise.all(
            prIds.map((prId) =>
              getPurchaseRequisition(prId)
                .then((detail) => [prId, detail] as const)
                .catch(() => null),
            ),
          ),
          listBudgetAccounts().catch(() => []),
          listItems().catch(() => []),
          listActiveDeliveryLocations().catch(() => []),
          infoApi.listEventRfqRequirements(id).catch(() => []),
          infoApi
            .listTemplates({
              templateType: "rfq_pr_item_requirement",
              page: 1,
              limit: 100,
            })
            .catch(() => null),
        ]);
        setReqByRfqLine(
          Object.fromEntries(
            eventReqs.map((l) => [l.rfqLineId, l.requirements]),
          ),
        );
        if (reqTemplates) {
          setReqTemplateNameById(
            Object.fromEntries(reqTemplates.data.map((x) => [x.id, x.name])),
          );
        }
        setPrDetails(
          Object.fromEntries(prList.filter(Boolean).map((e) => [e![0], e![1]])),
        );
        setBudgetById(Object.fromEntries(budgets.map((b) => [b.id, b])));
        setItemById(Object.fromEntries(items.map((i) => [i.id, i])));
        setDeliveryLocationById(
          Object.fromEntries(deliveryLocations.map((l) => [l.id, l])),
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : "Load failed");
        setEvent(null);
      } finally {
        setLoading(false);
      }
    },
    [session?.token, id],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  useEffect(() => {
    measureAfterPaint("rfq-tab-switch");
  }, [tab]);

  useEffect(() => {
    if (!event?.id) return;
    if (
      tab === SourcingEventTab.Quotes ||
      tab === SourcingEventTab.Evaluation ||
      tab === SourcingEventTab.Award
    ) {
      void loadTabExtras();
    }
  }, [tab, event?.id, loadTabExtras]);

  useEffect(() => {
    if (!session?.token || !id || !trendLineId) return;
    if (trendData?.sourcingEventLineId === trendLineId) return;
    let cancelled = false;
    void getPriceTrend(id, trendLineId)
      .then((d) => {
        if (!cancelled) setTrendData(d);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [
    trendLineId,
    trendData?.sourcingEventLineId,
    session?.token,
    id,
    getPriceTrend,
  ]);

  useEffect(() => {
    if (!event) return;
    const expected = `/buyer/${event.eventType}/${event.id}`;
    if (location.pathname !== expected) {
      void navigate(`${expected}${location.search}`, { replace: true });
    }
  }, [event, location.pathname, location.search, navigate]);

  // One-click send: invite every approved supplier that has not been
  // invited yet (active links + approved directory entries), then show
  // the Suppliers tab with the sent invitations.
  async function sendToSuppliers(): Promise<void> {
    if (!session?.token || !id) return;
    setSendBusy(true);
    setError(null);
    try {
      const [supplierLinks, eventInvites, directory] = await Promise.all([
        listBuyerSuppliers(),
        listSourcingEventInvitations(id),
        listBuyerSupplierDirectory().catch(() => []),
      ]);
      const activeLinks = supplierLinks.filter((l) => l.status === "active");
      const linkedProfileIds = new Set(
        activeLinks.map((l) => l.supplierProfileId).filter(Boolean),
      );
      const linkById = new Map(activeLinks.map((l) => [l.id, l]));
      const invitedLinkIds = new Set(
        eventInvites.map((i) => i.buyerSupplierRelationshipId),
      );
      const invitedProfileIds = new Set(
        eventInvites
          .map(
            (i) =>
              linkById.get(i.buyerSupplierRelationshipId)?.supplierProfileId,
          )
          .filter(Boolean) as string[],
      );
      const linkIds = activeLinks
        .filter((l) => !invitedLinkIds.has(l.id))
        .map((l) => l.id);
      const profileIds = directory
        .filter(
          (entry) =>
            entry.status === "approved" &&
            !linkedProfileIds.has(entry.id) &&
            !invitedProfileIds.has(entry.id),
        )
        .map((entry) => entry.id);
      if (linkIds.length + profileIds.length === 0) {
        setError(t("sourcingDetail.allSuppliersInvited"));
        return;
      }
      await inviteSuppliersToSourcingEvent(id, linkIds, profileIds);
      await load();
      setSearchParams({ tab: SourcingEventTab.Suppliers });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Send failed");
    } finally {
      setSendBusy(false);
    }
  }

  async function closeRfq(): Promise<void> {
    if (!session?.token || !id) return;
    setCloseBusy(true);
    setError(null);
    try {
      await closeSourcingEvent(id);
      message.success(t("awardWs.closed"));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Close RFQ failed");
    } finally {
      setCloseBusy(false);
    }
  }

  async function openQuotations(): Promise<void> {
    if (!session?.token || !id) return;
    setOpenBusy(true);
    setError(null);
    try {
      await openSourcingQuotations(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Open quotations failed");
    } finally {
      setOpenBusy(false);
    }
  }

  const prLineById = useMemo(() => {
    const map = new Map<string, PurchaseRequisitionDetail["lines"][number]>();
    for (const detail of Object.values(prDetails)) {
      for (const line of detail.lines) map.set(line.id, line);
    }
    return map;
  }, [prDetails]);

  const rfqLineLabels = useMemo(() => {
    const labels: Record<string, string> = {};
    for (const line of event?.lines ?? []) {
      const prLine = line.purchaseRequisitionLineId
        ? prLineById.get(line.purchaseRequisitionLineId)
        : undefined;
      const item = prLine?.itemMasterId
        ? itemById[prLine.itemMasterId]
        : undefined;
      labels[line.id] = item
        ? `${item.itemCode} \u2014 ${item.name}`
        : (prLine?.description ??
          (prLine?.lineNumber != null
            ? `#${prLine.lineNumber}`
            : line.id.slice(0, 8)));
    }
    return labels;
  }, [event, prLineById, itemById]);

  const linkedPrs = useMemo(
    () =>
      [
        ...new Set(
          event?.lines
            .map((l) => l.purchaseRequisitionId)
            .filter(Boolean) as string[],
        ),
      ].map((prId) => ({ id: prId, detail: prDetails[prId] })),
    [event, prDetails],
  );

  // Delivery-charge lines are not sourced on the event (suppliers do
  // not quote them), but the PR's per-allocation delivery fees must
  // still be visible here: append any linked PR delivery lines that
  // are not already represented among the event lines.
  const displayEventLines = useMemo(() => {
    if (!event) return [];
    const existing = new Set(
      event.lines.map((l) => l.purchaseRequisitionLineId).filter(Boolean),
    );
    const extra: SourcingEventDetail["lines"] = [];
    for (const { id: prId, detail } of linkedPrs) {
      if (!detail) continue;
      for (const line of detail.lines) {
        if (line.lineType !== "delivery" || existing.has(line.id)) continue;
        extra.push({
          id: line.id,
          purchaseRequisitionId: prId,
          purchaseRequisitionLineId: line.id,
          description: line.description ?? null,
          amount: line.amount,
        });
      }
    }
    return [...event.lines, ...extra];
  }, [event, linkedPrs]);

  const extraDeliveryTotal = useMemo(
    () =>
      displayEventLines
        .slice(event?.lines.length ?? 0)
        .reduce((sum, l) => sum + (Number(l.amount) || 0), 0),
    [displayEventLines, event],
  );

  const money = (v: string | null | undefined) =>
    v == null ? "—" : formatMoney(v, "VND", locale);

  const eventLineColumns: TableColumnsType<
    SourcingEventDetail["lines"][number]
  > = useMemo(
    () => [
      {
        title: "#",
        key: "index",
        width: 48,
        align: "center",
        render: (_, __, index) => index + 1,
      },
      {
        title: t("sourcingDetail.col.pr"),
        key: "pr",
        width: 150,
        render: (_, record) => {
          const pr = record.purchaseRequisitionId
            ? prDetails[record.purchaseRequisitionId]
            : undefined;
          if (!record.purchaseRequisitionId) return "—";
          return pr ? (
            <Link to={`/buyer/purchase-requisitions/${pr.id}`}>
              {pr.documentNumber}
            </Link>
          ) : (
            <Typography.Text type="secondary">
              {record.purchaseRequisitionId.slice(0, 8)}…
            </Typography.Text>
          );
        },
      },
      {
        title: t("sourcingDetail.col.description"),
        key: "description",
        width: 240,
        render: (_, record) => {
          const prLine = record.purchaseRequisitionLineId
            ? prLineById.get(record.purchaseRequisitionLineId)
            : undefined;
          const base = prLine?.description || record.description || "—";
          if (prLine?.lineType === "delivery" && prLine.deliveryLocationId) {
            const loc = deliveryLocationById[prLine.deliveryLocationId];
            const address =
              prLine.deliveryAddress ||
              (loc
                ? [
                    loc.addressLine1,
                    loc.addressLine2,
                    loc.city,
                    loc.postalCode,
                    loc.country,
                  ]
                    .filter(Boolean)
                    .join(", ")
                : "");
            return address ? `${base} — ${address}` : base;
          }
          return base;
        },
      },
      {
        title: t("sourcingDetail.col.item"),
        key: "item",
        width: 190,
        render: (_, record) => {
          const prLine = record.purchaseRequisitionLineId
            ? prLineById.get(record.purchaseRequisitionLineId)
            : undefined;
          if (prLine?.lineType === "delivery") {
            return <CategoryTag>{t("pr.field.deliveryCharge")}</CategoryTag>;
          }
          const item = prLine?.itemMasterId
            ? itemById[prLine.itemMasterId]
            : undefined;
          return item ? `${item.itemCode} · ${item.name}` : "—";
        },
      },
      {
        title: t("sourcingDetail.col.qty"),
        key: "quantity",
        width: 100,
        align: "right",
        render: (_, record) => {
          const prLine = record.purchaseRequisitionLineId
            ? prLineById.get(record.purchaseRequisitionLineId)
            : undefined;
          return prLine?.quantity ?? "—";
        },
      },
      {
        title: t("sourcingDetail.col.unitPrice"),
        key: "unitPrice",
        width: 140,
        align: "right",
        render: (_, record) => {
          const prLine = record.purchaseRequisitionLineId
            ? prLineById.get(record.purchaseRequisitionLineId)
            : undefined;
          return money(prLine?.unitPrice);
        },
      },
      {
        title: t("sourcingDetail.col.budget"),
        key: "budget",
        width: 200,
        render: (_, record) => {
          const prLine = record.purchaseRequisitionLineId
            ? prLineById.get(record.purchaseRequisitionLineId)
            : undefined;
          const budget = prLine?.budgetAccountId
            ? budgetById[prLine.budgetAccountId]
            : undefined;
          if (budget) return `${budget.code} · ${budget.name}`;
          return prLine?.budgetAccountId
            ? `${prLine.budgetAccountId.slice(0, 8)}…`
            : "—";
        },
      },
      {
        title: t("sourcingDetail.col.neededBy"),
        key: "neededBy",
        width: 130,
        render: (_, record) => {
          const prLine = record.purchaseRequisitionLineId
            ? prLineById.get(record.purchaseRequisitionLineId)
            : undefined;
          return prLine?.neededByDate
            ? formatDate(prLine.neededByDate, locale)
            : "—";
        },
      },
      {
        title: t("infoSurvey.rfq.column"),
        key: "rfqInfoTemplates",
        width: 260,
        render: (_, record) => {
          const reqs = reqByRfqLine[record.id] ?? [];
          if (!reqs.length) return "—";
          return (
            <Space direction="vertical" size={4} style={{ width: "100%" }}>
              {reqs.map((r) => (
                <div key={r.id}>
                  <SemanticTag
                    tone={
                      r.requirementLevel === "required" ? "danger" : "neutral"
                    }
                    variant={
                      r.requirementLevel === "required" ? "soft" : "outline"
                    }
                    size="compact"
                    style={{ cursor: "pointer" }}
                    onClick={() => setPreviewReq(r)}
                  >
                    {reqTemplateNameById[r.templateId] ??
                      r.templateId.slice(0, 8)}
                  </SemanticTag>
                  {r.buyerInstructions ? (
                    <Typography.Text
                      type="secondary"
                      style={{ display: "block", fontSize: 12 }}
                    >
                      {r.buyerInstructions}
                    </Typography.Text>
                  ) : null}
                </div>
              ))}
            </Space>
          );
        },
      },
      {
        title: t("sourcingDetail.col.amount"),
        dataIndex: "amount",
        width: 150,
        align: "right",
        render: (v: string) => (
          <Typography.Text strong>{money(v)}</Typography.Text>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      prDetails,
      prLineById,
      budgetById,
      itemById,
      deliveryLocationById,
      t,
      locale,
      reqByRfqLine,
      reqTemplateNameById,
    ],
  );

  if (loading && event?.id !== id) {
    return (
      <LoadingSkeleton
        variant="detail"
        back={false}
        tabs={7}
        summaryItems={4}
        tableRows={4}
        tableColumns={4}
        sections={1}
      />
    );
  }

  if (!event) {
    return (
      <Result
        status="error"
        title={t("sourcingDetail.loadFailed")}
        subTitle={error ?? "Not found"}
        extra={
          <Link to="/buyer/rfq">
            <Button type="primary">{t("sourcing.backRfq")}</Button>
          </Link>
        }
      />
    );
  }

  const linkedPrColumns: TableColumnsType<{
    id: string;
    detail?: PurchaseRequisitionDetail;
  }> = [
    {
      title: t("sourcingDetail.documentNumber"),
      key: "documentNumber",
      width: 160,
      render: (_, record) =>
        record.detail ? (
          <Link to={`/buyer/purchase-requisitions/${record.detail.id}`}>
            {record.detail.documentNumber}
          </Link>
        ) : (
          <Typography.Text type="secondary">
            {record.id.slice(0, 8)}…
          </Typography.Text>
        ),
    },
    {
      title: t("pr.field.title"),
      key: "title",
      render: (_, record) => record.detail?.title || "—",
    },
    {
      title: t("common.status"),
      key: "status",
      width: 150,
      render: (_, record) =>
        record.detail ? <StatusTag status={record.detail.status} /> : "—",
    },
    {
      title: t("sourcingDetail.col.revision"),
      key: "revision",
      width: 110,
      align: "center",
      render: (_, record) =>
        record.detail ? `v${record.detail.revisionNumber}` : "—",
    },
    {
      title: t("common.total"),
      key: "total",
      width: 170,
      align: "right",
      render: (_, record) =>
        record.detail
          ? money(
              record.detail.lines
                .reduce((sum, l) => sum + Number(l.amount || 0), 0)
                .toFixed(2),
            )
          : "—",
    },
    {
      title: t("common.created"),
      key: "createdAt",
      width: 180,
      render: (_, record) =>
        record.detail?.createdAt
          ? formatDate(record.detail.createdAt, locale, true)
          : "—",
    },
  ];

  const overviewPanel = (
    <Space direction="vertical" size="middle" style={{ width: "100%" }}>
      <Card
        title={t("sourcingDetail.summary")}
        size="small"
        variant="borderless"
      >
        <Descriptions column={{ xs: 1, sm: 2, lg: 3 }} size="small" bordered>
          <Descriptions.Item label={t("sourcingDetail.documentNumber")}>
            {event.documentNumber}
          </Descriptions.Item>
          <Descriptions.Item label={t("sourcingDetail.type")}>
            {event.eventType.toUpperCase()}
          </Descriptions.Item>
          <Descriptions.Item label={t("common.status")}>
            <StatusTag status={event.status} />
          </Descriptions.Item>
          <Descriptions.Item label={t("pr.field.title")}>
            {event.title || "—"}
          </Descriptions.Item>
          {event.responseStartAt ? (
            <Descriptions.Item label={t("rfq.field.responseStart")}>
              {formatDate(event.responseStartAt, locale, true)}
            </Descriptions.Item>
          ) : null}
          <Descriptions.Item label={t("rfq.field.deadline")}>
            {formatDate(event.responseDeadline, locale, true)}
          </Descriptions.Item>
          {event.paymentTermsSnapshot ? (
            <Descriptions.Item label={t("terms.paymentTerm")} span={2}>
              <CollapsibleCell
                summary={paymentOptionsOf(event.paymentTermsSnapshot)
                  .map((o) => o.code)
                  .join(", ")}
              >
                <Space direction="vertical" size={4} style={{ width: "100%" }}>
                  {paymentOptionsOf(event.paymentTermsSnapshot).map((o) => (
                    <div key={o.termId}>
                      <CategoryTag>{o.code}</CategoryTag>
                    </div>
                  ))}
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {t("terms.isRequired")}:{" "}
                    {event.paymentTermsSnapshot.isRequired ? "✓" : "—"}
                    {" · "}
                    {t("terms.isNegotiable")}:{" "}
                    {event.paymentTermsSnapshot.isNegotiable ? "✓" : "—"}
                    {" · "}
                    {t("terms.allowDeviation")}:{" "}
                    {event.paymentTermsSnapshot.allowDeviation ? "✓" : "✗"}
                  </Typography.Text>
                </Space>
              </CollapsibleCell>
            </Descriptions.Item>
          ) : null}
          {event.deliveryTermsSnapshot ? (
            <Descriptions.Item label={t("terms.deliveryTerm")} span={2}>
              <CollapsibleCell
                summary={deliveryOptionsOf(event.deliveryTermsSnapshot)
                  .map((o) => o.code)
                  .join(", ")}
              >
                <Space direction="vertical" size={4} style={{ width: "100%" }}>
                  {deliveryOptionsOf(event.deliveryTermsSnapshot).map((o) => (
                    <div key={o.termId}>
                      <CategoryTag>{o.code}</CategoryTag>
                    </div>
                  ))}
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {t("terms.isRequired")}:{" "}
                    {event.deliveryTermsSnapshot.isRequired ? "✓" : "—"}
                    {" · "}
                    {t("terms.isNegotiable")}:{" "}
                    {event.deliveryTermsSnapshot.isNegotiable ? "✓" : "—"}
                    {" · "}
                    {t("terms.allowDeviation")}:{" "}
                    {event.deliveryTermsSnapshot.allowDeviation ? "✓" : "✗"}
                  </Typography.Text>
                </Space>
              </CollapsibleCell>
            </Descriptions.Item>
          ) : null}
          <Descriptions.Item label={t("sourcingDetail.openedAt")}>
            {event.quotationsOpenedAt
              ? formatDate(event.quotationsOpenedAt, locale, true)
              : "—"}
          </Descriptions.Item>
          <Descriptions.Item label={t("common.total")}>
            <Typography.Text strong>
              {money(
                (Number(event.totalAmount || 0) + extraDeliveryTotal).toFixed(
                  2,
                ),
              )}
            </Typography.Text>
          </Descriptions.Item>
          <Descriptions.Item label={t("common.created")}>
            {formatDate(event.createdAt, locale, true)}
          </Descriptions.Item>
          <Descriptions.Item label={t("common.updated")}>
            {formatDate(event.updatedAt, locale, true)}
          </Descriptions.Item>
          <Descriptions.Item label={t("sourcingDetail.createdBy")} span={3}>
            {event.createdBy ? (
              <Space size="small">
                <Avatar
                  size="small"
                  style={{ background: "var(--color-primary)" }}
                >
                  {(event.createdBy.name ?? event.createdBy.email)
                    .slice(0, 1)
                    .toUpperCase()}
                </Avatar>
                <span>
                  <Typography.Text strong>
                    {event.createdBy.name ?? event.createdBy.email}
                  </Typography.Text>
                  {event.createdBy.name ? (
                    <Typography.Text type="secondary">
                      {" "}
                      · {event.createdBy.email}
                    </Typography.Text>
                  ) : null}
                  {event.createdBy.jobTitle ? (
                    <Typography.Text type="secondary">
                      {" "}
                      · {event.createdBy.jobTitle}
                    </Typography.Text>
                  ) : null}
                </span>
              </Space>
            ) : event.createdByUserId ? (
              <Typography.Text
                copyable={{ text: event.createdByUserId }}
                title={event.createdByUserId}
              >
                {event.createdByUserId.slice(0, 8)}…
              </Typography.Text>
            ) : (
              "—"
            )}
          </Descriptions.Item>
          {event.sourcingCriteria ? (
            <Descriptions.Item
              label={t("sourcingDetail.sourcingCriteria")}
              span={3}
            >
              <Typography.Paragraph
                style={{ marginBottom: 0, whiteSpace: "pre-line" }}
              >
                {event.sourcingCriteria}
              </Typography.Paragraph>
            </Descriptions.Item>
          ) : null}
          {event.evaluationCriteria ? (
            <Descriptions.Item label={t("rfq.field.criteria")} span={3}>
              <Typography.Paragraph
                style={{ marginBottom: 0, whiteSpace: "pre-line" }}
              >
                {event.evaluationCriteria}
              </Typography.Paragraph>
            </Descriptions.Item>
          ) : null}
        </Descriptions>
      </Card>

      {linkedPrs.length > 0 ? (
        <Card title={t("sourcingDetail.linkedPrs")} variant="borderless">
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            columns={linkedPrColumns}
            dataSource={linkedPrs}
            scroll={{ x: "max-content" }}
          />
        </Card>
      ) : null}

      <Card title={t("sourcingDetail.lines")} variant="borderless">
        <Table
          rowKey="id"
          size="middle"
          pagination={false}
          columns={eventLineColumns}
          dataSource={displayEventLines}
          scroll={{ x: "max-content" }}
          summary={() => (
            <Table.Summary.Row>
              <Table.Summary.Cell index={0} colSpan={8} align="right">
                <Typography.Text strong>{t("common.total")}</Typography.Text>
              </Table.Summary.Cell>
              <Table.Summary.Cell index={1} align="right">
                <Typography.Text strong>
                  {money(
                    (
                      Number(event.totalAmount || 0) + extraDeliveryTotal
                    ).toFixed(2),
                  )}
                </Typography.Text>
              </Table.Summary.Cell>
            </Table.Summary.Row>
          )}
        />
      </Card>
      {eventPos.length > 0 ? (
        <Card title={t("sourcingDetail.posFromEvent")} variant="borderless">
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            scroll={{ x: "max-content" }}
            columns={[
              {
                title: t("po.col.number"),
                dataIndex: "documentNumber",
                render: (v: string, po: PurchaseOrderListItem) => (
                  <Link to={`/buyer/purchase-orders/${po.id}`}>{v}</Link>
                ),
              },
              {
                title: t("common.status"),
                dataIndex: "status",
                width: 160,
                render: (v: string) => <StatusTag status={v} />,
              },
              {
                title: t("common.total"),
                dataIndex: "totalAmount",
                width: 180,
                align: "right",
                render: (v: string) => money(v),
              },
              {
                title: t("po.col.ack"),
                dataIndex: "supplierConfirmationStatus",
                width: 180,
                render: (v: string) => <StatusTag status={v} />,
              },
            ]}
            dataSource={eventPos}
          />
        </Card>
      ) : null}
    </Space>
  );

  const trendQty =
    trendData?.quantity != null ? Number(trendData.quantity) : null;
  const selectedTrendItemLabel = (() => {
    const lineId = trendData?.sourcingEventLineId;
    const idx = event.lines.findIndex((l) => l.id === lineId);
    if (idx < 0) return "";
    const desc = event.lines[idx]?.purchaseRequisitionLineId
      ? prLineById.get(event.lines[idx].purchaseRequisitionLineId)?.description
      : undefined;
    return `#${idx + 1} ${desc ?? ""}`;
  })();
  const statusByQuote: Record<string, string> = Object.fromEntries(
    supplierQuotes.map((q) => [
      q.id,
      q.negotiationStatus === "negotiating"
        ? "negotiating"
        : q.negotiationStatus === "negotiated"
          ? "negotiated"
          : q.status,
    ]),
  );
  const trendItemSelect = (
    <Select
      value={trendData?.sourcingEventLineId ?? undefined}
      onChange={(v) => setTrendLineId(v)}
      options={event.lines.map((l, idx) => ({
        value: l.id,
        label: `#${idx + 1} ${
          (l.purchaseRequisitionLineId
            ? prLineById.get(l.purchaseRequisitionLineId)
            : undefined
          )?.description ?? ""
        }`,
      }))}
      style={{ minWidth: 280 }}
    />
  );

  const openSupplierDrawer = (
    quotationId: string,
    focusRound?: number | null,
  ) => {
    setDrawerQuoteId(quotationId);
    setDrawerFocusRound(focusRound ?? null);
  };

  const quotesPanel = (
    <>
      {!comparison?.quotationsOpenedAt ? (
        <Typography.Text type="secondary">
          {t("sourcingDetail.quotesNotOpened")}
        </Typography.Text>
      ) : (
        <Suspense fallback={<TabPanelFallback />}>
          <QuotationComparisonWorkspace
            trend={trendData}
            qty={trendQty}
            itemLabel={selectedTrendItemLabel}
            statusByQuote={statusByQuote}
            getSupplierLabel={getSupplierLabel}
            onOpenSupplier={openSupplierDrawer}
            onContextChange={setAiWsContext}
            itemSelect={trendItemSelect}
          />
        </Suspense>
      )}
      <SupplierNegotiationDrawer
        open={drawerQuoteId != null}
        onClose={() => setDrawerQuoteId(null)}
        quoteDetail={supplierQuotes.find((q) => q.id === drawerQuoteId) ?? null}
        series={trendData?.series.find((s) => s.quotationId === drawerQuoteId)}
        lineId={trendData?.sourcingEventLineId ?? null}
        qty={trendQty}
        itemLabel={selectedTrendItemLabel}
        focusRound={drawerFocusRound}
      />
    </>
  );

  const evaluationPanel = (
    <Suspense fallback={<TabPanelFallback />}>
      <SourcingEvaluationPanel
        event={event}
        comparison={comparison}
        results={results}
        getSupplierLabel={getSupplierLabel}
        onChanged={() => void load()}
        onError={setError}
        onGoAward={() => setSearchParams({ tab: SourcingEventTab.Award })}
        lineLabels={rfqLineLabels}
      />
    </Suspense>
  );

  const negotiationHistoryPanel = (
    <NegotiationHistoryPanel
      eventId={event.id}
      quotationsOpenedAt={supplierQuotesOpenedAt}
      quotations={supplierQuotes}
      getSupplierLabel={getSupplierLabel}
      onReload={() => void load()}
    />
  );
  const tabItems: TabsProps["items"] = [
    {
      key: SourcingEventTab.Overview,
      label: t("dash.tab.overview"),
      children: overviewPanel,
    },
    {
      key: SourcingEventTab.Suppliers,
      label: t("sourcingDetail.tab.suppliers"),
      children:
        session?.token != null ? (
          <Suspense fallback={<TabPanelFallback />}>
            <SourcingSuppliersPanel
              token={session.token}
              eventId={event.id}
              onError={setError}

              onViewQuotation={() =>
                setSearchParams({ tab: SourcingEventTab.SupplierQuotes })
              }
            />
          </Suspense>
        ) : null,
    },
    {
      key: SourcingEventTab.SupplierQuotes,
      label: t("sourcingDetail.tab.supplierQuotes"),
      children: (
        <Suspense fallback={<TabPanelFallback />}>
          <SourcingSupplierQuotesPanel
            eventId={event.id}
            eventDocumentNumber={event.documentNumber}
            quotationsOpenedAt={event.quotationsOpenedAt}
            onError={setError}
            onChanged={() => void load()}
          />
        </Suspense>
      ),
    },
    {
      key: SourcingEventTab.BuyerRequirements,
      label: t("infoSurvey.rfq.buyerTab"),
      children: (
        <Suspense fallback={<TabPanelFallback />}>
          <RfqBuyerRequirementsPanel
            eventId={event.id}
            lineLabels={rfqLineLabels}
          />
        </Suspense>
      ),
    },
    {
      key: SourcingEventTab.NegotiationHistory,
      label: t("sourcingDetail.tab.negotiationHistory"),
      children: negotiationHistoryPanel,
    },
    {
      key: SourcingEventTab.Quotes,
      label: t("sourcingDetail.tab.quotes"),
      children: quotesPanel,
    },
    {
      key: SourcingEventTab.Evaluation,
      label: t("sourcingDetail.tab.evaluation"),
      children: evaluationPanel,
    },
    {
      key: SourcingEventTab.Award,
      label: t("sourcingDetail.tab.award"),
      children:
        session?.token != null ? (
          <Suspense fallback={<TabPanelFallback />}>
            <SourcingAwardPanel
              token={session.token}
              event={event}
              comparison={comparison}
              award={award}
              onUpdated={setAward}
              onError={setError}
              onPurchaseOrdersCreated={() => void load()}
              getSupplierLabel={getSupplierLabel}
              onClosed={() => void load()}
              eventPos={
                ordersQuery.isError ? undefined : ordersQuery.currentData
              }
              lineLabels={rfqLineLabels}
            />
          </Suspense>
        ) : null,
    },
  ];

  return (
    <div className="ws-list rfq-detail-workspace" ref={pageRootRef}>
      <PageHeader
        kicker={event.eventType === "rfp" ? t("kicker.rfp") : t("kicker.rfq")}
        title={event.documentNumber}
        description={event.title}
        meta={
          <Space wrap size="middle">
            <span>
              {t("sourcingDetail.createdBy")}:{" "}
              {event.createdBy?.name ?? event.createdBy?.email ?? "—"}
            </span>
            <span>
              {t("negHistory.createdAt")}: {formatDate(event.createdAt, locale)}
            </span>
            {event.closedAt && (
              <span>
                {t("sourcingDetail.step.closed")}:{" "}
                {formatDate(event.closedAt, locale, true)}
              </span>
            )}
            {award?.status && <StatusTag status={award.status} />}
          </Space>
        }
        status={
          <Space>
            <StatusTag status={event.status} />
            {event.cancellationApprovalStatus === "pending" ? (
              <SemanticTag tone="warning" size="compact">
                {t("cancel.pendingTag")}
              </SemanticTag>
            ) : null}
          </Space>
        }
        actions={
          <Space wrap>
            {event.status !== "cancelled" &&
            event.status !== "closed" &&
            event.cancellationApprovalStatus !== "pending" ? (
              <DevQuotationDumpButton
                eventId={event.id}
                quotationsOpened={Boolean(event.quotationsOpenedAt)}
                onDone={() => void load()}
              />
            ) : null}
            <Button icon={<RobotOutlined />} onClick={() => setAiOpen(true)}>
              {t("ai.open")}
            </Button>
            <Button
              onClick={() =>
                downloadTextFile(
                  `${event.documentNumber}.csv`,
                  rowsToCsv(
                    ["RFQ", t("awardWs.lineItem"), t("awardWs.estimated")],
                    event.lines.map((line) =>
                      [
                        event.documentNumber,
                        rfqLineLabels[line.id] ?? line.description ?? "",
                        line.amount,
                      ].map((value) =>
                        /^[=+\-@\t\r]/.test(value) ? `'${value}` : value,
                      ),
                    ),
                  ),
                )
              }
            >
              {t("common.export")}
            </Button>
            <Button
              onClick={() => setSearchParams({ tab: SourcingEventTab.Award })}
            >
              {t("awardWs.docFlow")}
            </Button>
            {event.status === "draft" ? (
              <Button
                icon={<SendOutlined />}
                loading={sendBusy}
                disabled={sendBusy}
                onClick={() => void sendToSuppliers()}
              >
                {t("sourcingDetail.sendToSuppliers")}
              </Button>
            ) : null}
            {!event.quotationsOpenedAt &&
            event.status !== "cancelled" &&
            event.status !== "closed" &&
            event.cancellationApprovalStatus !== "pending" ? (
              <Button
                type="primary"
                icon={<UnlockOutlined />}
                loading={openBusy}
                onClick={() => void openQuotations()}
              >
                {t("sourcingDetail.openQuotations")}
              </Button>
            ) : null}
            {event.status !== "cancelled" &&
            event.status !== "closed" &&
            event.cancellationApprovalStatus !== "pending" ? (
              <Button
                danger
                icon={<StopOutlined aria-hidden="true" />}
                onClick={() => setCancelOpen(true)}
              >
                {t("sourcingDetail.cancelRfq")}
              </Button>
            ) : null}
            <Link to={`/buyer/${event.eventType}`}>
              <Button icon={<UnorderedListOutlined />}>
                {event.eventType === "rfp"
                  ? t("sourcing.backRfp")
                  : t("sourcing.backRfq")}
              </Button>
            </Link>
          </Space>
        }
      />

      {error ? (
        <Alert
          type="error"
          message={error}
          showIcon
          style={{ marginBottom: 16 }}
        />
      ) : null}

      {event.cancellationApprovalStatus === "pending" ? (
        <Alert
          type="warning"
          showIcon
          message={t("cancel.pendingTag")}
          description={t("cancel.pendingBody")}
          style={{ marginBottom: 16 }}
        />
      ) : null}

      {event.status === "cancelled" ? (
        <Alert
          type="info"
          showIcon
          message={t("cancel.cancelledInfoTitle")}
          style={{ marginBottom: 16 }}
          description={
            <Space direction="vertical" size={2}>
              <span>
                <strong>{t("cancel.cancelledReason")}:</strong>{" "}
                {cancelReasonLabel(event.cancellationReasonCode, t)}
              </span>
              <span>
                <strong>{t("cancel.cancelledAt")}:</strong>{" "}
                {event.cancelledAt
                  ? formatDate(event.cancelledAt, locale, true)
                  : "—"}
              </span>
              <span>
                <strong>{t("cancel.cancelledBy")}:</strong>{" "}
                {event.cancelledBy?.name ?? event.cancelledBy?.email ?? "—"}
              </span>
              {event.cancellationInternalRemark ? (
                <span>
                  <strong>{t("cancel.internalRemark")}:</strong>{" "}
                  {event.cancellationInternalRemark}
                </span>
              ) : null}
            </Space>
          }
        />
      ) : null}

      {event.status === "closed" ? (
        <Alert
          type="success"
          showIcon
          message={t("sourcingDetail.closedInfoTitle")}
          style={{
            marginBottom: 16,
            background: "var(--ant-color-success-bg)",
            border: "1px solid var(--ant-color-success-border)",
          }}
        />
      ) : null}

      <CancelSourcingEventDialog
        open={cancelOpen}
        event={event}
        onClose={() => setCancelOpen(false)}
        onSuccess={(result) => {
          setCancelOpen(false);
          message.success(
            result.cancellationStatus === "pending_approval"
              ? t("cancel.successPending")
              : t("cancel.successCancelled"),
          );
          void load();
        }}
      />

      <AiAssistantDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        context={{
          rfqId: event.id,
          rfqLabel: event.documentNumber,
          itemLineId: trendData?.sourcingEventLineId ?? undefined,
          itemLabel: selectedTrendItemLabel,
          selectedQuotationIds: aiWsContext?.selectedQuotationIds,
          metric: aiWsContext?.metric,
          view: aiWsContext?.view,
        }}
      />

      <Drawer
        title={
          previewReq
            ? `${reqTemplateNameById[previewReq.templateId] ?? previewReq.templateId.slice(0, 8)}`
            : ""
        }
        open={previewReq != null}
        onClose={() => setPreviewReq(null)}
        width={880}
        destroyOnHidden
      >
        {previewReq ? (
          <Space direction="vertical" size="middle" style={{ width: "100%" }}>
            <Space wrap>
              <SemanticTag
                tone={
                  previewReq.requirementLevel === "required"
                    ? "danger"
                    : "neutral"
                }
                variant={
                  previewReq.requirementLevel === "required"
                    ? "soft"
                    : "outline"
                }
                size="compact"
              >
                {previewReq.requirementLevel === "required"
                  ? t("infoSurvey.rfq.requiredLevel")
                  : t("infoSurvey.rfq.optionalLevel")}
              </SemanticTag>
              {previewReq.conflict ? (
                <SemanticTag tone="warning" size="compact">
                  {t("infoSurvey.rfq.conflict")}
                </SemanticTag>
              ) : null}
            </Space>
            {previewReq.buyerInstructions ? (
              <Alert
                type="info"
                showIcon
                message={previewReq.buyerInstructions}
              />
            ) : null}
            <DynamicFormRenderer
              schema={(() => {
                const schema = structuredClone(previewReq.schemaSnapshot);
                for (const { field } of flattenFields(schema)) {
                  const override = previewReq.fieldOverrides?.[field.key];
                  if (override && typeof override.required === "boolean") {
                    field.required = override.required;
                  }
                }
                return schema;
              })()}
              answers={{}}
              mode="readonly"
            />
          </Space>
        ) : null}
      </Drawer>

      <Suspense fallback={null}>
        <SourcingProgressStepper
          event={event}
          awardStatus={award?.status ?? null}
          resultsCount={results.length}
          submittedCount={
            supplierQuotes.filter((q) => q.status === "submitted").length
          }
          eventPosCount={eventPos.length}
          openBusy={openBusy}
          closeBusy={closeBusy}
          onOpenQuotations={() => void openQuotations()}
          onCloseRfq={() => void closeRfq()}
          onGoTab={(tabKey) => setSearchParams({ tab: tabKey })}
        />
      </Suspense>

      <Tabs
        className="rfq-detail-tabs"
        activeKey={tab}
        onChange={(next) => {
          markInteractionStart("rfq-tab-switch");
          startTransition(() => setSearchParams({ tab: next }));
        }}
        items={tabItems}
      />
    </div>
  );
}
