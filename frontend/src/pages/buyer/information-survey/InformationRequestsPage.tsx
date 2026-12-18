import { useCallback, useEffect, useState } from "react";
import {
  Button,
  Card,
  Input,
  Progress,
  Select,
  Space,
  Tag,
  Typography,
} from "antd";
import { PlusOutlined, ReloadOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { useInformationSurveyApi } from "../../../api/information-survey";
import {
  ListWorkspace,
  SummaryChip,
} from "../../../components/layout/workspaces";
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
import type { MessageKey } from "../../../i18n/messages";
import type {
  InformationOverview,
  InformationRequest,
} from "../../../types/information-survey";
import { formatDate } from "../../../utils/format";
import {
  InformationStatusTag,
  REQUEST_TYPE_LABELS,
  requestTypeLabel,
} from "./shared";

const SURVEY_TYPES = [
  "demand_survey",
  "market_survey",
  "supplier_assessment",
  "general_survey",
];

const PRIORITY_COLORS: Record<string, string> = {
  urgent: "red",
  high: "orange",
  normal: "blue",
  low: "default",
};

export function InformationRequestsPage({
  kind,
}: {
  kind: "requests" | "surveys";
}) {
  const { t } = useI18n();
  const api = useInformationSurveyApi();
  const navigate = useNavigate();
  const [rows, setRows] = useState<InformationRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [overview, setOverview] = useState<InformationOverview | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  // Draft filter values — applied to the query only via Tìm kiếm / Đặt lại
  // (same pattern as the other list screens, e.g. Purchase Requisitions).
  const [search, setSearch] = useState("");
  const [draftSearch, setDraftSearch] = useState("");
  const [status, setStatus] = useState("");
  const [draftStatus, setDraftStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [draftPriority, setDraftPriority] = useState("");
  const [type, setType] = useState("");
  const [draftType, setDraftType] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const requestType =
        type ||
        (kind === "requests" ? "information_request" : SURVEY_TYPES.join(","));
      const [res, ov] = await Promise.all([
        api.listRequests({
          page,
          limit: pageSize,
          search: search.trim() || undefined,
          status: status || undefined,
          priority: priority || undefined,
          requestType,
        }),
        api.getOverview({}).catch(() => null),
      ]);
      setRows(res.data);
      setTotal(res.meta.total);
      setOverview(ov);
    } catch {
      setRows([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, search, status, priority, type, kind]);

  useEffect(() => {
    void load();
  }, [load]);

  const applySearch = () => {
    setSearch(draftSearch);
    setStatus(draftStatus);
    setPriority(draftPriority);
    setType(draftType);
    setPage(1);
  };

  const resetSearch = () => {
    setDraftSearch("");
    setSearch("");
    setDraftStatus("");
    setStatus("");
    setDraftPriority("");
    setPriority("");
    setDraftType("");
    setType("");
    setPage(1);
  };

  const title =
    kind === "requests"
      ? t("infoSurvey.requests.title")
      : t("infoSurvey.surveys.title");
  const createPath =
    kind === "requests"
      ? "/buyer/information-survey/requests/new"
      : "/buyer/information-survey/surveys/new";
  const activeCount = overview
    ? kind === "requests"
      ? overview.activeRequests
      : overview.activeSurveys
    : null;

  const columns: EnterpriseColumnsType<InformationRequest> = [
    {
      title: t("infoSurvey.requests.code"),
      dataIndex: "requestCode",
      key: "code",
      width: 150,
      render: (v: string) => (
        <span style={{ whiteSpace: "nowrap", fontWeight: 500 }}>{v}</span>
      ),
    },
    {
      title: t("infoSurvey.requests.titleCol"),
      dataIndex: "title",
      key: "title",
      ellipsis: true,
      render: (v: string, r) => (
        <a
          onClick={() => navigate(`/buyer/information-survey/requests/${r.id}`)}
        >
          {v}
        </a>
      ),
    },
    {
      title: t("infoSurvey.requests.typeCol"),
      dataIndex: "requestType",
      key: "type",
      width: 180,
      render: (v: string) => requestTypeLabel(t, v),
    },
    {
      title: t("infoSurvey.requests.responses"),
      key: "progress",
      width: 190,
      render: (_v, r) => (
        <Space size={8} style={{ whiteSpace: "nowrap" }}>
          <Progress
            percent={r.responseRate ?? 0}
            size="small"
            showInfo={false}
            style={{ width: 80, margin: 0 }}
          />
          <Typography.Text type="secondary">
            {r.responseRate ?? 0}% · {r.submittedCount ?? 0}/
            {r.assignmentCount ?? 0}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: t("infoSurvey.requests.allPriorities"),
      dataIndex: "priority",
      key: "priority",
      width: 140,
      render: (v: string) => (
        <Tag
          color={PRIORITY_COLORS[v] ?? "default"}
          style={{ whiteSpace: "nowrap" }}
        >
          {t(`infoSurvey.priority.${v}` as MessageKey)}
        </Tag>
      ),
    },
    {
      title: t("infoSurvey.requests.dueDate"),
      dataIndex: "dueDate",
      key: "due",
      width: 150,
      render: (v: string | null, r) => (
        <Space size={4} style={{ whiteSpace: "nowrap" }}>
          <span>{v ? formatDate(v) : "—"}</span>
          {r.isOverdue ? (
            <Tag color="red">{t("infoSurvey.requests.overdueWord")}</Tag>
          ) : null}
        </Space>
      ),
    },
    {
      title: t("infoSurvey.requests.allStatuses"),
      dataIndex: "status",
      key: "status",
      width: 160,
      render: (v: string) => <InformationStatusTag status={v} />,
    },
    {
      title: t("infoSurvey.requests.updated"),
      dataIndex: "updatedAt",
      key: "updated",
      width: 130,
      render: (v: string) => (
        <span style={{ whiteSpace: "nowrap" }}>{formatDate(v)}</span>
      ),
    },
  ];

  return (
    <ListWorkspace
      title={title}
      description={
        kind === "requests"
          ? t("infoSurvey.requests.desc")
          : t("infoSurvey.surveys.desc")
      }
      actions={
        <Space>
          <Button icon={<ReloadOutlined />} onClick={() => void load()}>
            {t("common.refresh")}
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => navigate(createPath)}
          >
            {kind === "requests"
              ? t("infoSurvey.requests.new")
              : t("infoSurvey.surveys.new")}
          </Button>
        </Space>
      }
      summary={
        <Space wrap size={8}>
          <SummaryChip
            label={t("infoSurvey.requests.summaryTotal")}
            value={total}
          />
          {activeCount != null ? (
            <SummaryChip
              label={
                kind === "requests"
                  ? t("infoSurvey.overview.activeRequests")
                  : t("infoSurvey.overview.activeSurveys")
              }
              value={activeCount}
            />
          ) : null}
          {overview ? (
            <SummaryChip
              label={t("infoSurvey.overview.overdueResponses")}
              value={overview.overdueResponses}
            />
          ) : null}
        </Space>
      }
      filters={
        <CollapsibleSearchPanel
          onSearch={applySearch}
          onReset={resetSearch}
          loading={loading}
        >
          <SearchFilterForm>
            <FilterField label={t("infoSurvey.requests.searchPh")}>
              <Input
                allowClear
                placeholder={t("infoSurvey.requests.searchPh")}
                value={draftSearch}
                onChange={(e) => setDraftSearch(e.target.value)}
              />
            </FilterField>
            <FilterField label={t("infoSurvey.requests.allStatuses")}>
              <Select
                allowClear
                placeholder={t("infoSurvey.requests.allStatuses")}
                value={draftStatus || undefined}
                onChange={(v) => setDraftStatus(v ?? "")}
                options={[
                  "draft",
                  "open",
                  "in_progress",
                  "under_review",
                  "completed",
                  "closed",
                  "cancelled",
                ].map((v) => ({ value: v, label: t(`status.${v}` as never) }))}
              />
            </FilterField>
            <FilterField label={t("infoSurvey.requests.allPriorities")}>
              <Select
                allowClear
                placeholder={t("infoSurvey.requests.allPriorities")}
                value={draftPriority || undefined}
                onChange={(v) => setDraftPriority(v ?? "")}
                options={["low", "normal", "high", "urgent"].map((v) => ({
                  value: v,
                  label: t(`infoSurvey.priority.${v}` as never),
                }))}
              />
            </FilterField>
            {kind === "surveys" ? (
              <FilterField label={t("infoSurvey.requests.allSurveyTypes")}>
                <Select
                  allowClear
                  placeholder={t("infoSurvey.requests.allSurveyTypes")}
                  value={draftType || undefined}
                  onChange={(v) => setDraftType(v ?? "")}
                  options={SURVEY_TYPES.map((v) => ({
                    value: v,
                    label: t(REQUEST_TYPE_LABELS[v]),
                  }))}
                />
              </FilterField>
            ) : null}
          </SearchFilterForm>
        </CollapsibleSearchPanel>
      }
    >
      <Card>
        <EnterpriseTable<InformationRequest>
          tableId={
            kind === "requests" ? "information-requests" : "information-surveys"
          }
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={rows}
          emptyText={
            kind === "requests"
              ? t("infoSurvey.requests.empty")
              : t("infoSurvey.surveys.empty")
          }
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
