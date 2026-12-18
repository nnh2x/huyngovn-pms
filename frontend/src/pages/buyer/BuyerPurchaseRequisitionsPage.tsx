import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CopyOutlined } from "@ant-design/icons";
import {
  Button,
  Card,
  DatePicker,
  Input,
  Segmented,
  Select,
  Space,
} from "antd";
import type { Dayjs } from "dayjs";
import { useOrganizationApi } from "../../api/organization";
import { useEmployeesApi } from "../../api/employees";
import { usePurchaseRequisitionsApi } from "../../api/purchase-requisitions";
import {
  CollapsibleSearchPanel,
  FilterField,
  SearchFilterForm,
} from "../../components/ui/CollapsibleSearchPanel";
import { TableToolbar } from "../../components/ui/TableToolbar";
import { SemanticTag, StatusTag } from "../../components/layout/StatusTag";
import { ListWorkspace, SummaryChip } from "../../components/layout/workspaces";
import {
  EnterpriseTable,
  type EnterpriseColumnsType,
} from "../../components/ui/EnterpriseTable";
import { ErrorState } from "../../components/ui/ErrorState";
import { confirmDialog } from "../../components/ui/ConfirmDialog";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n/LocaleProvider";
import type { PurchaseRequisitionListItem } from "../../types/purchase-requisition";
import {
  PurchaseRequisitionStatus,
  PurchaseRequisitionTab,
} from "../../types/enums";
import { downloadTextFile, rowsToCsv } from "../../utils/csv";
import { formatDate, formatMoney } from "../../utils/format";

import type { MessageKey } from "../../i18n/messages";

type PrTabOption = { value: PurchaseRequisitionTab; labelKey: MessageKey };

const PR_TABS: PrTabOption[] = [
  { value: PurchaseRequisitionTab.All, labelKey: "pr.tab.all" },
  { value: PurchaseRequisitionTab.Drafts, labelKey: "pr.tab.drafts" },
  { value: PurchaseRequisitionTab.Approval, labelKey: "pr.tab.approval" },
];

export function BuyerPurchaseRequisitionsPage() {
  const { listPurchaseRequisitions, copyPurchaseRequisition } =
    usePurchaseRequisitionsApi();
  const navigate = useNavigate();
  const { listOrgUnits } = useOrganizationApi();
  const { listEmployeeProfiles, listEmployeeDirectoryUsers } =
    useEmployeesApi();

  const { session } = useAuth();
  const { t, locale } = useI18n();
  const [rows, setRows] = useState<PurchaseRequisitionListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<PurchaseRequisitionStatus | "">("");
  const [activeTab, setActiveTab] = useState<PurchaseRequisitionTab>(
    PurchaseRequisitionTab.All,
  );
  const [orgUnitId, setOrgUnitId] = useState("");
  const [requesterUserId, setRequesterUserId] = useState("");
  const [createdByUserId, setCreatedByUserId] = useState("");
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");
  // Draft filter values — applied to the query only via Tìm kiếm / Đặt lại.
  const [draftQ, setDraftQ] = useState("");
  const [draftStatus, setDraftStatus] = useState<
    PurchaseRequisitionStatus | ""
  >("");
  const [draftOrgUnitId, setDraftOrgUnitId] = useState("");
  const [draftRequesterUserId, setDraftRequesterUserId] = useState("");
  const [draftCreatedByUserId, setDraftCreatedByUserId] = useState("");
  const [draftRange, setDraftRange] = useState<[Dayjs, Dayjs] | null>(null);
  const [orgUnits, setOrgUnits] = useState<
    { id: string; code: string; name: string }[]
  >([]);
  const [users, setUsers] = useState<Array<{ id: string; label: string }>>([]);
  const [exporting, setExporting] = useState(false);
  const [copyingId, setCopyingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const statusOptions = useMemo(
    () => [
      { value: "", label: t("pr.filter.all") },
      { value: PurchaseRequisitionStatus.Draft, label: t("status.draft") },
      {
        value: PurchaseRequisitionStatus.PendingApproval,
        label: t("status.pending_approval"),
      },
      {
        value: PurchaseRequisitionStatus.Approved,
        label: t("status.approved"),
      },
      { value: PurchaseRequisitionStatus.Closed, label: t("status.closed") },
      {
        value: PurchaseRequisitionStatus.Cancelled,
        label: t("status.cancelled"),
      },
    ],
    [t],
  );

  useEffect(() => {
    if (!session?.token) return;
    void Promise.all([
      listEmployeeProfiles().catch(() => []),
      listEmployeeDirectoryUsers().catch(() => []),
    ]).then(([profiles, directory]) => {
      const byId = new Map<string, string>();
      for (const u of directory) byId.set(u.id, u.email);
      for (const p of profiles) {
        byId.set(p.userId, p.fullName ? `${p.fullName} · ${p.email}` : p.email);
      }
      setUsers([...byId.entries()].map(([id, label]) => ({ id, label })));
    });
  }, [session?.token, listEmployeeProfiles, listEmployeeDirectoryUsers]);

  useEffect(() => {
    if (!session?.token) return;
    void listOrgUnits({ limit: 200 })
      .then((res) =>
        setOrgUnits(
          res.data.map((u) => ({ id: u.id, code: u.code, name: u.name })),
        ),
      )
      .catch(() => undefined);
  }, [session?.token, listOrgUnits]);

  const tabStatus = (
    tab: PurchaseRequisitionTab,
  ): PurchaseRequisitionStatus | "" =>
    tab === PurchaseRequisitionTab.Drafts
      ? PurchaseRequisitionStatus.Draft
      : tab === PurchaseRequisitionTab.Approval
        ? PurchaseRequisitionStatus.PendingApproval
        : "";

  useEffect(() => {
    setStatus(tabStatus(activeTab));
    setDraftStatus(tabStatus(activeTab));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  function applySearch() {
    setQ(draftQ);
    setStatus(draftStatus);
    setOrgUnitId(draftOrgUnitId);
    setRequesterUserId(draftRequesterUserId);
    setCreatedByUserId(draftCreatedByUserId);
    setCreatedFrom(draftRange?.[0]?.format("YYYY-MM-DD") ?? "");
    setCreatedTo(draftRange?.[1]?.format("YYYY-MM-DD") ?? "");
    setPage(1);
  }

  function resetSearch() {
    setDraftQ("");
    setQ("");
    setDraftStatus(tabStatus(activeTab));
    setStatus(tabStatus(activeTab));
    setDraftOrgUnitId("");
    setOrgUnitId("");
    setDraftRequesterUserId("");
    setRequesterUserId("");
    setDraftCreatedByUserId("");
    setCreatedByUserId("");
    setDraftRange(null);
    setCreatedFrom("");
    setCreatedTo("");
    setPage(1);
  }

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await listPurchaseRequisitions({
        tenantId: session.tenantId ?? undefined,
        page,
        limit: pageSize,
        q: q.trim() || undefined,
        status: status || undefined,
        orgUnitId: orgUnitId || undefined,
        requesterUserId: requesterUserId || undefined,
        createdByUserId: createdByUserId || undefined,
        createdFrom: createdFrom || undefined,
        createdTo: createdTo || undefined,
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load PRs");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [
    session?.token,
    session?.tenantId,
    page,
    pageSize,
    q,
    status,
    orgUnitId,
    requesterUserId,
    createdByUserId,
    createdFrom,
    createdTo,
    listPurchaseRequisitions,
  ]);

  async function exportCsv(): Promise<void> {
    if (!session?.token) return;
    setExporting(true);
    setError(null);
    try {
      const res = await listPurchaseRequisitions({
        tenantId: session.tenantId ?? undefined,
        page: 1,
        limit: 500,
        q: q.trim() || undefined,
        status: status || undefined,
        orgUnitId: orgUnitId || undefined,
        requesterUserId: requesterUserId || undefined,
        createdByUserId: createdByUserId || undefined,
        createdFrom: createdFrom || undefined,
        createdTo: createdTo || undefined,
      });
      const csv = rowsToCsv(
        [
          "documentNumber",
          "status",
          "department",
          "requester",
          "creator",
          "totalAmount",
          "budgetStatus",
          "createdAt",
          "updatedAt",
        ],
        res.data.map((r) => [
          r.documentNumber,
          r.status,
          orgLabelById.get(r.orgUnitId ?? "") ?? r.orgUnitId ?? "",
          userLabelById.get(r.requestedByUserId ?? "") ??
            r.requestedByUserId ??
            "",
          userLabelById.get(r.createdByUserId) ?? r.createdByUserId,
          r.totalAmount,
          r.budgetStatus,
          r.createdAt,
          r.updatedAt,
        ]),
      );
      downloadTextFile(
        `purchase-requisitions-${new Date().toISOString().slice(0, 10)}.csv`,
        csv,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(false);
    }
  }

  useEffect(() => {
    void load();
  }, [load]);

  const summaryKpis = useMemo(
    () => [
      {
        title: t("pr.kpi.drafts"),
        value: rows.filter((r) => r.status === "draft").length,
        suffix: t("pr.kpi.onPage"),
      },
      {
        title: t("pr.kpi.awaiting"),
        value: rows.filter((r) => r.status === "pending_approval").length,
        suffix: t("pr.kpi.onPage"),
      },
      {
        title: t("pr.kpi.approved"),
        value: rows.filter((r) => r.status === "approved").length,
        suffix: t("pr.kpi.onPage"),
      },
      {
        title: t("pr.kpi.inList"),
        value: total,
        suffix: t("pr.kpi.matching"),
      },
    ],
    [rows, total, t],
  );

  const orgLabelById = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of orgUnits) map.set(u.id, `${u.code} — ${u.name}`);
    return map;
  }, [orgUnits]);

  const userLabelById = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of users) map.set(u.id, u.label);
    return map;
  }, [users]);

  const userLabel = (id?: string | null): string =>
    !id ? "—" : (userLabelById.get(id) ?? `#${id.slice(0, 8)}`);

  function copyPr(row: PurchaseRequisitionListItem): void {
    confirmDialog({
      title: t("pr.copyTitle"),
      content: `${t("pr.copyConfirmPrefix")} ${row.documentNumber}. ${t("pr.copyConfirmSuffix")}`,
      okText: t("pr.copy"),
      cancelText: t("common.cancel"),
      onOk: async () => {
        setCopyingId(row.id);
        setError(null);
        try {
          const created = await copyPurchaseRequisition(row.id);
          navigate(`/buyer/purchase-requisitions/${created.id}`);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Copy PR failed");
          setCopyingId(null);
        }
      },
    });
  }

  const columns: EnterpriseColumnsType<PurchaseRequisitionListItem> = [
    {
      title: t("pr.col.number"),
      dataIndex: "documentNumber",
      key: "documentNumber",
      render: (num, row) => (
        <Link to={`/buyer/purchase-requisitions/${row.id}`}>
          <strong>{num}</strong>
        </Link>
      ),
    },
    {
      title: t("employees.department"),
      dataIndex: "orgUnitId",
      key: "orgUnitId",
      width: 200,
      ellipsis: true,
      render: (v: string | null | undefined) =>
        v ? (orgLabelById.get(v) ?? `#${v.slice(0, 8)}`) : "—",
    },
    {
      title: t("pr.field.requester"),
      dataIndex: "requestedByUserId",
      key: "requestedByUserId",
      width: 200,
      ellipsis: true,
      render: (v: string | null | undefined) => userLabel(v),
    },
    {
      title: t("pr.col.creator"),
      dataIndex: "createdByUserId",
      key: "createdByUserId",
      width: 200,
      ellipsis: true,
      render: (v: string) => userLabel(v),
    },
    {
      title: t("pr.col.total"),
      dataIndex: "totalAmount",
      key: "totalAmount",
      align: "right",
      render: (v: string) => formatMoney(v, "VND", locale),
    },
    {
      title: t("pr.col.budget"),
      dataIndex: "budgetStatus",
      key: "budgetStatus",
      render: (s: string) => <StatusTag status={s} />,
    },
    {
      title: t("pr.col.status"),
      dataIndex: "status",
      key: "status",
      render: (s: string, row: PurchaseRequisitionListItem) => (
        <Space size={4}>
          <StatusTag status={s} />
          {row.cancellationApprovalStatus === "pending" ? (
            <SemanticTag tone="warning" size="compact">
              {t("prCancel.pendingTag")}
            </SemanticTag>
          ) : null}
        </Space>
      ),
    },
    {
      title: t("pr.col.updated"),
      dataIndex: "updatedAt",
      key: "updatedAt",
      render: (v: string) => formatDate(v, locale, true),
    },
    {
      title: t("common.actions"),
      key: "actions",
      width: 130,
      render: (_, row) => (
        <Button
          size="small"
          icon={<CopyOutlined />}
          loading={copyingId === row.id}
          disabled={copyingId != null}
          onClick={() => copyPr(row)}
        >
          {t("pr.copy")}
        </Button>
      ),
    },
  ];

  return (
    <ListWorkspace
      kicker={t("kicker.buyer")}
      title={t("pr.title")}
      description={t("pr.desc")}
      actions={
        <Space wrap>
          <Button loading={exporting} onClick={() => void exportCsv()}>
            {t("common.export")}
          </Button>
          <Link to="/buyer/purchase-requisitions/new">
            <Button type="primary">{t("pr.create")}</Button>
          </Link>
        </Space>
      }
      tabs={
        <Segmented
          value={activeTab}
          options={PR_TABS.map((tab) => ({
            value: tab.value,
            label: t(tab.labelKey),
          }))}
          onChange={(value) => {
            setActiveTab(value as PurchaseRequisitionTab);
            setPage(1);
          }}
        />
      }
      summary={summaryKpis.map((k) => (
        <SummaryChip
          key={k.title}
          label={`${k.title} · ${k.suffix}`}
          value={k.value}
        />
      ))}
      filters={
        <CollapsibleSearchPanel
          onSearch={applySearch}
          onReset={resetSearch}
          loading={loading}
        >
          <SearchFilterForm>
            <FilterField label={t("pr.search")}>
              <Input
                allowClear
                placeholder={t("pr.search")}
                value={draftQ}
                onChange={(e) => setDraftQ(e.target.value)}
              />
            </FilterField>
            <FilterField label={t("pr.col.status")}>
              <Select
                value={draftStatus}
                options={statusOptions}
                onChange={(value) =>
                  setDraftStatus(value as PurchaseRequisitionStatus | "")
                }
                aria-label={t("pr.col.status")}
              />
            </FilterField>
            <FilterField label={t("employees.department")}>
              <Select
                value={draftOrgUnitId || undefined}
                onChange={(value) => setDraftOrgUnitId(value ?? "")}
                placeholder={t("pr.filter.orgAll")}
                allowClear
                options={[
                  ...orgUnits.map((u) => ({
                    value: u.id,
                    label: `${u.code} — ${u.name}`,
                  })),
                ]}
              />
            </FilterField>
            <FilterField label={t("pr.field.requester")}>
              <Select
                showSearch
                optionFilterProp="label"
                value={draftRequesterUserId || undefined}
                onChange={(value) => setDraftRequesterUserId(value ?? "")}
                placeholder={t("pr.filter.all")}
                allowClear
                options={users.map((u) => ({ value: u.id, label: u.label }))}
              />
            </FilterField>
            <FilterField label={t("pr.col.creator")}>
              <Select
                showSearch
                optionFilterProp="label"
                value={draftCreatedByUserId || undefined}
                onChange={(value) => setDraftCreatedByUserId(value ?? "")}
                placeholder={t("pr.filter.all")}
                allowClear
                options={users.map((u) => ({ value: u.id, label: u.label }))}
              />
            </FilterField>
            <FilterField
              label={`${t("pr.filter.from")} – ${t("pr.filter.to")}`}
              wide
            >
              <DatePicker.RangePicker
                value={draftRange}
                onChange={(values) =>
                  setDraftRange(
                    values && values[0] && values[1]
                      ? [values[0], values[1]]
                      : null,
                  )
                }
                placeholder={[t("pr.filter.from"), t("pr.filter.to")]}
              />
            </FilterField>
          </SearchFilterForm>
        </CollapsibleSearchPanel>
      }
    >
      <Card variant="borderless">
        <TableToolbar onRefresh={() => void load()} refreshLoading={loading} />

        {error ? (
          <ErrorState
            message={error}
            onRetry={() => void load()}
            style={{ marginBottom: 16 }}
          />
        ) : null}

        <EnterpriseTable<PurchaseRequisitionListItem>
          tableId="buyer-purchase-requisitions"
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={rows}
          emptyText={t("pr.empty")}
          pagination={{
            current: page,
            pageSize,
            total,
            onChange: (p, size) => {
              setPage(p);
              setPageSize(size);
            },
          }}
        />
      </Card>
    </ListWorkspace>
  );
}
