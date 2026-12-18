import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  Alert,
  App as AntApp,
  Button,
  Card,
  Space,
  Tabs,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import { StopOutlined } from "@ant-design/icons";
import { Result } from "antd";
import { useOrganizationApi, type OrgUnit } from "../../api/organization";
import {
  useDeliveryLocationsApi,
  type DeliveryLocationListItem,
} from "../../api/delivery-locations";
import { useEmployeesApi, type TenantDirectoryUser } from "../../api/employees";
import { usePurchaseRequisitionsApi } from "../../api/purchase-requisitions";
import { StatusTag } from "../../components/layout/StatusTag";
import { DetailWorkspace } from "../../components/layout/workspaces";
import { ErrorState } from "../../components/ui/ErrorState";
import { LoadingSkeleton } from "../../components/ui/LoadingSkeleton";
import { PrSummaryCards } from "../../components/purchase-requisitions/pr-detail/PrSummaryCards";
import { PrOverviewTab } from "../../components/purchase-requisitions/pr-detail/PrOverviewTab";
import { PrItemsTab } from "../../components/purchase-requisitions/pr-detail/PrItemsTab";
import { PrBudgetTab } from "../../components/purchase-requisitions/pr-detail/PrBudgetTab";
import { PrRelatedDocumentsTab } from "../../components/purchase-requisitions/pr-detail/PrRelatedDocumentsTab";
import { PrApprovalTab } from "../../components/purchase-requisitions/pr-detail/PrApprovalTab";
import { PrActivityTab } from "../../components/purchase-requisitions/pr-detail/PrActivityTab";
import { PrItemDetailDrawer } from "../../components/purchase-requisitions/pr-detail/PrItemDetailDrawer";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n/LocaleProvider";
import type {
  PrWorkspaceLine,
  PurchaseRequisitionWorkspace,
} from "../../types/purchase-requisition";
import { CancelPurchaseRequisitionDialog } from "../../components/purchase-requisitions/CancelPurchaseRequisitionDialog";
const TAB_KEYS = [
  "overview",
  "items",
  "budget",
  "related",
  "approval",
  "activity",
] as const;
type TabKey = (typeof TAB_KEYS)[number];

export function BuyerPurchaseRequisitionDetailPage() {
  const { getPrWorkspace, submitPurchaseRequisition } =
    usePurchaseRequisitionsApi();
  const { listOrgUnits } = useOrganizationApi();
  const { listEmployeeDirectoryUsers } = useEmployeesApi();
  const { listDeliveryLocations } = useDeliveryLocationsApi();
  const { message } = AntApp.useApp();

  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { session } = useAuth();
  const { t } = useI18n();
  const [pr, setPr] = useState<PurchaseRequisitionWorkspace | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitBusy, setSubmitBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [orgUnits, setOrgUnits] = useState<OrgUnit[]>([]);
  const [users, setUsers] = useState<TenantDirectoryUser[]>([]);
  const [deliveryLocations, setDeliveryLocations] = useState<
    DeliveryLocationListItem[]
  >([]);
  const [selectedLine, setSelectedLine] = useState<PrWorkspaceLine | null>(
    null,
  );

  const activeTab: TabKey = (TAB_KEYS as readonly string[]).includes(
    searchParams.get("tab") ?? "",
  )
    ? (searchParams.get("tab") as TabKey)
    : "overview";

  const setTab = useCallback(
    (key: string) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (key === "overview") next.delete("tab");
          else next.set("tab", key);
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  useEffect(() => {
    if (!session?.token) return;
    void listOrgUnits({ page: 1, limit: 200 })
      .then((result) => setOrgUnits(result.data))
      .catch(() => setOrgUnits([]));
    void listEmployeeDirectoryUsers()
      .then(setUsers)
      .catch(() => setUsers([]));
    void listDeliveryLocations()
      .then(setDeliveryLocations)
      .catch(() => setDeliveryLocations([]));
  }, [
    session?.token,
    listOrgUnits,
    listEmployeeDirectoryUsers,
    listDeliveryLocations,
  ]);

  const load = useCallback(async () => {
    if (!session?.token || !id) return;
    setLoading(true);
    setError(null);
    try {
      const row = await getPrWorkspace(id);
      setPr(row);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [session?.token, id, getPrWorkspace]);

  useEffect(() => {
    void load();
  }, [load]);

  const userEmailById = useMemo(
    () => new Map(users.map((u) => [u.id, u.email])),
    [users],
  );
  const userLabel = useCallback(
    (userId: string | null | undefined) =>
      userId ? (userEmailById.get(userId) ?? `#${userId.slice(0, 8)}`) : "—",
    [userEmailById],
  );

  const actionOf = useCallback(
    (key: string) => pr?.availableActions.find((a) => a.action === key),
    [pr],
  );

  async function submit(): Promise<void> {
    if (!session?.token || !id) return;
    setSubmitBusy(true);
    setError(null);
    try {
      const updated = await submitPurchaseRequisition(id);
      setPr(updated as unknown as PurchaseRequisitionWorkspace);
      message.success(t("common.submittedSuccess"));
      void load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submit failed");
    } finally {
      setSubmitBusy(false);
    }
  }

  if (loading) {
    return (
      <LoadingSkeleton
        variant="detail"
        summaryItems={7}
        tableRows={5}
        tableColumns={5}
      />
    );
  }

  if (error && !pr) {
    return (
      <Result
        status="error"
        title="Could not load purchase requisition"
        subTitle={error}
        extra={
          <Link to="/buyer/purchase-requisitions">
            <Button type="primary">{t("pr.all")}</Button>
          </Link>
        }
      />
    );
  }

  if (!pr) {
    return (
      <Result
        status="404"
        title={t("common.notFound")}
        extra={
          <Link to="/buyer/purchase-requisitions">
            <Button type="primary">{t("pr.all")}</Button>
          </Link>
        }
      />
    );
  }

  const createRfqAction = actionOf("create_rfq");
  const cancelAction = actionOf("cancel_pr");
  const createRfqReason =
    createRfqAction?.reason === "no_available_quantity"
      ? t("pr.action.reason.noAvailableQuantity")
      : createRfqAction?.reason === "cancellation_pending"
        ? t("pr.action.reason.cancellationPending")
        : null;
  const deliveryPointLabel = pr.deliveryLocationId
    ? (() => {
        const loc = deliveryLocations.find(
          (l) => l.id === pr.deliveryLocationId,
        );
        return loc
          ? [loc.code, loc.name].filter(Boolean).join(" · ")
          : `${pr.deliveryLocationId.slice(0, 8)}…`;
      })()
    : pr.requireDelivery || pr.lines.some((l) => l.deliveryAllocations?.length)
      ? t("pr.field.deliveryAtSpecifiedPoint")
      : null;

  return (
    <DetailWorkspace
      backTo="/buyer/purchase-requisitions"
      backLabel={t("pr.all")}
      kicker={t("kicker.buyer")}
      title={pr.documentNumber}
      description={pr.title ?? t("pr.detailDesc")}
      actions={
        <Space wrap align="center">
          <span>
            <Typography.Text type="secondary">
              {t("pr.ws.dimension.approval")}:{" "}
            </Typography.Text>
            <StatusTag status={pr.approvalStatus} domain="pr" />
          </span>
          <span>
            <Typography.Text type="secondary">
              {t("pr.ws.dimension.lifecycle")}:{" "}
            </Typography.Text>
            <StatusTag status={pr.lifecycleStatus} domain="pr" />
          </span>
          <span>
            <Typography.Text type="secondary">
              {t("pr.ws.dimension.procurement")}:{" "}
            </Typography.Text>
            <StatusTag status={pr.procurementStatus} domain="pr" />
          </span>
          {pr.cancellationApprovalStatus === "pending" ? (
            <Tag color="warning">{t("prCancel.pendingTag")}</Tag>
          ) : null}
          {cancelAction?.enabled ? (
            <Button
              danger
              icon={<StopOutlined aria-hidden="true" />}
              onClick={() => setCancelOpen(true)}
            >
              {t("prCancel.action")}
            </Button>
          ) : cancelAction ? (
            <Tooltip
              title={
                cancelAction.reason === "cancellation_pending"
                  ? t("pr.action.reason.cancellationPending")
                  : undefined
              }
            >
              <span>
                <Button
                  danger
                  disabled
                  icon={<StopOutlined aria-hidden="true" />}
                >
                  {t("prCancel.action")}
                </Button>
              </span>
            </Tooltip>
          ) : null}
          {createRfqAction?.enabled ? (
            <Link to={`/buyer/rfq/new?prId=${pr.id}`}>
              <Button type="primary">{t("rfq.create")}</Button>
            </Link>
          ) : createRfqAction ? (
            <Tooltip title={createRfqReason ?? undefined}>
              <span>
                <Button type="primary" disabled>
                  {t("rfq.create")}
                </Button>
              </span>
            </Tooltip>
          ) : null}
          {actionOf("view_related_rfqs")?.enabled ? (
            <Button onClick={() => setTab("related")}>
              {t("pr.lineDetail.relatedRfqs")}
            </Button>
          ) : null}
        </Space>
      }
      summary={<PrSummaryCards summary={pr.summary} />}
      aside={
        pr.status === "draft" && pr.cancellationApprovalStatus !== "pending" ? (
          <Card title={t("pr.submitCard")} size="small" variant="borderless">
            <Typography.Paragraph type="secondary">
              {t("pr.submitBody")}
            </Typography.Paragraph>
            <Button
              type="primary"
              loading={submitBusy}
              onClick={() => void submit()}
            >
              {t("pr.submit")}
            </Button>
          </Card>
        ) : null
      }
    >
      {error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : null}
      {pr.cancellationApprovalStatus === "pending" ? (
        <Alert
          type="warning"
          showIcon
          message={t("prCancel.pendingTag")}
          description={t("prCancel.pendingBody")}
          style={{ marginBottom: 16 }}
        />
      ) : null}
      <Tabs
        activeKey={activeTab}
        onChange={setTab}
        items={[
          { key: "overview", label: t("pr.ws.overview") },
          { key: "items", label: t("pr.ws.items") },
          { key: "budget", label: t("pr.ws.budget") },
          { key: "related", label: t("pr.ws.related") },
          { key: "approval", label: t("pr.ws.approval") },
          { key: "activity", label: t("pr.ws.activity") },
        ]}
      />

      {activeTab === "overview" ? (
        <PrOverviewTab
          pr={pr}
          requesterLabel={userLabel(pr.requestedByUserId ?? pr.createdByUserId)}
          departmentLabel={
            orgUnits.find((unit) => unit.id === pr.orgUnitId)?.name ?? null
          }
          deliveryPointLabel={deliveryPointLabel}
        />
      ) : null}

      {activeTab === "items" ? (
        <PrItemsTab
          lines={pr.lines}
          currency={pr.currency}
          deliveryLocations={deliveryLocations}
          headerDeliveryLocationId={pr.deliveryLocationId ?? null}
          canCancelLines={Boolean(cancelAction?.enabled)}
          onViewItem={(line) => setSelectedLine(line)}
          onCancelRemaining={() => setCancelOpen(true)}
        />
      ) : null}

      {activeTab === "budget" ? (
        <PrBudgetTab prId={pr.id} userEmailById={userEmailById} />
      ) : null}

      {activeTab === "related" ? (
        <PrRelatedDocumentsTab prId={pr.id} currency={pr.currency} />
      ) : null}

      {activeTab === "approval" ? <PrApprovalTab pr={pr} /> : null}

      {activeTab === "activity" ? (
        <PrActivityTab
          prId={pr.id}
          currency={pr.currency}
          userEmailById={userEmailById}
          lines={pr.lines}
        />
      ) : null}

      <CancelPurchaseRequisitionDialog
        open={cancelOpen}
        pr={pr}
        requesterLabel={userLabel(pr.requestedByUserId ?? pr.createdByUserId)}
        departmentLabel={
          orgUnits.find((unit) => unit.id === pr.orgUnitId)?.name
        }
        onClose={() => setCancelOpen(false)}
        onSuccess={(result) => {
          setCancelOpen(false);
          message.success(
            result.cancellationStatus === "pending_approval"
              ? t("prCancel.successPending")
              : result.scope === "partial"
                ? t("prCancel.successPartial")
                : t("prCancel.successCancelled"),
          );
          void load();
        }}
      />

      <PrItemDetailDrawer
        prId={pr.id}
        line={selectedLine}
        currency={pr.currency}
        onClose={() => setSelectedLine(null)}
      />
    </DetailWorkspace>
  );
}
