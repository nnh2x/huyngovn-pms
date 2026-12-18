import { useCallback, useEffect, useState } from "react";
import { Button, Card, Input, Progress, Space, Tabs, Tag } from "antd";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useInformationSurveyApi } from "../../../api/information-survey";
import { ListWorkspace } from "../../../components/layout/workspaces";
import {
  CollapsibleSearchPanel,
  FilterField,
  SearchFilterForm,
} from "../../../components/ui/CollapsibleSearchPanel";
import {
  EnterpriseTable,
  type EnterpriseColumnsType,
} from "../../../components/ui/EnterpriseTable";
import { useI18n } from "../../../i18n/LocaleProvider";
import type { InformationAssignment } from "../../../types/information-survey";
import { formatDate } from "../../../utils/format";
import { InformationStatusTag, requestTypeLabel } from "./shared";

const GROUPS = [
  { key: "all", labelKey: "infoSurvey.my.tabAll" },
  { key: "pending", labelKey: "infoSurvey.my.tabPending" },
  { key: "in_progress", labelKey: "infoSurvey.my.tabInProgress" },
  { key: "submitted", labelKey: "infoSurvey.my.tabSubmitted" },
  { key: "revision_required", labelKey: "infoSurvey.my.tabRevision" },
  { key: "completed", labelKey: "infoSurvey.my.tabCompleted" },
  { key: "overdue", labelKey: "infoSurvey.my.tabOverdue" },
] as const;

type GroupKey = (typeof GROUPS)[number]["key"];

export function InformationMyAssignmentsPage() {
  const { t } = useI18n();
  const api = useInformationSurveyApi();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const isSupplier = location.pathname.startsWith("/supplier");
  // Each group tab has its own URL (?group=pending …) so links are
  // shareable and refresh/back restore the tab the user was on.
  const groupParam = searchParams.get("group") ?? "all";
  const group: GroupKey = (
    GROUPS.some((g) => g.key === groupParam) ? groupParam : "all"
  ) as GroupKey;
  const [rows, setRows] = useState<InformationAssignment[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  // Draft vs applied keyword (standard CollapsibleSearchPanel pattern).
  const [search, setSearch] = useState("");
  const [draftSearch, setDraftSearch] = useState("");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, c] = await Promise.all([
        api.listMyAssignments({
          page,
          limit: pageSize,
          group,
          search: search.trim() || undefined,
        }),
        api.getMyAssignmentCounts(),
      ]);
      setRows(res.data);
      setTotal(res.meta.total);
      setCounts(c);
    } catch {
      setRows([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, group, search]);

  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    setPage(1);
  }, [group]);

  const applySearch = () => {
    setSearch(draftSearch);
    setPage(1);
  };

  const resetSearch = () => {
    setDraftSearch("");
    setSearch("");
    setPage(1);
  };

  const respondPath = (id: string) =>
    isSupplier
      ? `/supplier/information-survey/${id}/respond`
      : `/buyer/information-survey/my-assignments/${id}/respond`;

  const groupCount = (key: string) => {
    switch (key) {
      case "pending":
        return counts.pending ?? 0;
      case "in_progress":
        return counts.inProgress ?? 0;
      case "submitted":
        return counts.submitted ?? 0;
      case "revision_required":
        return counts.revisionRequired ?? 0;
      case "completed":
        return counts.completed ?? 0;
      case "overdue":
        return counts.overdue ?? 0;
      default:
        return undefined;
    }
  };

  const columns: EnterpriseColumnsType<InformationAssignment> = [
    {
      title: t("infoSurvey.my.code"),
      dataIndex: "requestCode",
      key: "code",
      width: 140,
      render: (v: string | null) => (
        <span style={{ whiteSpace: "nowrap", fontWeight: 500 }}>
          {v ?? "—"}
        </span>
      ),
    },
    {
      title: t("infoSurvey.my.titleCol"),
      dataIndex: "requestTitle",
      key: "title",
      ellipsis: true,
      render: (v: string | null, r) => (
        <a onClick={() => navigate(respondPath(r.id))}>{v ?? "—"}</a>
      ),
    },
    {
      title: t("infoSurvey.my.typeCol"),
      dataIndex: "requestType",
      key: "type",
      width: 170,
      render: (v: string | null) => requestTypeLabel(t, v),
    },
    {
      title: t("infoSurvey.my.relatedItem"),
      dataIndex: "itemLabel",
      key: "item",
      width: 190,
      ellipsis: true,
      render: (v: string | null) => v ?? "—",
    },
    {
      title: t("infoSurvey.my.relatedSupplier"),
      dataIndex: "supplierLabel",
      key: "supplier",
      width: 180,
      ellipsis: true,
      render: (v: string | null) => v ?? "—",
    },
    {
      title: t("infoSurvey.my.dueDate"),
      dataIndex: "dueDate",
      key: "due",
      width: 150,
      render: (v: string | null, r) => (
        <Space size={4} style={{ whiteSpace: "nowrap" }}>
          <span>{v ? formatDate(v) : "—"}</span>
          {r.isOverdue ? <Tag color="red">{t("status.overdue")}</Tag> : null}
        </Space>
      ),
    },
    {
      title: t("infoSurvey.my.progress"),
      dataIndex: "progress",
      key: "progress",
      width: 150,
      render: (v: number, r) => (
        <Progress
          percent={
            r.responseStatus === "submitted" ||
            r.status === "accepted" ||
            r.status === "rejected"
              ? 100
              : (v ?? 0)
          }
          size="small"
        />
      ),
    },
    {
      title: t("infoSurvey.my.statusCol"),
      key: "status",
      width: 160,
      render: (_x, r) => (
        <InformationStatusTag status={r.isOverdue ? "overdue" : r.status} />
      ),
    },
    {
      title: t("infoSurvey.my.actionCol"),
      key: "action",
      width: 140,
      fixed: "right",
      render: (_x, r) => {
        const editable = ["pending", "draft", "revision_required"].includes(
          r.status,
        );
        return (
          <Button
            type="primary"
            size="small"
            onClick={() => navigate(respondPath(r.id))}
          >
            {r.status === "draft"
              ? t("infoSurvey.my.resume")
              : editable
                ? r.status === "revision_required"
                  ? t("infoSurvey.my.revise")
                  : t("infoSurvey.my.respond")
                : t("infoSurvey.my.view")}
          </Button>
        );
      },
    },
  ];
  return (
    <ListWorkspace
      title={t("infoSurvey.my.title")}
      description={
        isSupplier
          ? t("infoSurvey.my.supplierDesc")
          : t("infoSurvey.my.buyerDesc")
      }
      tabs={
        <Tabs
          activeKey={group}
          onChange={(k) => {
            setSearchParams((prev) => {
              const next = new URLSearchParams(prev);
              if (k === "all") next.delete("group");
              else next.set("group", k);
              return next;
            });
          }}
          items={GROUPS.map((g) => ({
            key: g.key,
            label: (
              <span>
                {t(g.labelKey)}
                {groupCount(g.key) ? (
                  <Tag color="blue" style={{ marginLeft: 6 }}>
                    {groupCount(g.key)}
                  </Tag>
                ) : null}
              </span>
            ),
          }))}
        />
      }
      filters={
        <CollapsibleSearchPanel
          onSearch={applySearch}
          onReset={resetSearch}
          loading={loading}
        >
          <SearchFilterForm>
            <FilterField label={t("infoSurvey.my.searchPh")}>
              <Input
                allowClear
                placeholder={t("infoSurvey.my.searchPh")}
                value={draftSearch}
                onChange={(e) => setDraftSearch(e.target.value)}
              />
            </FilterField>
          </SearchFilterForm>
        </CollapsibleSearchPanel>
      }
    >
      <Card>
        <EnterpriseTable<InformationAssignment>
          tableId={
            isSupplier ? "supplier-my-assignments" : "buyer-my-assignments"
          }
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={rows}
          emptyText={t("infoSurvey.my.empty")}
          pagination={{
            current: page,
            pageSize,
            total,
            onChange: (p, ps) => {
              setPage(p);
              setPageSize(ps);
            },
          }}
        />
      </Card>
    </ListWorkspace>
  );
}
