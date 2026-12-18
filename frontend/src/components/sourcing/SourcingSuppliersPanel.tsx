import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  App as AntApp,
  Button,
  Card,
  DatePicker,
  Descriptions,
  Dropdown,
  Flex,
  Input,
  InputNumber,
  Modal,
  Progress,
  Select,
  Space,
  Table,
  Steps,
  Tag,
  Typography,
} from "antd";
import type { MenuProps, TableColumnsType } from "antd";
import {
  CheckOutlined,
  DollarOutlined,
  LockOutlined,
  EllipsisOutlined,
  EyeOutlined,
  FileTextOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  SendOutlined,
  StopOutlined,
} from "@ant-design/icons";
import {
  useBuyerSuppliersApi,
  type BuyerSupplierLink,
} from "../../api/buyer-suppliers";
import { useBuyerSupplierDirectoryApi } from "../../api/buyer-supplier-directory";
import { useItemCategoriesApi } from "../../api/item-categories";
import { useSourcingInvitationsApi } from "../../api/sourcing-invitations";
import { useSupplierQuotationsApi } from "../../api/supplier-quotations";
import { useInformationSurveyApi } from "../../api/information-survey";
import { QuotationRfqRequirementsDrawer } from "../information-survey/QuotationRfqRequirementsDrawer";
import {
  CompletionTag,
  completionProgressColor,
} from "../information-survey/rfq-requirement-shared";
import { useI18n } from "../../i18n/LocaleProvider";
import dayjs from "dayjs";
import type { MessageKey } from "../../i18n/messages";
import type {
  QuoteFormContext,
  SupplierManagement,
  SupplierManagementRow,
  SupplierResponseStatus,
} from "../../types/sourcing";
import {
  deliveryOptionsOf,
  paymentOptionsOf,
} from "../../types/procurement-terms";
import {
  formatDate,
  formatMoney,
  formatSupplierName,
} from "../../utils/format";
import { formatQtyDisplay } from "../ui/DeliveryPointsDropdown";
import { EnterpriseTable } from "../ui/EnterpriseTable";
import { LoadingSkeleton } from "../ui/LoadingSkeleton";
import { QuotationEntryWorkspace } from "../quotation-entry/QuotationEntryWorkspace";
import { summarizeQuotation } from "../quotation-entry/calculations";
import { PortalRole } from "../../types/enums";
import { confirmDialog } from "../ui/ConfirmDialog";

type Props = {
  token: string;
  eventId: string;
  onError: (message: string) => void;
  onViewQuotation?: () => void;
};

type Candidate = {
  key: string;
  linkId?: string;
  profileId?: string;
  name: string;
  taxId?: string;
  contactName?: string;
  categories: string[];
};

const STATUS_META: Record<
  SupplierResponseStatus,
  { color: string; labelKey: MessageKey }
> = {
  pending_response: {
    color: "gold",
    labelKey: "sourcing.suppliers.status.pending_response",
  },
  accepted: { color: "blue", labelKey: "sourcing.suppliers.status.accepted" },
  quotation_submitted: {
    color: "green",
    labelKey: "sourcing.suppliers.status.quotation_submitted",
  },
  declined: { color: "error", labelKey: "sourcing.suppliers.status.declined" },
  expired: { color: "default", labelKey: "sourcing.suppliers.status.expired" },
  revoked: { color: "default", labelKey: "sourcing.suppliers.status.revoked" },
};

function StatusTag({ status }: { status: SupplierResponseStatus }) {
  const { t } = useI18n();
  const meta = STATUS_META[status];
  return <Tag color={meta.color}>{t(meta.labelKey)}</Tag>;
}

export function SourcingSuppliersPanel({
  token,
  eventId,
  onError,
  onViewQuotation,
}: Props) {
  const {
    getSupplierManagement,
    getInvitationQuoteForm,
    listSourcingEventInvitations,
    inviteSuppliersToSourcingEvent,
    resendSourcingInvitation,
    revokeSourcingInvitation,
  } = useSourcingInvitationsApi();
  const {
    getSupplierQuotation,
    createQuotationOnBehalf,
    updateQuotationOnBehalf,
  } = useSupplierQuotationsApi();
  const { listBuyerSuppliers } = useBuyerSuppliersApi();
  const { listBuyerSupplierDirectory } = useBuyerSupplierDirectoryApi();
  const { listItemCategories } = useItemCategoriesApi();
  const { message, modal } = AntApp.useApp();
  const infoApi = useInformationSurveyApi();
  const { t, locale } = useI18n();

  const [mgmt, setMgmt] = useState<SupplierManagement | null>(null);
  const [loading, setLoading] = useState(true);
  const [keywordDraft, setKeywordDraft] = useState("");
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [categoryById, setCategoryById] = useState<
    Map<string, { code: string; name: string }>
  >(new Map());
  const [candidatesLoaded, setCandidatesLoaded] = useState(false);
  const [candidatesLoading, setCandidatesLoading] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [drawerKeywordDraft, setDrawerKeywordDraft] = useState("");
  const [drawerKeyword, setDrawerKeyword] = useState("");
  const [drawerCategories, setDrawerCategories] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [detailRow, setDetailRow] = useState<SupplierManagementRow | null>(
    null,
  );
  const [priceRow, setPriceRow] = useState<SupplierManagementRow | null>(null);
  const [priceCtx, setPriceCtx] = useState<QuoteFormContext | null>(null);
  const [priceLoading, setPriceLoading] = useState(false);
  const [priceSaving, setPriceSaving] = useState(false);
  const [priceCurrency, setPriceCurrency] = useState("VND");
  const [priceValidity, setPriceValidity] = useState("");
  const [priceLead, setPriceLead] = useState<number | undefined>(14);
  const [payChoiceId, setPayChoiceId] = useState<string | undefined>(undefined);
  const [delChoiceId, setDelChoiceId] = useState<string | undefined>(undefined);
  const [priceLocations, setPriceLocations] = useState<
    Array<{ id: string; code: string | null; name: string | null }>
  >([]);
  const [priceStep, setPriceStep] = useState<
    "requirements" | "commercial" | "review"
  >("commercial");
  const [reqDrawerEditable, setReqDrawerEditable] = useState(true);
  const [priceQuotationId, setPriceQuotationId] = useState<string | null>(null);
  const [reqCtxState, setReqCtxState] = useState<
    import("../../types/information-survey").QuotationRequirementsContext | null
  >(null);
  const [reqDrawerReqId, setReqDrawerReqId] = useState<string | null>(null);
  const [priceLines, setPriceLines] = useState<
    Array<{
      eventLineId: string;
      description: string;
      quantity?: string | null;
      unitPrice: string;
      neededByDate: string;
      neededByLocked: boolean;
      expectedDeliveryDate: string;
      fees: Array<{
        deliveryLocationId: string;
        code: string | null;
        name: string | null;
        label: string;
        address: string;
        quantity?: string | null;
        feeAmount: string;
      }>;
      amount?: string;
      requirements?: Array<{
        rfqLineRequirementId: string;
        templateName: string | null;
        requirementLevel: string;
        buyerInstructions: string | null;
      }>;
    }>
  >([]);
  const initialSnapshotRef = useRef<string | null>(null);

  // Debounce main-table search input (~300ms).
  useEffect(() => {
    const timer = setTimeout(
      () => setKeyword(keywordDraft.trim().toLowerCase()),
      300,
    );
    return () => clearTimeout(timer);
  }, [keywordDraft]);

  // Debounce drawer search input (~300ms).
  useEffect(() => {
    const timer = setTimeout(
      () => setDrawerKeyword(drawerKeywordDraft.trim().toLowerCase()),
      300,
    );
    return () => clearTimeout(timer);
  }, [drawerKeywordDraft]);

  const loadMgmt = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getSupplierManagement(eventId);
      setMgmt(data);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to load suppliers");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, eventId, onError]);

  useEffect(() => {
    void loadMgmt();
  }, [loadMgmt]);

  // Category labels load independently of the candidate list so the
  // group filter/table always resolve code — name.
  useEffect(() => {
    if (!token) return;
    void listItemCategories()
      .then((cats) =>
        setCategoryById(
          new Map(cats.map((c) => [c.id, { code: c.code, name: c.name }])),
        ),
      )
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const loadCandidates = useCallback(async () => {
    setCandidatesLoading(true);
    try {
      const [supplierLinks, eventInvites, directory] = await Promise.all([
        listBuyerSuppliers(),
        listSourcingEventInvitations(eventId),
        listBuyerSupplierDirectory().catch(() => []),
      ]);
      const activeLinks = supplierLinks.filter((l) => l.status === "active");
      const linkedProfileIds = new Set(
        activeLinks.map((l) => l.supplierProfileId).filter(Boolean),
      );
      const all: Candidate[] = [
        ...activeLinks.map((link: BuyerSupplierLink) => ({
          key: `link:${link.id}`,
          linkId: link.id,
          profileId: link.supplierProfileId,
          name: formatSupplierName(link, link.supplierTenantId),
          taxId: link.taxId,
          categories: link.categories ?? [],
        })),
        ...directory
          .filter(
            (entry) =>
              entry.status === "approved" && !linkedProfileIds.has(entry.id),
          )
          .map((entry) => ({
            key: `profile:${entry.id}`,
            profileId: entry.id,
            name: entry.legalName,
            taxId: entry.taxId,
            contactName: entry.contactName,
            categories: entry.categories ?? [],
          })),
      ];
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
      setCandidates(
        all.filter(
          (c) =>
            !(c.linkId && invitedLinkIds.has(c.linkId)) &&
            !(c.profileId && invitedProfileIds.has(c.profileId)),
        ),
      );
      setCandidatesLoaded(true);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to load suppliers");
    } finally {
      setCandidatesLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, eventId, onError]);

  useEffect(() => {
    if (drawerOpen && !candidatesLoaded && !candidatesLoading) {
      void loadCandidates();
    }
  }, [drawerOpen, candidatesLoaded, candidatesLoading, loadCandidates]);

  const summary = useMemo(() => {
    const rows = mgmt?.invitations ?? [];
    if (mgmt) return mgmt.summary;
    const count = (st: SupplierResponseStatus) =>
      rows.filter((r) => r.responseStatus === st).length;
    return {
      totalInvited: rows.length,
      pendingResponse: count("pending_response"),
      quotationSubmitted: count("quotation_submitted"),
      declined: count("declined"),
      accepted: count("accepted"),
      expired: count("expired"),
      revoked: count("revoked"),
    };
  }, [mgmt]);

  const filteredRows = useMemo(() => {
    const rows = mgmt?.invitations ?? [];
    return rows.filter((r) => {
      if (statusFilter && r.responseStatus !== statusFilter) return false;
      if (!keyword) return true;
      return (
        r.supplierName.toLowerCase().includes(keyword) ||
        r.supplierCode.toLowerCase().includes(keyword) ||
        (r.taxCode ?? "").toLowerCase().includes(keyword) ||
        (r.contactPerson ?? "").toLowerCase().includes(keyword)
      );
    });
  }, [mgmt, keyword, statusFilter]);

  const categoryLabel = (id: string): string => {
    const c = categoryById.get(id);
    return c ? `${c.code} — ${c.name}` : id;
  };

  const allCategories = useMemo(() => {
    const set = new Set<string>();
    for (const c of candidates) for (const cat of c.categories) set.add(cat);
    return [...set].sort();
  }, [candidates]);

  const filteredCandidates = useMemo(() => {
    return candidates.filter((c) => {
      if (
        drawerCategories.length &&
        !drawerCategories.some((cat) => c.categories.includes(cat))
      ) {
        return false;
      }
      if (!drawerKeyword) return true;
      return (
        c.name.toLowerCase().includes(drawerKeyword) ||
        (c.taxId ?? "").toLowerCase().includes(drawerKeyword) ||
        (c.contactName ?? "").toLowerCase().includes(drawerKeyword)
      );
    });
  }, [candidates, drawerKeyword, drawerCategories]);

  async function confirmSend() {
    const linkIds = [...selectedKeys]
      .filter((k) => k.startsWith("link:"))
      .map((k) => k.slice(5));
    const profileIds = [...selectedKeys]
      .filter((k) => k.startsWith("profile:"))
      .map((k) => k.slice(8));
    if (!linkIds.length && !profileIds.length) return;
    setSending(true);
    try {
      const created = await inviteSuppliersToSourcingEvent(
        eventId,
        linkIds,
        profileIds,
      );
      const sentCount = Array.isArray(created)
        ? created.length
        : selectedKeys.size;
      message.success(
        sentCount < selectedKeys.size
          ? `${t("sourcing.suppliers.send")}: ${sentCount}/${selectedKeys.size}`
          : t("common.saved"),
      );
      setConfirmOpen(false);
      setDrawerOpen(false);
      setSelectedKeys(new Set());
      setCandidatesLoaded(false);
      await loadMgmt();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Invite failed");
    } finally {
      setSending(false);
    }
  }

  async function openPriceEntry(row: SupplierManagementRow) {
    setPriceStep("commercial");
    setPriceQuotationId(row.draftQuotationId ?? null);
    setReqCtxState(null);
    setPriceRow(row);
    setPriceCtx(null);
    setPriceLines([]);
    setPriceLoading(true);
    try {
      const ctx = await getInvitationQuoteForm(row.id);
      setPriceCtx(ctx);
      const detail = row.draftQuotationId
        ? await getSupplierQuotation(row.draftQuotationId).catch(() => null)
        : null;
      setPriceCurrency(detail?.currency ?? ctx.currency ?? "VND");
      setPriceValidity(
        detail?.validityDate?.slice(0, 10) ??
          ctx.responseDeadline?.slice(0, 10) ??
          "",
      );
      setPriceLead(detail?.leadTimeDays ?? 14);
      {
        const seen = new Map<
          string,
          { id: string; code: string | null; name: string | null }
        >();
        for (const cl of ctx.lines) {
          for (const loc of cl.deliveryLocations ?? []) {
            if (!seen.has(loc.id)) {
              seen.set(loc.id, { id: loc.id, code: loc.code, name: loc.name });
            }
          }
        }
        setPriceLocations([...seen.values()]);
      }
      setPayChoiceId(paymentOptionsOf(ctx.paymentTerms)[0]?.termId);
      setDelChoiceId(deliveryOptionsOf(ctx.deliveryTerms)[0]?.termId);
      const mappedLines = ctx.lines.map((cl) => {
        const dl = detail?.lines?.find((l) => l.sourcingEventLineId === cl.id);
        const feeByLoc = new Map(
          (dl?.deliveryFees ?? []).map((f) => [
            f.deliveryLocationId,
            f.feeAmount,
          ]),
        );
        return {
          eventLineId: cl.id,
          description: cl.description ?? `#${cl.lineNumber}`,
          quantity: dl?.quantity ?? cl.quantity ?? null,
          amount: cl.amount,
          unitPrice: dl?.unitPrice ?? "",
          neededByDate: dl?.neededByDate ?? cl.neededByDate ?? "",
          neededByLocked: Boolean(dl?.neededByDate ?? cl.neededByDate),
          expectedDeliveryDate: dl?.expectedDeliveryDate ?? "",
          requirements: cl.requirements ?? [],
          fees: (cl.deliveryLocations ?? []).map((loc) => ({
            deliveryLocationId: loc.id,
            code: loc.code ?? null,
            name: loc.name ?? null,
            label: [loc.code, loc.name].filter(Boolean).join(" \u00b7 "),
            address: loc.address ?? "",
            quantity: loc.quantity ?? null,
            feeAmount: feeByLoc.get(loc.id) ?? "",
          })),
        };
      });
      setPriceLines(mappedLines);
      initialSnapshotRef.current = JSON.stringify({
        lines: mappedLines,
        currency: detail?.currency ?? ctx.currency ?? "VND",
        validity:
          detail?.validityDate?.slice(0, 10) ??
          ctx.responseDeadline?.slice(0, 10) ??
          "",
        lead: detail?.leadTimeDays ?? 14,
        pay: paymentOptionsOf(ctx.paymentTerms)[0]?.termId,
        del: deliveryOptionsOf(ctx.deliveryTerms)[0]?.termId,
      });
      // Resume at the furthest valid stage based on actual saved data.
      const reqCtx0 = detail
        ? await infoApi.getQuotationRequirements(detail.id).catch(() => null)
        : null;
      setReqCtxState(reqCtx0);
      const requiredIncomplete0 = reqCtx0
        ? reqCtx0.lines
            .flatMap((l) => l.requirements)
            .some(
              (r) =>
                r.requirementLevel === "required" &&
                r.completionStatus !== "completed",
            )
        : mappedLines.some((l) =>
            l.requirements?.some((r) => r.requirementLevel === "required"),
          );
      const allPriced =
        mappedLines.length > 0 &&
        mappedLines.every(
          (l) =>
            l.unitPrice !== "" && Number(l.unitPrice) > 0 && !!l.neededByDate,
        );
      setPriceStep(
        requiredIncomplete0
          ? "requirements"
          : allPriced
            ? "review"
            : "commercial",
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : "Load failed");
      setPriceRow(null);
    } finally {
      setPriceLoading(false);
    }
  }

  async function ensureDraftForRequirements(): Promise<string | null> {
    if (priceQuotationId) return priceQuotationId;
    if (!priceRow || !priceCtx) return null;
    try {
      const created = await createQuotationOnBehalf({
        sourcingEventSupplierInvitationId: priceRow.id,
        currency: priceCurrency,
        validityDate:
          priceValidity ||
          priceCtx.responseDeadline?.slice(0, 10) ||
          "2099-12-31",
        leadTimeDays: priceLead,
        lines: priceLines.map((l) => ({
          sourcingEventLineId: l.eventLineId,
          quantity: l.quantity ?? undefined,
          unitPrice: l.unitPrice || l.amount || "0",
          neededByDate: l.neededByDate || undefined,
          expectedDeliveryDate: l.expectedDeliveryDate || undefined,
          deliveryFees: l.fees
            .filter((f) => f.feeAmount !== "")
            .map((f) => ({
              deliveryLocationId: f.deliveryLocationId,
              feeAmount: f.feeAmount,
            })),
        })),
        paymentTermsResponse: priceCtx.paymentTerms
          ? { status: "accepted" as const, proposedTermId: payChoiceId }
          : undefined,
        deliveryTermsResponse: priceCtx.deliveryTerms
          ? { status: "accepted" as const, proposedTermId: delChoiceId }
          : undefined,
      });
      setPriceQuotationId(created.id);
      setPriceRow((prev) =>
        prev ? { ...prev, draftQuotationId: created.id } : prev,
      );
      try {
        setReqCtxState(await infoApi.getQuotationRequirements(created.id));
      } catch {
        setReqCtxState(null);
      }
      return created.id;
    } catch (err) {
      onError(err instanceof Error ? err.message : "Save failed");
      return null;
    }
  }

  async function declareRequirement(reqId: string, completed: boolean) {
    setReqDrawerEditable(!completed);
    if (completed) {
      setReqDrawerReqId(reqId);
      return;
    }
    const qid = await ensureDraftForRequirements();
    if (qid) setReqDrawerReqId(reqId);
  }

  async function savePrice(goNext = false) {
    if (!priceRow || !priceCtx) return;
    setPriceSaving(true);
    try {
      const body = {
        currency: priceCurrency,
        validityDate: priceValidity,
        leadTimeDays: priceLead,
        lines: priceLines.map((l) => ({
          sourcingEventLineId: l.eventLineId,
          quantity: l.quantity ?? undefined,
          // Draft saves may leave prices blank; send 0 instead of '' so
          // the backend money parser accepts incomplete lines.
          unitPrice: l.unitPrice || "0",
          neededByDate: l.neededByDate || undefined,
          expectedDeliveryDate: l.expectedDeliveryDate || undefined,
          deliveryFees: l.fees
            .filter((f) => f.feeAmount !== "")
            .map((f) => ({
              deliveryLocationId: f.deliveryLocationId,
              feeAmount: f.feeAmount,
            })),
        })),
        paymentTermsResponse: priceCtx.paymentTerms
          ? { status: "accepted" as const, proposedTermId: payChoiceId }
          : undefined,
        deliveryTermsResponse: priceCtx.deliveryTerms
          ? { status: "accepted" as const, proposedTermId: delChoiceId }
          : undefined,
      };
      let savedQuotationId = priceRow.draftQuotationId;
      if (priceRow.draftQuotationId) {
        const upd = await updateQuotationOnBehalf(
          priceRow.draftQuotationId,
          body,
        );
        savedQuotationId = upd.id;
      } else {
        const created = await createQuotationOnBehalf({
          sourcingEventSupplierInvitationId: priceRow.id,
          ...body,
        });
        savedQuotationId = created.id;
        setPriceRow((prev) =>
          prev ? { ...prev, draftQuotationId: created.id } : prev,
        );
      }
      initialSnapshotRef.current = priceSnapshot();
      const hasRequiredReqs = priceLines.some((l) =>
        l.requirements?.some((r) => r.requirementLevel === "required"),
      );
      if (!hasRequiredReqs || !savedQuotationId) {
        message.success(t("common.saved"));
        if (goNext) {
          setPriceStep("review");
        } else {
          setPriceRow(null);
          setPriceStep("commercial");
          await loadMgmt();
        }
        return;
      }
      // Prices are saved; required information templates must be
      // completed in this same flow before finishing.
      setPriceQuotationId(savedQuotationId);
      let freshCtx:
        | import("../../types/information-survey").QuotationRequirementsContext
        | null = null;
      try {
        freshCtx = await infoApi.getQuotationRequirements(savedQuotationId);
        setReqCtxState(freshCtx);
      } catch {
        setReqCtxState(null);
      }
      const stillIncomplete = freshCtx
        ? freshCtx.lines
            .flatMap((l) => l.requirements)
            .some(
              (r) =>
                r.requirementLevel === "required" &&
                r.completionStatus !== "completed",
            )
        : true;
      if (stillIncomplete) {
        setPriceStep("requirements");
        message.warning(t("sourcing.suppliers.priceReqWarning"));
      } else if (goNext) {
        message.success(t("common.saved"));
        setPriceStep("review");
      } else {
        message.success(t("common.saved"));
        setPriceRow(null);
        setPriceStep("commercial");
        await loadMgmt();
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setPriceSaving(false);
    }
  }

  function rowMenuItems(row: SupplierManagementRow): MenuProps["items"] {
    const items: NonNullable<MenuProps["items"]> = [
      {
        key: "view",
        icon: <EyeOutlined />,
        label: t("sourcing.suppliers.actionView"),
        onClick: () => setDetailRow(row),
      },
    ];
    if (row.hasQuotation) {
      items.push({
        key: "quotation",
        icon: <FileTextOutlined />,
        label: t("sourcing.suppliers.actionQuotation"),
        onClick: () => onViewQuotation?.(),
      });
    }
    if (
      row.responseStatus === "pending_response" ||
      row.responseStatus === "accepted" ||
      row.responseStatus === "expired"
    ) {
      items.push({
        key: "price",
        icon: <DollarOutlined />,
        label: t("sourcing.suppliers.actionPrice"),
        onClick: () => void openPriceEntry(row),
      });
    }
    if (
      row.responseStatus === "pending_response" ||
      row.responseStatus === "expired"
    ) {
      items.push({
        key: "resend",
        icon: <SendOutlined />,
        label: t("sourcing.suppliers.actionResend"),
        onClick: () => {
          modal.confirm({
            title: t("sourcing.suppliers.actionResend"),
            content: row.supplierName,
            onOk: async () => {
              await resendSourcingInvitation(row.id);
              message.success(t("common.updatedSuccess"));
              await loadMgmt();
            },
          });
        },
      });
      items.push({
        key: "revoke",
        icon: <StopOutlined />,
        label: t("sourcing.suppliers.actionRevoke"),
        danger: true,
        onClick: () => {
          modal.confirm({
            title: t("sourcing.suppliers.actionRevoke"),
            content: row.supplierName,
            okButtonProps: { danger: true },
            onOk: async () => {
              await revokeSourcingInvitation(row.id);
              message.success(t("common.updatedSuccess"));
              await loadMgmt();
            },
          });
        },
      });
    }
    return items;
  }

  const columns: TableColumnsType<SupplierManagementRow> = useMemo(
    () => [
      {
        title: t("sourcing.suppliers.colCode"),
        dataIndex: "supplierCode",
        key: "supplierCode",
        width: 130,
        ellipsis: true,
      },
      {
        title: t("po.col.supplier"),
        dataIndex: "supplierName",
        key: "supplierName",
        width: 260,
        ellipsis: true,
        render: (v: string) => <strong>{v}</strong>,
      },
      {
        title: "Tax code",
        dataIndex: "taxCode",
        key: "taxCode",
        width: 140,
        render: (v: string | null) => v ?? "—",
      },
      {
        title: t("sourcing.suppliers.colContact"),
        dataIndex: "contactPerson",
        key: "contactPerson",
        width: 170,
        ellipsis: true,
        render: (v: string | null) => v ?? "—",
      },
      {
        title: t("sourcing.suppliers.colInvitedAt"),
        dataIndex: "invitedAt",
        key: "invitedAt",
        width: 150,
        render: (v: string) => formatDate(v, locale, true),
      },
      {
        title: t("sourcing.suppliers.colRespondedAt"),
        dataIndex: "respondedAt",
        key: "respondedAt",
        width: 150,
        render: (v: string | null) => formatDate(v, locale, true),
      },
      {
        title: t("common.status"),
        key: "responseStatus",
        width: 170,
        render: (_, row) => <StatusTag status={row.responseStatus} />,
      },
      {
        title: "",
        key: "actions",
        width: 56,
        fixed: "right",
        render: (_, row) => (
          <Dropdown menu={{ items: rowMenuItems(row) }} trigger={["click"]}>
            <Button
              type="text"
              size="small"
              icon={<EllipsisOutlined />}
              aria-label={row.supplierName}
            />
          </Dropdown>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, locale, mgmt],
  );

  const candidateColumns: TableColumnsType<Candidate> = useMemo(
    () => [
      {
        title: t("po.col.supplier"),
        dataIndex: "name",
        key: "name",
        ellipsis: true,
        render: (v: string) => <strong>{v}</strong>,
      },
      {
        title: "Tax code",
        dataIndex: "taxId",
        key: "taxId",
        width: 140,
        render: (v: string | undefined) => v ?? "—",
      },
      {
        title: t("sourcing.suppliers.colContact"),
        dataIndex: "contactName",
        key: "contactName",
        width: 160,
        ellipsis: true,
        render: (v: string | undefined) => v ?? "—",
      },
      {
        title: t("sourcing.suppliers.categoryPh"),
        key: "categories",
        width: 200,
        render: (_, row) =>
          row.categories.length ? (
            <Space size={4} wrap>
              {row.categories.slice(0, 2).map((c) => (
                <Tag key={c}>{categoryLabel(c)}</Tag>
              ))}
              {row.categories.length > 2 ? (
                <Tag>+{row.categories.length - 2}</Tag>
              ) : null}
            </Space>
          ) : (
            "—"
          ),
      },
    ],
    [t],
  );

  const incompleteRequiredReqs = useMemo(() => {
    if (!reqCtxState) return [];
    return reqCtxState.lines
      .flatMap((l) => l.requirements)
      .filter(
        (r) =>
          r.requirementLevel === "required" &&
          r.completionStatus !== "completed",
      );
  }, [reqCtxState]);

  const refreshReqCtx = useCallback(async () => {
    if (!priceQuotationId) return;
    try {
      setReqCtxState(await infoApi.getQuotationRequirements(priceQuotationId));
    } catch {
      // keep last known state
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priceQuotationId]);

  const priceSummary = useMemo(
    () => summarizeQuotation(priceLines),
    [priceLines],
  );

  const hasReqs =
    priceLines.some((l) => l.requirements?.length) ||
    (priceCtx?.lines.some((l) => l.requirements?.length) ?? false);
  const stageKeys: Array<"requirements" | "commercial" | "review"> = hasReqs
    ? ["requirements", "commercial", "review"]
    : ["commercial", "review"];
  const requiredIncompleteCount = priceQuotationId
    ? incompleteRequiredReqs.length
    : priceLines.some((l) =>
          l.requirements?.some((r) => r.requirementLevel === "required"),
        )
      ? 1
      : 0;
  const commercialComplete =
    priceLines.length > 0 &&
    priceLines.every(
      (l) => l.unitPrice !== "" && Number(l.unitPrice) > 0 && !!l.neededByDate,
    );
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
  const currentStageIdx = Math.max(0, stageKeys.indexOf(priceStep));
  const commercialMissing =
    !priceValidity ||
    priceLead == null ||
    priceLines.some(
      (l) => !l.unitPrice || Number(l.unitPrice) <= 0 || !l.neededByDate,
    );
  const reviewGrandTotal =
    priceLines.reduce(
      (acc, l) => acc + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0),
      0,
    ) +
    priceSummary.shippingCents / 100;
  const priceSnapshot = () =>
    JSON.stringify({
      lines: priceLines,
      currency: priceCurrency,
      validity: priceValidity,
      lead: priceLead,
      pay: payChoiceId,
      del: delChoiceId,
    });

  const closePrice = () => {
    const actuallyClose = () => {
      setPriceRow(null);
      setPriceStep("commercial");
    };
    if (
      priceRow &&
      initialSnapshotRef.current &&
      priceSnapshot() !== initialSnapshotRef.current
    ) {
      confirmDialog({
        title: t("sourcing.suppliers.dirtyTitle"),
        content: t("sourcing.suppliers.dirtyContent"),
        okText: t("sourcing.suppliers.dirtyOk"),
        cancelText: t("common.cancel"),
        danger: true,
        onOk: async () => {
          actuallyClose();
        },
      });
      return;
    }
    actuallyClose();
  };

  const ctxReqOf = (reqId: string) =>
    reqCtxState?.lines
      .flatMap((l) => l.requirements)
      .find((x) => x.rfqLineRequirementId === reqId);

  const itemReqStatus = (line: (typeof priceLines)[number]) => {
    const reqs = (line.requirements ?? []).filter(
      (r) => r.requirementLevel === "required",
    );
    if (
      reqs.length &&
      reqs.every(
        (r) =>
          ctxReqOf(r.rfqLineRequirementId)?.completionStatus === "completed",
      )
    ) {
      return "completed";
    }
    const anyStarted = (line.requirements ?? []).some((r) => {
      const st = ctxReqOf(r.rfqLineRequirementId)?.completionStatus;
      return st && st !== "not_started";
    });
    return anyStarted ? "in_progress" : "not_started";
  };

  const itemReqProgress = (line: (typeof priceLines)[number]) => {
    const reqs = (line.requirements ?? []).filter(
      (r) => r.requirementLevel === "required",
    );
    if (!reqs.length) return 100;
    const sum = reqs.reduce(
      (acc, r) => acc + (ctxReqOf(r.rfqLineRequirementId)?.progress ?? 0),
      0,
    );
    return Math.round(sum / reqs.length);
  };

  const reqStageColumns: TableColumnsType<(typeof priceLines)[number]> = [
    {
      title: "#",
      key: "index",
      width: 48,
      align: "center",
      render: (_: unknown, __: (typeof priceLines)[number], index: number) =>
        index + 1,
    },
    {
      title: t("rfq.col.item"),
      key: "item",
      width: 300,
      render: (_: unknown, row: (typeof priceLines)[number]) => (
        <strong>{row.description}</strong>
      ),
    },
    {
      title: t("sourcing.suppliers.colReqTemplates"),
      key: "templates",
      width: 220,
      render: (_: unknown, row: (typeof priceLines)[number]) =>
        row.requirements?.length ? (
          <Space size={4} wrap>
            {row.requirements.map((r) => (
              <Tag key={r.rfqLineRequirementId}>
                {r.templateName ?? r.rfqLineRequirementId.slice(0, 8)}
              </Tag>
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
      render: (_: unknown, row: (typeof priceLines)[number]) => {
        const reqd = (row.requirements ?? []).filter(
          (r) => r.requirementLevel === "required",
        );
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
      render: (_: unknown, row: (typeof priceLines)[number]) => {
        const opt = (row.requirements ?? []).filter(
          (r) => r.requirementLevel !== "required",
        );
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
      width: 160,
      render: (_: unknown, row: (typeof priceLines)[number]) => {
        const percent = itemReqProgress(row);
        return (
          <Progress
            percent={percent}
            size="small"
            strokeColor={completionProgressColor(itemReqStatus(row), percent)}
          />
        );
      },
    },
    {
      title: t("common.status"),
      key: "status",
      width: 150,
      render: (_: unknown, row: (typeof priceLines)[number]) => (
        <CompletionTag status={itemReqStatus(row) as never} />
      ),
    },
    {
      title: "",
      key: "action",
      width: 150,
      render: (_: unknown, row: (typeof priceLines)[number]) => {
        const target =
          (row.requirements ?? []).find(
            (r) =>
              r.requirementLevel === "required" &&
              ctxReqOf(r.rfqLineRequirementId)?.completionStatus !==
                "completed",
          ) ?? row.requirements?.[0];
        if (!target) return "—";
        const completed =
          ctxReqOf(target.rfqLineRequirementId)?.completionStatus ===
          "completed";
        return (
          <Button
            size="small"
            onClick={() =>
              void declareRequirement(target.rfqLineRequirementId, completed)
            }
          >
            {completed
              ? t("infoSurvey.rfq.viewRequirements")
              : t("infoSurvey.rfq.openRequirement")}
          </Button>
        );
      },
    },
  ];

  if (loading && !mgmt) {
    return (
      <LoadingSkeleton
        variant="panel"
        tableRows={5}
        tableColumns={4}
        size="small"
      />
    );
  }

  const summaryItems = [
    {
      label: t("sourcing.suppliers.summaryTotal"),
      value: summary.totalInvited,
      color: "#1677ff",
    },
    {
      label: t("sourcing.suppliers.summaryPending"),
      value: summary.pendingResponse,
      color: "#d48806",
    },
    {
      label: t("sourcing.suppliers.summarySubmitted"),
      value: summary.quotationSubmitted,
      color: "#389e0d",
    },
    {
      label: t("sourcing.suppliers.summaryDeclined"),
      value: summary.declined,
      color: "#cf1322",
    },
  ];

  return (
    <Card variant="borderless">
      <div
        style={{
          border: "1px solid #f0f0f0",
          borderRadius: 8,
          background: "#fafafa",
          padding: "10px 16px",
          marginBottom: 12,
        }}
      >
        <Flex wrap gap={28}>
          {summaryItems.map((item) => (
            <span
              key={item.label}
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: item.color,
                  display: "inline-block",
                }}
              />
              <Typography.Text type="secondary">{item.label}</Typography.Text>
              <Typography.Text strong>{item.value}</Typography.Text>
            </span>
          ))}
        </Flex>
      </div>

      <Flex
        justify="space-between"
        align="center"
        wrap
        gap="small"
        style={{ marginBottom: 10 }}
      >
        <Space wrap>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder={t("sourcing.suppliers.searchPh")}
            value={keywordDraft}
            onChange={(e) => setKeywordDraft(e.target.value)}
            style={{ width: 300, height: 32 }}
          />
          <Select
            allowClear
            placeholder={t("common.status")}
            value={statusFilter || undefined}
            onChange={(v) => setStatusFilter(v ?? "")}
            style={{ width: 200 }}
            options={Object.entries(STATUS_META).map(([value, meta]) => ({
              value,
              label: t(meta.labelKey),
            }))}
          />
          <Button
            type="text"
            onClick={() => {
              setKeywordDraft("");
              setKeyword("");
              setStatusFilter("");
            }}
          >
            {t("sourcing.suppliers.resetFilter")}
          </Button>
        </Space>
        <Space>
          <Button
            icon={<ReloadOutlined />}
            loading={loading}
            onClick={() => void loadMgmt()}
            aria-label={t("common.refresh")}
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setDrawerOpen(true)}
          >
            {t("sourcing.suppliers.inviteTitle")}
          </Button>
        </Space>
      </Flex>

      <EnterpriseTable<SupplierManagementRow>
        tableId="rfq-supplier-management"
        columns={columns}
        dataSource={filteredRows}
        rowKey="id"
        loading={loading}
        size="small"
        emptyText={t("sourcing.suppliers.noInvitations")}
        pagination={{ pageSize: 20, showSizeChanger: true, size: "small" }}
        scroll={{ x: "max-content" }}
      />

      <Modal
        title={t("sourcing.suppliers.inviteTitle")}
        open={drawerOpen}
        onCancel={() => setDrawerOpen(false)}
        width="90vw"
        style={{ top: "5vh" }}
        styles={{
          content: { height: "90vh", display: "flex", flexDirection: "column" },
          body: { flex: 1, minHeight: 0, overflowY: "auto" },
        }}
        destroyOnHidden
        footer={
          <Flex justify="space-between" align="center">
            <Typography.Text type="secondary">
              {selectedKeys.size} {t("common.selected")}
            </Typography.Text>
            <Space>
              <Button onClick={() => setDrawerOpen(false)}>
                {t("common.cancel")}
              </Button>
              <Button
                type="primary"
                disabled={selectedKeys.size === 0}
                onClick={() => setConfirmOpen(true)}
              >
                {t("sourcing.suppliers.send")}
                {selectedKeys.size ? ` (${selectedKeys.size})` : ""}
              </Button>
            </Space>
          </Flex>
        }
      >
        <Flex gap="small" align="center" wrap style={{ marginBottom: 10 }}>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder={t("sourcing.suppliers.searchPh")}
            value={drawerKeywordDraft}
            onChange={(e) => setDrawerKeywordDraft(e.target.value)}
            style={{ width: 300, height: 32 }}
          />
          <Select
            mode="multiple"
            allowClear
            popupMatchSelectWidth={false}
            dropdownStyle={{ width: "min(90vw, 720px)" }}
            placeholder={t("sourcing.suppliers.categoryPh")}
            value={drawerCategories}
            onChange={setDrawerCategories}
            options={allCategories.map((c) => ({
              value: c,
              label: categoryLabel(c),
            }))}
            style={{ minWidth: 220 }}
          />
          <Typography.Text type="secondary">
            {selectedKeys.size}/{candidates.length} {t("common.selected")}
          </Typography.Text>
        </Flex>

        {candidatesLoading ? (
          <LoadingSkeleton
            variant="panel"
            tableRows={6}
            tableColumns={4}
            size="small"
          />
        ) : candidates.length === 0 ? (
          <Typography.Text type="secondary">
            {t("sourcing.suppliers.allInvited")}
          </Typography.Text>
        ) : (
          <EnterpriseTable<Candidate>
            tableId="rfq-supplier-invite-candidates"
            columns={candidateColumns}
            dataSource={filteredCandidates}
            rowKey="key"
            size="small"
            emptyText={t("sourcing.suppliers.noMatch")}
            pagination={{ pageSize: 20, showSizeChanger: true, size: "small" }}
            scroll={{ x: "max-content" }}
            rowSelection={{
              selectedRowKeys: [...selectedKeys],
              preserveSelectedRowKeys: true,
              onChange: (keys) => setSelectedKeys(new Set(keys.map(String))),
            }}
          />
        )}
      </Modal>

      <Modal
        title={t("sourcing.suppliers.confirmSendTitle")}
        open={confirmOpen}
        onOk={() => void confirmSend()}
        onCancel={() => setConfirmOpen(false)}
        confirmLoading={sending}
        okText={t("sourcing.suppliers.send")}
        cancelText={t("common.cancel")}
        destroyOnHidden
      >
        <Typography.Text>
          {t("sourcing.suppliers.confirmSendBody").replace(
            "{n}",
            String(selectedKeys.size),
          )}
        </Typography.Text>
      </Modal>

      <Modal
        title={
          priceRow ? (
            <div>
              <div>
                {t("sourcing.suppliers.priceTitle")} — {priceRow.supplierName}
              </div>
              <Space size={6} align="center" style={{ marginTop: 2 }}>
                <Typography.Text
                  type="secondary"
                  style={{ fontSize: 12, fontWeight: 400 }}
                >
                  {priceRow.supplierCode}
                </Typography.Text>
                <StatusTag status={priceRow.responseStatus} />
                {priceRow.draftQuotationId ? (
                  <Tag color="blue">{t("sourcing.suppliers.draftTag")}</Tag>
                ) : null}
              </Space>
            </div>
          ) : (
            t("sourcing.suppliers.priceTitle")
          )
        }
        open={priceRow != null}
        onCancel={() => closePrice()}
        width="90vw"
        style={{ top: "5vh" }}
        styles={{
          content: { height: "90vh", display: "flex", flexDirection: "column" },
          body: {
            flex: 1,
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
            overflowY: "auto",
          },
        }}
        destroyOnHidden
        footer={
          priceStep === "requirements" ? (
            <Flex justify="space-between" align="center">
              <Typography.Text type="secondary">
                {requiredIncompleteCount}{" "}
                {t("infoSurvey.rfq.requiredFieldsLeft")}
              </Typography.Text>
              <Space>
                <Button onClick={closePrice}>{t("common.cancel")}</Button>
                <Button
                  type="primary"
                  disabled={requiredIncompleteCount > 0}
                  onClick={() => setPriceStep("commercial")}
                >
                  {t("sourcing.suppliers.nextStage")}
                </Button>
              </Space>
            </Flex>
          ) : priceStep === "review" ? (
            <Flex justify="space-between" align="center">
              <Button onClick={() => setPriceStep("commercial")}>
                {t("sourcing.suppliers.prevStage")}
              </Button>
              <Space>
                <Button onClick={closePrice}>{t("common.cancel")}</Button>
                <Button
                  type="primary"
                  disabled={requiredIncompleteCount > 0}
                  onClick={async () => {
                    closePrice();
                    await loadMgmt();
                  }}
                >
                  {t("sourcing.suppliers.priceComplete")}
                </Button>
              </Space>
            </Flex>
          ) : (
            <Flex justify="space-between" align="center" wrap gap={12}>
              <Flex align="center" gap={12} wrap>
                {hasReqs ? (
                  <Button onClick={() => setPriceStep("requirements")}>
                    {t("sourcing.suppliers.prevStage")}
                  </Button>
                ) : null}
                <Progress
                  percent={
                    priceLines.length
                      ? Math.round(
                          (priceSummary.completedItems / priceLines.length) *
                            100,
                        )
                      : 0
                  }
                  size="small"
                  showInfo={false}
                  style={{ width: 160 }}
                />
                <Typography.Text type="secondary">
                  {priceSummary.completedItems}/{priceLines.length}{" "}
                  {t("sourcing.suppliers.summaryCompleted")}
                </Typography.Text>
                <Typography.Text>
                  {t("sourcing.suppliers.reviewGrandTotal")}:{" "}
                  <strong>
                    {formatMoney(
                      (priceSummary.totalCents / 100).toFixed(2),
                      priceCurrency,
                      locale,
                    )}
                  </strong>
                </Typography.Text>
              </Flex>
              <Space>
                <Button onClick={closePrice} disabled={priceSaving}>
                  {t("common.cancel")}
                </Button>
                <Button
                  disabled={priceSaving || priceLoading}
                  loading={priceSaving}
                  onClick={() => void savePrice(false)}
                >
                  {t("infoSurvey.builder.saveDraft")}
                </Button>
                <Button
                  type="primary"
                  loading={priceSaving}
                  disabled={priceSaving || priceLoading || commercialMissing}
                  onClick={() => void savePrice(true)}
                >
                  {t("sourcing.suppliers.nextStage")}
                </Button>
              </Space>
            </Flex>
          )
        }
      >
        {!priceLoading && priceCtx ? (
          <div
            style={{
              position: "sticky",
              top: 0,
              zIndex: 3,
              background: "#fff",
              paddingBottom: 8,
              marginBottom: 8,
            }}
          >
            <Steps size="small" current={currentStageIdx} items={stepItems} />
          </div>
        ) : null}
        {priceLoading ? (
          <Typography.Text type="secondary">
            {t("common.loading")}…
          </Typography.Text>
        ) : priceStep === "requirements" ? (
          <Space direction="vertical" size="middle" style={{ width: "100%" }}>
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
              rowKey="eventLineId"
              dataSource={priceLines.filter((l) => l.requirements?.length)}
              columns={reqStageColumns}
              scroll={{ x: "max-content" }}
            />
          </Space>
        ) : priceStep === "review" ? (
          <Space direction="vertical" size="middle" style={{ width: "100%" }}>
            <Descriptions
              column={2}
              bordered
              size="small"
              title={t("sourcing.suppliers.reviewTitle")}
            >
              <Descriptions.Item label={t("po.col.supplier")} span={2}>
                {priceRow?.supplierName}
              </Descriptions.Item>
              <Descriptions.Item label={t("terms.paymentTerm")} span={2}>
                {paymentOptionsOf(priceCtx?.paymentTerms)
                  .map((o) => o.code)
                  .join(", ") || "—"}
              </Descriptions.Item>
              <Descriptions.Item label={t("terms.deliveryTerm")} span={2}>
                {deliveryOptionsOf(priceCtx?.deliveryTerms)
                  .map((o) => o.code)
                  .join(", ") || "—"}
              </Descriptions.Item>
              <Descriptions.Item label={t("rfq.field.deadline")} span={2}>
                {priceCtx?.responseDeadline
                  ? formatDate(priceCtx.responseDeadline, locale, true)
                  : "—"}
              </Descriptions.Item>
            </Descriptions>
            <Table
              size="small"
              pagination={false}
              rowKey="eventLineId"
              dataSource={priceLines}
              scroll={{ x: "max-content" }}
              columns={[
                {
                  title: t("rfq.col.item"),
                  key: "item",
                  render: (_: unknown, row: (typeof priceLines)[number]) => (
                    <strong>{row.description}</strong>
                  ),
                },
                {
                  title: t("rfq.col.qty"),
                  key: "quantity",
                  width: 100,
                  align: "right",
                  render: (_: unknown, row: (typeof priceLines)[number]) =>
                    formatQtyDisplay(row.quantity),
                },
                {
                  title: t("sourcingDetail.col.unitPrice"),
                  key: "unitPrice",
                  width: 150,
                  align: "right",
                  render: (_: unknown, row: (typeof priceLines)[number]) =>
                    row.unitPrice
                      ? formatMoney(row.unitPrice, priceCurrency, locale)
                      : "—",
                },
                {
                  title: t("rfq.col.lineAmount"),
                  key: "lineTotal",
                  width: 170,
                  align: "right",
                  render: (_: unknown, row: (typeof priceLines)[number]) =>
                    formatMoney(
                      (
                        (Number(row.quantity) || 0) *
                        (Number(row.unitPrice) || 0)
                      ).toFixed(2),
                      priceCurrency,
                      locale,
                    ),
                },
                {
                  title: t("sourcingDetail.col.neededBy"),
                  key: "neededByDate",
                  width: 150,
                  render: (_: unknown, row: (typeof priceLines)[number]) =>
                    row.neededByDate
                      ? formatDate(row.neededByDate, locale)
                      : "—",
                },
                {
                  title: t("sourcing.expectedDeliveryDate"),
                  key: "expectedDeliveryDate",
                  width: 170,
                  render: (_: unknown, row: (typeof priceLines)[number]) =>
                    row.expectedDeliveryDate
                      ? formatDate(row.expectedDeliveryDate, locale)
                      : "—",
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
                <strong>{priceLines.length}</strong>
              </span>
              <span>
                {t("sourcing.suppliers.priceLocations")}:{" "}
                <strong>{priceLocations.length}</strong>
              </span>
              {priceLocations.map((loc) => (
                <span key={loc.id}>
                  {loc.code ?? loc.name ?? loc.id.slice(0, 8)}:{" "}
                  <strong>
                    {formatMoney(
                      ((priceSummary.byLoc.get(loc.id) ?? 0) / 100).toFixed(2),
                      priceCurrency,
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
                    priceCurrency,
                    locale,
                  )}
                </strong>
              </span>
            </Flex>
          </Space>
        ) : (
          <Space
            direction="vertical"
            size="middle"
            style={{ width: "100%", flex: 1, minHeight: 0 }}
          >
            <section
              className="price-info-section"
              aria-label={t("sourcing.suppliers.infoTitle")}
            >
              <Typography.Title level={5} style={{ margin: 0 }}>
                {t("sourcing.suppliers.infoTitle")}
              </Typography.Title>
              <div className="price-info-grid">
                <div className="price-info-field">
                  <Typography.Text type="secondary">
                    {t("sourcing.suppliers.priceCurrency")}
                  </Typography.Text>
                  <Input
                    value={priceCurrency}
                    onChange={(e) =>
                      setPriceCurrency(e.target.value.toUpperCase())
                    }
                    style={{ width: "100%" }}
                    maxLength={3}
                  />
                </div>
                <div className="price-info-field">
                  <Typography.Text type="secondary">
                    {t("supplier.quote.validityDate")}
                  </Typography.Text>
                  <DatePicker
                    format="YYYY-MM-DD"
                    style={{ width: "100%" }}
                    status={!priceValidity ? "warning" : undefined}
                    value={priceValidity ? dayjs(priceValidity) : null}
                    onChange={(d) =>
                      setPriceValidity(d?.format("YYYY-MM-DD") ?? "")
                    }
                  />
                </div>
                <div className="price-info-field">
                  <Typography.Text type="secondary">
                    {t("terms.field.leadTime")}
                  </Typography.Text>
                  <InputNumber
                    min={0}
                    addonAfter={t("sourcing.suppliers.leadDaysUnit")}
                    status={priceLead == null ? "warning" : undefined}
                    value={priceLead}
                    onChange={(v) => setPriceLead(v ?? undefined)}
                    style={{ width: "100%" }}
                  />
                </div>
                {paymentOptionsOf(priceCtx?.paymentTerms).length > 1 ? (
                  <div className="price-info-field">
                    <Typography.Text type="secondary">
                      {t("terms.paymentTerm")}
                    </Typography.Text>
                    <Select
                      showSearch
                      optionFilterProp="label"
                      style={{ width: "100%" }}
                      value={payChoiceId}
                      onChange={setPayChoiceId}
                      options={paymentOptionsOf(priceCtx?.paymentTerms).map(
                        (o) => ({
                          value: o.termId,
                          label: `${o.code} — ${o.name}`,
                        }),
                      )}
                    />
                  </div>
                ) : null}
                {deliveryOptionsOf(priceCtx?.deliveryTerms).length > 1 ? (
                  <div className="price-info-field">
                    <Typography.Text type="secondary">
                      {t("terms.deliveryTerm")}
                    </Typography.Text>
                    <Select
                      showSearch
                      optionFilterProp="label"
                      style={{ width: "100%" }}
                      value={delChoiceId}
                      onChange={setDelChoiceId}
                      options={deliveryOptionsOf(priceCtx?.deliveryTerms).map(
                        (o) => ({
                          value: o.termId,
                          label: `${o.code} — ${o.name}`,
                        }),
                      )}
                    />
                  </div>
                ) : null}
              </div>
            </section>

            <QuotationEntryWorkspace
              portal={PortalRole.Buyer}
              lines={priceLines}
              onLinesChange={(updater) =>
                setPriceLines((prev) => updater(prev) as typeof prev)
              }
              currency={priceCurrency}
              disabled={priceSaving || priceLoading}
              isRequiredDateLocked={(line) =>
                Boolean((line as (typeof priceLines)[number]).neededByLocked)
              }
              renderItemExtra={(line) =>
                (line as (typeof priceLines)[number]).requirements?.map((r) => (
                  <div key={r.rfqLineRequirementId} style={{ marginTop: 4 }}>
                    <Tag
                      color={
                        r.requirementLevel === "required" ? "error" : "blue"
                      }
                    >
                      {r.templateName ?? r.rfqLineRequirementId.slice(0, 8)}
                    </Tag>
                    {r.buyerInstructions ? (
                      <Typography.Text
                        type="secondary"
                        style={{ display: "block", fontSize: 12 }}
                      >
                        {r.buyerInstructions}
                      </Typography.Text>
                    ) : null}
                  </div>
                ))
              }
            />
          </Space>
        )}
      </Modal>

      <QuotationRfqRequirementsDrawer
        open={reqDrawerReqId != null}
        onClose={() => setReqDrawerReqId(null)}
        quotationId={priceQuotationId}
        mode="supplier"
        editable={reqDrawerEditable}
        initialRequirementId={reqDrawerReqId}
        lineLabels={Object.fromEntries(
          priceLines.map((l) => [l.eventLineId, l.description]),
        )}
        onChanged={() => void refreshReqCtx()}
      />

      <Modal
        title={t("sourcing.suppliers.detailTitle")}
        open={detailRow != null}
        onCancel={() => setDetailRow(null)}
        footer={
          <Space>
            <Button onClick={() => setDetailRow(null)}>
              {t("common.cancel")}
            </Button>
            {detailRow?.hasQuotation ? (
              <Button
                type="primary"
                onClick={() => {
                  setDetailRow(null);
                  onViewQuotation?.();
                }}
              >
                {t("sourcing.suppliers.actionQuotation")}
              </Button>
            ) : null}
          </Space>
        }
        destroyOnHidden
      >
        {detailRow ? (
          <Descriptions column={1} size="small" bordered>
            <Descriptions.Item label={t("sourcing.suppliers.colCode")}>
              {detailRow.supplierCode}
            </Descriptions.Item>
            <Descriptions.Item label={t("po.col.supplier")}>
              {detailRow.supplierName}
            </Descriptions.Item>
            <Descriptions.Item label="Tax code">
              {detailRow.taxCode ?? "—"}
            </Descriptions.Item>
            <Descriptions.Item label={t("sourcing.suppliers.colContact")}>
              {detailRow.contactPerson ?? "—"}
              {detailRow.contactEmail ? ` · ${detailRow.contactEmail}` : ""}
              {detailRow.contactPhone ? ` · ${detailRow.contactPhone}` : ""}
            </Descriptions.Item>
            <Descriptions.Item label={t("common.status")}>
              <StatusTag status={detailRow.responseStatus} />
            </Descriptions.Item>
            <Descriptions.Item label={t("sourcing.suppliers.colInvitedAt")}>
              {formatDate(detailRow.invitedAt, locale, true)}
            </Descriptions.Item>
            <Descriptions.Item label={t("sourcing.suppliers.colRespondedAt")}>
              {formatDate(detailRow.respondedAt, locale, true)}
            </Descriptions.Item>
          </Descriptions>
        ) : null}
      </Modal>
    </Card>
  );
}
