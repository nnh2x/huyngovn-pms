import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Descriptions,
  Drawer,
  Input,
  InputNumber,
  Modal,
  Segmented,
  Select,
  Space,
  Typography,
  message,
} from "antd";
import type { TableColumnsType } from "antd";
import dayjs from "dayjs";
import { usePurchaseRequisitionsApi } from "../../api/purchase-requisitions";
import { useBuyerSuppliersApi } from "../../api/buyer-suppliers";
import { usePurchaseOrdersApi } from "../../api/purchase-orders";
import { useSourcingEventsApi } from "../../api/sourcing-events";
import {
  useDeliveryLocationsApi,
  type DeliveryLocationListItem,
} from "../../api/delivery-locations";
import { useOrganizationApi } from "../../api/organization";
import {
  useBudgetAccountsApi,
  type BudgetAccount,
} from "../../api/budget-accounts";
import { useCostCentersApi, type CostCenter } from "../../api/cost-centers";
import { PageHeader } from "../../components/ui/PageHeader";
import { useSupplierLookup } from "../../hooks/useSupplierLookup";
import { useI18n } from "../../i18n/LocaleProvider";
import { EnterpriseTable } from "../../components/ui/EnterpriseTable";
import type {
  PurchaseRequisitionListItem,
  PurchaseRequisitionWorkspace,
  PrWorkspaceLine,
} from "../../types/purchase-requisition";
import type { SourcingEventListItem } from "../../types/sourcing";
import type { PurchaseOrderGenerationPreview } from "../../api/sourcing-events";

type DraftLine = {
  line: PrWorkspaceLine;
  quantity: number;
  unitPrice: number;
  taxAmount: number;
  shippingAmount: number;
};
type AwardRow =
  PurchaseOrderGenerationPreview["groups"][number]["lines"][number] & {
    supplierId: string;
    currencyCode: string;
  };

export function BuyerCreatePurchaseOrderFromPrPage() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const { getSupplierLabel } = useSupplierLookup();
  const { listPurchaseRequisitions, getPrWorkspace } =
    usePurchaseRequisitionsApi();
  const { listBuyerSuppliers } = useBuyerSuppliersApi();
  const { listActiveDeliveryLocations } = useDeliveryLocationsApi();
  const { listOrgUnits } = useOrganizationApi();
  const { listBudgetAccounts } = useBudgetAccountsApi();
  const { listCostCenters } = useCostCentersApi();
  const { createPurchaseOrderFromPr } = usePurchaseOrdersApi();
  const {
    listSourcingEvents,
    getPurchaseOrderGenerationPreview,
    createPurchaseOrdersFromAward,
  } = useSourcingEventsApi();
  const [sourceType, setSourceType] = useState<"pr" | "rfq">();
  const [poDate, setPoDate] = useState(dayjs());
  const [poType, setPoType] = useState<string>();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sourceSearch, setSourceSearch] = useState("");
  const [sourcePage, setSourcePage] = useState(1);
  const [sourceTotal, setSourceTotal] = useState(0);
  const [prs, setPrs] = useState<PurchaseRequisitionListItem[]>([]);
  const [rfqs, setRfqs] = useState<SourcingEventListItem[]>([]);
  const [suppliers, setSuppliers] = useState<
    Awaited<ReturnType<typeof listBuyerSuppliers>>
  >([]);
  const [deliveryLocations, setDeliveryLocations] = useState<
    DeliveryLocationListItem[]
  >([]);
  const [orgUnits, setOrgUnits] = useState<
    { id: string; code: string; name: string }[]
  >([]);
  const [budgetAccounts, setBudgetAccounts] = useState<BudgetAccount[]>([]);
  const [costCenters, setCostCenters] = useState<CostCenter[]>([]);
  const [prId, setPrId] = useState<string>();
  const [rfqId, setRfqId] = useState<string>();
  const [preview, setPreview] = useState<PurchaseOrderGenerationPreview>();
  const [paymentTerms, setPaymentTerms] = useState("");
  const [deliveryLocationId, setDeliveryLocationId] = useState<string>();
  const [rfqResult, setRfqResult] =
    useState<{ id: string; documentNumber: string; totalAmount: string }[]>();
  const [workspace, setWorkspace] = useState<PurchaseRequisitionWorkspace>();
  const [supplierId, setSupplierId] = useState<string>();
  const [selected, setSelected] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<Record<string, DraftLine>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [created, setCreated] =
    useState<
      {
        id: string;
        documentNumber: string;
        totalAmount: string;
        lines: { id: string }[];
      }[]
    >();
  const idempotency = useRef<{ fingerprint: string; key: string } | null>(null);

  useEffect(() => {
    if (sourceType === "pr") {
      void listBuyerSuppliers()
        .then((rows) =>
          setSuppliers(rows.filter((row) => row.status === "active")),
        )
        .catch(() => message.error(t("po.prLoadFailed")));
    }
  }, [sourceType, listBuyerSuppliers, t]);

  async function loadSources(page = 1, search = "") {
    if (!sourceType) return;
    setLoading(true);
    try {
      if (sourceType === "pr") {
        const result = await listPurchaseRequisitions({
          page,
          limit: 20,
          status: "approved",
          q: search || undefined,
        });
        setPrs(result.data);
        setSourceTotal(result.meta.total);
      } else {
        const result = await listSourcingEvents({
          page,
          limit: 20,
          eventType: "rfq",
          search: search || undefined,
        });
        setRfqs(result.data.filter((row) => row.status !== "cancelled"));
        setSourceTotal(result.meta.total);
      }
      setSourcePage(page);
      setSourceSearch(search);
    } catch {
      message.error(
        t(sourceType === "pr" ? "po.prLoadFailed" : "po.rfqLoadFailed"),
      );
    } finally {
      setLoading(false);
    }
  }

  async function selectPr(id?: string) {
    setPrId(id);
    setWorkspace(undefined);
    setSelected([]);
    setDrafts({});
    if (!id) return;
    setLoading(true);
    try {
      const detail = await getPrWorkspace(id);
      setWorkspace(detail);
      setDrawerOpen(false);
      setPoType(detail.requisitionType);
      setDeliveryLocationId(detail.deliveryLocationId ?? undefined);
      const lookups = await Promise.all([
        listOrgUnits({ limit: 200 }),
        detail.fiscalPeriod?.id
          ? listBudgetAccounts(detail.fiscalPeriod.id)
          : Promise.resolve([]),
        listCostCenters(),
      ]);
      setOrgUnits(
        lookups[0].data.map(({ id: unitId, code, name }) => ({
          id: unitId,
          code,
          name,
        })),
      );
      setBudgetAccounts(lookups[1]);
      setCostCenters(lookups[2]);
      if (detail.lines.some((line) => line.deliveryAllocations?.length)) {
        setDeliveryLocations([]);
      } else {
        setDeliveryLocations(await listActiveDeliveryLocations());
      }
      if (detail.status !== "approved")
        throw new Error(t("po.prNoLongerEligible"));
      const rows = detail.lines.filter(
        (line) =>
          line.lineType !== "delivery" &&
          line.quantity != null &&
          Number(line.availableQuantity ?? 0) > 0,
      );
      setDrafts(
        Object.fromEntries(
          rows.map((line) => [
            line.id,
            {
              line,
              quantity: Number(line.availableQuantity ?? 0),
              unitPrice: Number(
                line.unitPrice ??
                  Number(line.amount) / Math.max(Number(line.quantity), 1),
              ),
              taxAmount: 0,
              shippingAmount:
                ((line.deliveryAllocations ?? []).reduce(
                  (sum, allocation) =>
                    sum + Number(allocation.deliveryFeeAmount ?? 0),
                  0,
                ) *
                  Number(line.availableQuantity ?? 0)) /
                Math.max(Number(line.quantity ?? 0), 1),
            },
          ]),
        ),
      );
    } catch (error) {
      setWorkspace(undefined);
      message.error(
        error instanceof Error ? error.message : t("po.prLoadFailed"),
      );
    } finally {
      setLoading(false);
    }
  }

  async function selectRfq(id?: string) {
    setRfqId(id);
    setPreview(undefined);
    if (!id) return;
    setLoading(true);
    try {
      const result = await getPurchaseOrderGenerationPreview(id);
      setPreview(result);
      setDrawerOpen(false);
    } catch {
      message.error(t("po.rfqPreviewFailed"));
    } finally {
      setLoading(false);
    }
  }

  const availableRows = useMemo(() => Object.values(drafts), [drafts]);
  const deliveryRows = selected.length
    ? selected
        .map((id) => drafts[id]?.line)
        .filter((line): line is PrWorkspaceLine => Boolean(line))
    : availableRows.map((row) => row.line);
  const selectedDeliveryLocations = [
    ...new Set(
      deliveryRows.flatMap(
        (line) =>
          line.deliveryAllocations?.map(
            (allocation) => allocation.deliveryLocationId,
          ) ?? [],
      ),
    ),
  ];
  const deliveryNameById = new Map(
    (workspace?.lines ?? []).flatMap((line) =>
      (line.deliveryAllocations ?? []).map(
        (allocation) =>
          [
            allocation.deliveryLocationId,
            allocation.deliveryLocationName ??
              allocation.deliveryLocationCode ??
              allocation.deliveryAddress ??
              allocation.deliveryLocationId,
          ] as const,
      ),
    ),
  );
  const columns: TableColumnsType<DraftLine> = [
    {
      title: t("po.prItem"),
      key: "item",
      render: (_, row) => (
        <>
          {row.line.itemCode} · {row.line.itemName ?? row.line.description}
        </>
      ),
    },
    {
      title: t("po.prAvailable"),
      dataIndex: ["line", "availableQuantity"],
      align: "right",
    },
    {
      title: t("po.budgetReference"),
      key: "budgetReference",
      render: (_, row) => {
        const account = budgetAccounts.find(
          (item) => item.id === row.line.budgetAccountId,
        );
        const costCenter = account?.costCenterId
          ? costCenters.find((item) => item.id === account.costCenterId)
          : undefined;
        return (
          [account?.code, account?.name, costCenter?.code, costCenter?.name]
            .filter(Boolean)
            .join(" · ") || "—"
        );
      },
    },
    {
      title: t("po.requiredDeliveryDate"),
      dataIndex: ["line", "neededByDate"],
      render: (value) => value ?? "—",
    },
    {
      title: t("po.deliveryLocation"),
      key: "delivery",
      render: (_, row) =>
        (row.line.deliveryAllocations ?? []).length
          ? (row.line.deliveryAllocations ?? [])
              .map((allocation) =>
                `${allocation.deliveryLocationCode ?? ""} ${allocation.deliveryLocationName ?? allocation.deliveryAddress ?? allocation.deliveryLocationId} (${allocation.quantity})`.trim(),
              )
              .join(", ")
          : t("po.inheritPrDelivery"),
    },
    {
      title: t("po.prQty"),
      key: "quantity",
      align: "right",
      render: (_, row) => (
        <InputNumber
          min={0.0001}
          max={Number(row.line.availableQuantity ?? 0)}
          step={1}
          value={row.quantity}
          onChange={(value) =>
            setDrafts((prev) => ({
              ...prev,
              [row.line.id]: {
                ...prev[row.line.id],
                quantity: Number(value ?? 0),
              },
            }))
          }
        />
      ),
    },
    {
      title: t("po.prEstimatedPrice"),
      key: "price",
      align: "right",
      render: (_, row) => (
        <InputNumber
          min={0}
          precision={2}
          value={row.unitPrice}
          onChange={(value) =>
            setDrafts((prev) => ({
              ...prev,
              [row.line.id]: {
                ...prev[row.line.id],
                unitPrice: Number(value ?? 0),
              },
            }))
          }
        />
      ),
    },
    {
      title: t("po.tax"),
      key: "tax",
      align: "right",
      render: (_, row) => (
        <InputNumber
          min={0}
          precision={2}
          value={row.taxAmount}
          onChange={(value) =>
            setDrafts((prev) => ({
              ...prev,
              [row.line.id]: {
                ...prev[row.line.id],
                taxAmount: Number(value ?? 0),
              },
            }))
          }
        />
      ),
    },
    {
      title: t("po.shipping"),
      key: "shipping",
      align: "right",
      render: (_, row) => (
        <InputNumber
          min={0}
          precision={2}
          value={row.shippingAmount}
          onChange={(value) =>
            setDrafts((prev) => ({
              ...prev,
              [row.line.id]: {
                ...prev[row.line.id],
                shippingAmount: Number(value ?? 0),
              },
            }))
          }
        />
      ),
    },
  ];
  const groupedColumns: TableColumnsType<DraftLine> = [
    {
      title: t("po.sourceReference"),
      children: [
        {
          title: t("po.poLine"),
          render: (_, row) => availableRows.indexOf(row) + 1,
          width: 80,
        },
        { title: "PR", render: () => workspace?.documentNumber },
        { title: "PR Line", render: (_, row) => row.line.lineNumber },
      ],
    },
    { title: t("po.prItem"), children: [columns[0], columns[2]] },
    {
      title: t("po.prQty"),
      children: [
        {
          title: t("po.sourceQuantity"),
          render: (_, row) => row.line.quantity,
        },
        {
          title: t("po.previouslyOrdered"),
          render: (_, row) => row.line.orderedQuantity ?? "0",
        },
        columns[1],
        columns[5],
      ],
    },
    {
      title: t("po.prEstimatedPrice"),
      children: [
        columns[6],
        {
          title: t("po.itemAmount"),
          render: (_, row) => (row.quantity * row.unitPrice).toFixed(2),
        },
        columns[8],
        columns[7],
        {
          title: t("po.col.total"),
          render: (_, row) =>
            (
              row.quantity * row.unitPrice +
              row.shippingAmount +
              row.taxAmount
            ).toFixed(2),
        },
      ],
    },
    {
      title: t("po.deliveryLocation"),
      children: [
        {
          title: t("po.deliveryCount"),
          render: (_, row) => row.line.deliveryAllocations?.length ?? 0,
        },
        columns[3],
      ],
    },
  ];
  const awardRows: AwardRow[] =
    preview?.groups.flatMap((group) =>
      group.lines.map((line) => ({
        ...line,
        supplierId: group.supplierId,
        currencyCode: group.currencyCode,
      })),
    ) ?? [];
  const awardColumns: TableColumnsType<AwardRow> = [
    {
      title: t("po.sourceReference"),
      children: [
        {
          title: t("po.poLine"),
          render: (_, row) => awardRows.indexOf(row) + 1,
        },
        { title: "PR", dataIndex: "prNumber" },
        { title: "PR Line", dataIndex: "prLineNumber" },
        { title: "RFQ", render: () => preview?.rfqNumber },
      ],
    },
    {
      title: t("po.prItem"),
      children: [
        {
          title: t("po.prItem"),
          render: (_, row) => `${row.itemCode ?? ""} ${row.itemName ?? ""}`,
        },
        { title: "UOM", dataIndex: "uom" },
        {
          title: t("po.col.supplier"),
          render: (_, row) => getSupplierLabel(row.supplierId),
        },
      ],
    },
    {
      title: t("po.prQty"),
      children: [{ title: t("po.prQty"), dataIndex: "quantity" }],
    },
    {
      title: t("po.prEstimatedPrice"),
      children: [
        { title: t("po.prEstimatedPrice"), dataIndex: "unitPrice" },
        { title: t("po.shipping"), dataIndex: "shippingAmount" },
        { title: t("po.tax"), dataIndex: "taxAmount" },
        { title: t("po.col.total"), dataIndex: "totalAmount" },
      ],
    },
    {
      title: t("po.deliveryLocation"),
      children: [
        {
          title: t("po.deliveryCount"),
          render: (_, row) => row.deliveryLocations.length,
        },
        {
          title: t("po.requiredDeliveryDate"),
          render: (_, row) => row.deliveryLocations[0]?.deliveryDate ?? "—",
        },
      ],
    },
  ];
  const selectedRows = selected
    .map((id) => drafts[id])
    .filter((row): row is DraftLine => Boolean(row));
  const prItemAmount = selectedRows.reduce(
    (sum, row) => sum + row.quantity * row.unitPrice,
    0,
  );
  const prShipping = selectedRows.reduce(
    (sum, row) => sum + row.shippingAmount,
    0,
  );
  const prTax = selectedRows.reduce((sum, row) => sum + row.taxAmount, 0);

  function changeSource(next: "pr" | "rfq") {
    if (next === sourceType) return;
    const apply = () => {
      setSourceType(next);
      setPrId(undefined);
      setRfqId(undefined);
      setWorkspace(undefined);
      setPreview(undefined);
      setSelected([]);
      setSupplierId(undefined);
      setRfqResult(undefined);
    };
    if (workspace || preview)
      Modal.confirm({
        title: t("po.changeSourceTitle"),
        content: t("po.changeSourceWarning"),
        onOk: apply,
      });
    else apply();
  }

  function prDeliveryPoints(row: DraftLine) {
    const points = row.line.deliveryAllocations ?? [];
    let allocated = 0;
    let shipping = 0;
    const feeTotal = points.reduce(
      (sum, point) => sum + Number(point.deliveryFeeAmount ?? 0),
      0,
    );
    return points.map((point, index) => {
      const quantity =
        index === points.length - 1
          ? row.quantity - allocated
          : Math.floor(
              ((row.quantity * Number(point.quantity)) /
                Number(row.line.quantity)) *
                10000,
            ) / 10000;
      allocated += quantity;
      const amount =
        index === points.length - 1
          ? row.shippingAmount - shipping
          : Math.round(
              row.shippingAmount *
                (feeTotal
                  ? Number(point.deliveryFeeAmount ?? 0) / feeTotal
                  : Number(point.quantity) / Number(row.line.quantity)) *
                100,
            ) / 100;
      shipping += amount;
      return {
        ...point,
        quantity,
        amount,
        price: quantity > 0 ? amount / quantity : 0,
      };
    });
  }

  async function submit() {
    if (!prId || !supplierId || !selected.length) return;
    setSaving(true);
    try {
      const request = {
        supplierId,
        poDate: poDate.format("YYYY-MM-DD"),
        poType,
        paymentTerms: paymentTerms.trim() || undefined,
        deliveryLocationId,
        lines: selected.map((id) => ({
          prLineId: id,
          quantity: String(drafts[id].quantity),
          unitPrice: String(drafts[id].unitPrice),
          taxAmount: String(drafts[id].taxAmount),
          shippingAmount: String(drafts[id].shippingAmount),
        })),
      };
      const fingerprint = JSON.stringify({ prId, ...request });
      if (idempotency.current?.fingerprint !== fingerprint)
        idempotency.current = { fingerprint, key: crypto.randomUUID() };
      const result = await createPurchaseOrderFromPr(prId, {
        ...request,
        idempotencyKey: idempotency.current.key,
      });
      setCreated(result.purchaseOrders);
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : t("po.prCreateFailed"),
      );
    } finally {
      setSaving(false);
    }
  }

  async function generateFromRfq() {
    if (!rfqId || !preview?.validation.isValid) return;
    setSaving(true);
    try {
      const result = await createPurchaseOrdersFromAward(rfqId, {
        idempotencyKey: crypto.randomUUID(),
        poDate: poDate.format("YYYY-MM-DD"),
        poType,
        awardVersion: preview.awardVersion,
        previewToken: preview.previewToken,
        paymentTerms: paymentTerms.trim() || undefined,
      });
      setRfqResult(result.purchaseOrders);
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : t("po.rfqCreateFailed"),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="ws-list ws-list--fill">
      <PageHeader
        kicker={t("kicker.buyer")}
        title={t("po.createTitle")}
        description={t("po.createPageDesc")}
      />
      {created ? (
        <Card>
          <Typography.Title level={4}>{t("po.prCreated")}</Typography.Title>
          {created.map((po) => (
            <p key={po.id}>
              <Link to={`/buyer/purchase-orders/${po.id}`}>
                {po.documentNumber}
              </Link>{" "}
              · {po.lines.length} · {po.totalAmount}
            </p>
          ))}
          <Button
            type="primary"
            onClick={() => navigate("/buyer/purchase-orders")}
          >
            {t("po.backToList")}
          </Button>
        </Card>
      ) : (
        <>
          <Card title={t("po.header")}>
            <Space wrap size="large">
              <span>
                {t("po.col.number")}: <strong>{t("po.autoNumber")}</strong>
              </span>
              <span>
                {t("po.poLine")}: <strong>{t("po.autoLine")}</strong>
              </span>
              <span>
                {t("po.poDate")}:{" "}
                <DatePicker
                  value={poDate}
                  onChange={(value) => value && setPoDate(value)}
                />
              </span>
              <span>
                {t("po.poType")}:{" "}
                <Select
                  style={{ width: 160 }}
                  value={poType}
                  onChange={setPoType}
                  placeholder={t("po.poType")}
                  options={["goods", "service", "mixed"].map((value) => ({
                    value,
                    label: t(`po.type.${value}` as "po.type.goods"),
                  }))}
                />
              </span>
            </Space>
          </Card>
          <Card
            title={t("po.sourceReference")}
            style={{ marginTop: 12 }}
            size="small"
          >
            <Space wrap>
              <Segmented
                value={sourceType}
                onChange={(value) => changeSource(value as "pr" | "rfq")}
                options={[
                  { value: "pr", label: t("po.createFromPr") },
                  { value: "rfq", label: t("po.createFromRfq") },
                ]}
              />
              <Button
                disabled={!sourceType}
                onClick={() => {
                  setDrawerOpen(true);
                  void loadSources(1, "");
                }}
              >
                {sourceType === "rfq" ? t("po.selectRfq") : t("po.selectPr")}
              </Button>
              {workspace && <strong>{workspace.documentNumber}</strong>}
              {preview && <strong>{preview.rfqNumber}</strong>}
            </Space>
          </Card>
          {workspace && (
            <Card
              title={t("po.sourceInfo")}
              size="small"
              style={{ marginTop: 12 }}
            >
              <Descriptions size="small" column={{ xs: 1, md: 3 }}>
                <Descriptions.Item label="PR">
                  {workspace.documentNumber}
                </Descriptions.Item>
                <Descriptions.Item label={t("po.requester")}>
                  {workspace.requestedByUserId ?? "—"}
                </Descriptions.Item>
                <Descriptions.Item label={t("po.sourceTitle")}>
                  {workspace.title ?? "—"}
                </Descriptions.Item>
                <Descriptions.Item label={t("pr.fiscalPeriod")}>
                  {workspace.fiscalPeriod?.code ?? "—"}
                </Descriptions.Item>
                <Descriptions.Item label={t("pr.orgUnit")}>
                  {orgUnits.find((unit) => unit.id === workspace.orgUnitId)
                    ?.name ?? "—"}
                </Descriptions.Item>
                <Descriptions.Item label={t("pr.neededBy")}>
                  {workspace.neededByDate ?? "—"}
                </Descriptions.Item>
                <Descriptions.Item label={t("po.currency")}>
                  {workspace.currency}
                </Descriptions.Item>
                <Descriptions.Item label={t("po.budgetReference")}>
                  {workspace.summary.reservedBudget} {workspace.currency}
                </Descriptions.Item>
                <Descriptions.Item label={t("po.inheritedDeliveryPoints")}>
                  {selectedDeliveryLocations
                    .map((id) => deliveryNameById.get(id) ?? id)
                    .join(", ") || "—"}
                </Descriptions.Item>
              </Descriptions>
              <Space wrap>
                <Select
                  showSearch
                  optionFilterProp="label"
                  style={{ width: 260 }}
                  value={supplierId}
                  onChange={setSupplierId}
                  placeholder={t("po.prSupplier")}
                  options={suppliers.map((s) => ({
                    value: s.supplierTenantId,
                    label:
                      s.legalName ?? s.supplierTenantName ?? s.supplierTenantId,
                  }))}
                />
                <Input
                  style={{ width: 240 }}
                  value={paymentTerms}
                  onChange={(event) => setPaymentTerms(event.target.value)}
                  placeholder={t("po.paymentTerms")}
                />
                {!selectedDeliveryLocations.length && (
                  <Select
                    style={{ width: 230 }}
                    value={deliveryLocationId}
                    onChange={setDeliveryLocationId}
                    placeholder={t("po.deliveryLocation")}
                    options={deliveryLocations.map((location) => ({
                      value: location.id,
                      label: location.name,
                    }))}
                  />
                )}
              </Space>
            </Card>
          )}
          {preview && (
            <Card
              title={t("po.sourceInfo")}
              size="small"
              style={{ marginTop: 12 }}
            >
              <Descriptions size="small" column={{ xs: 1, md: 3 }}>
                <Descriptions.Item label="RFQ">
                  {preview.rfqNumber}
                </Descriptions.Item>
                <Descriptions.Item label={t("po.awardReference")}>
                  {preview.awardId}
                </Descriptions.Item>
                <Descriptions.Item label="PR">
                  {[
                    ...new Set(
                      awardRows.map((row) => row.prNumber).filter(Boolean),
                    ),
                  ].join(", ")}
                </Descriptions.Item>
                <Descriptions.Item label={t("po.col.supplier")}>
                  {preview.summary.totalSuppliers}
                </Descriptions.Item>
                <Descriptions.Item label={t("po.deliveryCount")}>
                  {
                    new Set(
                      awardRows.flatMap((row) =>
                        row.deliveryLocations.map((point) => point.locationId),
                      ),
                    ).size
                  }
                </Descriptions.Item>
              </Descriptions>
            </Card>
          )}
          {sourceType === "pr" && workspace && (
            <Card title={t("po.prStep2")} style={{ marginTop: 16 }}>
              {availableRows.length ? (
                <EnterpriseTable<DraftLine>
                  rowKey={(row) => row.line.id}
                  columns={groupedColumns}
                  dataSource={availableRows}
                  pagination={false}
                  scroll={{ x: 1500, y: 360 }}
                  rowSelection={{
                    selectedRowKeys: selected,
                    onChange: (keys) => setSelected(keys as string[]),
                  }}
                  expandable={{
                    expandedRowRender: (row) => (
                      <Descriptions size="small" column={1}>
                        {prDeliveryPoints(row).map((point) => (
                          <Descriptions.Item
                            key={point.deliveryLocationId}
                            label={`${point.deliveryLocationCode ?? ""} ${point.deliveryLocationName ?? ""}`}
                          >
                            {point.deliveryAddress ?? "—"} · {t("po.prQty")}:{" "}
                            {point.quantity.toFixed(4)} ·{" "}
                            {t("po.requiredDeliveryDate")}:{" "}
                            {row.line.neededByDate ?? "—"} ·{" "}
                            {t("po.shippingPrice")}: {point.price.toFixed(2)} ·{" "}
                            {t("po.shipping")}: {point.amount.toFixed(2)}
                          </Descriptions.Item>
                        ))}
                      </Descriptions>
                    ),
                  }}
                />
              ) : (
                <Alert type="warning" message={t("po.prNoLines")} />
              )}
            </Card>
          )}
          {sourceType === "pr" && selected.length > 0 && (
            <Card title={t("po.prStep3")} style={{ marginTop: 16 }}>
              <Alert
                style={{ marginTop: 16 }}
                type="info"
                showIcon
                message={t("po.prPriceNote")}
              />
            </Card>
          )}
          {sourceType === "rfq" && preview && (
            <Card title={t("po.rfqPreview")} style={{ marginTop: 16 }}>
              {!preview.validation.isValid && (
                <Alert
                  type="error"
                  showIcon
                  message={t("po.rfqBlocked")}
                  description={preview.validation.blockingIssues
                    .map((issue) => issue.code)
                    .join(", ")}
                />
              )}
              <Typography.Paragraph>
                {t("po.rfqPreviewSummary")
                  .replace(
                    "{count}",
                    String(preview.summary.expectedPurchaseOrders),
                  )
                  .replace("{items}", String(preview.summary.totalItems))
                  .replace(
                    "{suppliers}",
                    String(preview.summary.totalSuppliers),
                  )}
              </Typography.Paragraph>
              <EnterpriseTable<AwardRow>
                rowKey="awardAllocationId"
                dataSource={awardRows}
                columns={awardColumns}
                pagination={false}
                scroll={{ x: 1500, y: 360 }}
                expandable={{
                  expandedRowRender: (row) => (
                    <Descriptions size="small" column={1}>
                      {row.deliveryLocations.map((point) => (
                        <Descriptions.Item
                          key={point.locationId}
                          label={`${point.code ?? ""} ${point.name ?? ""}`}
                        >
                          {point.address ?? "—"} · {t("po.prQty")}:{" "}
                          {point.quantity} · {t("po.requiredDeliveryDate")}:{" "}
                          {point.deliveryDate ?? "—"} · {t("po.shippingPrice")}:{" "}
                          {point.shippingPrice} · {t("po.shipping")}:{" "}
                          {point.shippingAmount}
                        </Descriptions.Item>
                      ))}
                    </Descriptions>
                  ),
                }}
              />
              {preview.groups.map((group) => (
                <div key={group.groupId}>
                  {getSupplierLabel(group.supplierId)} · {group.currencyCode} ·{" "}
                  {group.total} · {t("po.paymentTerms")}:{" "}
                  {group.paymentTerms ?? "—"} · {t("terms.deliveryTerm")}:{" "}
                  {group.deliveryTerms
                    ? JSON.stringify(group.deliveryTerms)
                    : "—"}
                </div>
              ))}
              {rfqResult ? (
                <>
                  <Typography.Title level={5}>
                    {t("po.prCreated")}
                  </Typography.Title>
                  {rfqResult.map((po) => (
                    <p key={po.id}>
                      <Link to={`/buyer/purchase-orders/${po.id}`}>
                        {po.documentNumber}
                      </Link>{" "}
                      · {po.totalAmount}
                    </p>
                  ))}
                </>
              ) : null}
            </Card>
          )}
          {(selectedRows.length > 0 || preview) && (
            <Card
              title={t("po.summary")}
              size="small"
              style={{ marginTop: 12 }}
            >
              {sourceType === "pr" ? (
                <Space wrap size="large">
                  <span>PR: 1</span>
                  <span>
                    {t("po.prItem")}: {selectedRows.length}
                  </span>
                  <span>
                    {t("po.col.supplier")}: {supplierId ? 1 : 0}
                  </span>
                  <span>
                    {t("po.deliveryLocation")}:{" "}
                    {selectedDeliveryLocations.length}
                  </span>
                  <span>PO: 1</span>
                  <span>
                    {t("po.itemAmount")}: {prItemAmount.toFixed(2)}
                  </span>
                  <span>
                    {t("po.shipping")}: {prShipping.toFixed(2)}
                  </span>
                  <span>
                    {t("po.tax")}: {prTax.toFixed(2)}
                  </span>
                  <strong>
                    {t("po.col.total")}:{" "}
                    {(prItemAmount + prShipping + prTax).toFixed(2)}{" "}
                    {workspace?.currency}
                  </strong>
                </Space>
              ) : (
                <Space wrap size="large">
                  <span>PR: {preview?.summary.totalSourcePRs}</span>
                  <span>
                    {t("po.prItem")}: {preview?.summary.totalItems}
                  </span>
                  <span>
                    {t("po.col.supplier")}: {preview?.summary.totalSuppliers}
                  </span>
                  <span>
                    {t("po.deliveryCount")}:{" "}
                    {
                      new Set(
                        awardRows.flatMap((row) =>
                          row.deliveryLocations.map(
                            (point) => point.locationId,
                          ),
                        ),
                      ).size
                    }
                  </span>
                  <span>PO: {preview?.summary.expectedPurchaseOrders}</span>
                  <span>
                    {t("po.shipping")}:{" "}
                    {awardRows
                      .reduce((sum, row) => sum + Number(row.shippingAmount), 0)
                      .toFixed(2)}
                  </span>
                  <span>
                    {t("po.tax")}:{" "}
                    {awardRows
                      .reduce((sum, row) => sum + Number(row.taxAmount ?? 0), 0)
                      .toFixed(2)}
                  </span>
                  {preview?.summary.currencyTotals.map((row) => (
                    <strong key={row.currencyCode}>
                      {row.currencyCode}: {row.amount}
                    </strong>
                  ))}
                </Space>
              )}
            </Card>
          )}
          <div
            style={{
              position: "sticky",
              bottom: 0,
              zIndex: 5,
              padding: 12,
              background: "var(--ant-color-bg-container)",
              borderTop: "1px solid var(--ant-color-border)",
            }}
          >
            <Space>
              <Button onClick={() => navigate("/buyer/purchase-orders")}>
                {created || rfqResult ? t("po.backToList") : t("common.cancel")}
              </Button>
              {!created &&
                !rfqResult &&
                (sourceType === "pr" ? (
                  <Button
                    type="primary"
                    disabled={
                      !poType ||
                      !supplierId ||
                      !selected.length ||
                      selectedRows.some(
                        (row) =>
                          row.quantity <= 0 ||
                          row.quantity > Number(row.line.availableQuantity),
                      )
                    }
                    loading={saving}
                    onClick={submit}
                  >
                    {t("po.createDraft")}
                  </Button>
                ) : (
                  <Button
                    type="primary"
                    disabled={!poType || !preview?.validation.isValid}
                    loading={saving}
                    onClick={generateFromRfq}
                  >
                    {t("po.generatePurchaseOrders").replace(
                      "{count}",
                      String(preview?.summary.expectedPurchaseOrders ?? 0),
                    )}
                  </Button>
                ))}
            </Space>
          </div>
        </>
      )}
      <Drawer
        title={sourceType === "rfq" ? t("po.selectRfq") : t("po.selectPr")}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        width="min(760px, 100vw)"
        destroyOnHidden
      >
        <Input.Search
          placeholder={t("po.searchPh")}
          allowClear
          onSearch={(value) => void loadSources(1, value.trim())}
          style={{ marginBottom: 12 }}
        />
        {sourceType === "pr" ? (
          <EnterpriseTable<PurchaseRequisitionListItem>
            rowKey="id"
            loading={loading}
            dataSource={prs}
            size="small"
            columns={[
              { title: "PR", dataIndex: "documentNumber" },
              { title: t("po.budgetReference"), dataIndex: "budgetStatus" },
              {
                title: "",
                key: "select",
                render: (_, row) => (
                  <Button type="link" onClick={() => void selectPr(row.id)}>
                    {t("po.selectPr")}
                  </Button>
                ),
              },
            ]}
            pagination={{
              current: sourcePage,
              pageSize: 20,
              total: sourceTotal,
              onChange: (page) => void loadSources(page, sourceSearch),
            }}
          />
        ) : (
          <EnterpriseTable<SourcingEventListItem>
            rowKey="id"
            loading={loading}
            dataSource={rfqs}
            size="small"
            columns={[
              { title: "RFQ", dataIndex: "documentNumber" },
              { title: t("po.sourceTitle"), dataIndex: "title" },
              {
                title: "",
                key: "select",
                render: (_, row) => (
                  <Button type="link" onClick={() => void selectRfq(row.id)}>
                    {t("po.selectRfq")}
                  </Button>
                ),
              },
            ]}
            pagination={{
              current: sourcePage,
              pageSize: 20,
              total: sourceTotal,
              onChange: (page) => void loadSources(page, sourceSearch),
            }}
          />
        )}
      </Drawer>
    </div>
  );
}
