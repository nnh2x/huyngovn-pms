import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Button,
  Card,
  Col,
  Empty,
  Progress,
  Row,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from "antd";
import {
  DownloadOutlined,
  ReloadOutlined,
  RetweetOutlined,
} from "@ant-design/icons";
import {
  useInformationSurveyApi,
  downloadInformationFile,
} from "../../../api/information-survey";
import {
  ComparisonMatrix,
  DemandConsolidationPanel,
} from "../../../components/information-survey/analytics-panels";
import { PageHeader } from "../../../components/ui/PageHeader";
import { FullScreenLoading } from "../../../components/ui/FullScreenLoading";
import { InformationStatusTag, requestTypeLabel } from "./shared";
import { useI18n } from "../../../i18n/LocaleProvider";
import type {
  ComparisonData,
  DemandConsolidation,
  InformationExportJob,
  InformationRequest,
} from "../../../types/information-survey";
import { formatDate } from "../../../utils/format";

export function InformationAnalyticsPage() {
  const { t } = useI18n();
  const api = useInformationSurveyApi();
  const [requests, setRequests] = useState<InformationRequest[]>([]);
  const [searchParams, setSearchParams] = useSearchParams();
  const [requestId, setRequestIdState] = useState<string | undefined>(
    () => searchParams.get("requestId") ?? undefined,
  );
  const requestIdRef = useRef<string | undefined>(requestId);
  const setRequestId = (
    action:
      string | undefined | ((cur: string | undefined) => string | undefined),
  ) => {
    const v =
      typeof action === "function"
        ? (action as (cur: string | undefined) => string | undefined)(
            requestIdRef.current,
          )
        : action;
    requestIdRef.current = v;
    setRequestIdState(v);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (v) next.set("requestId", v);
        else next.delete("requestId");
        return next;
      },
      { replace: true },
    );
  };
  const ANALYTICS_TAB_KEYS = ["comparison", "demand", "exports"] as const;
  const tabParam = searchParams.get("tab") ?? "comparison";
  const analyticsTab = (ANALYTICS_TAB_KEYS as readonly string[]).includes(
    tabParam,
  )
    ? tabParam
    : "comparison";
  const setAnalyticsTab = (k: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (k === "comparison") next.delete("tab");
      else next.set("tab", k);
      return next;
    });
  };
  const [comparison, setComparison] = useState<ComparisonData | null>(null);
  const [demand, setDemand] = useState<DemandConsolidation | null>(null);
  const [demandGroupBy, setDemandGroupBy] = useState("item");
  const [jobs, setJobs] = useState<InformationExportJob[]>([]);
  const [exportKind, setExportKind] = useState("all_responses");
  const [loading, setLoading] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadRequests = useCallback(async () => {
    try {
      const res = await api.listRequests({ page: 1, limit: 100 });
      setRequests(res.data);
      setRequestId(
        (cur) =>
          cur ??
          res.data.find((r) => r.status !== "draft")?.id ??
          res.data[0]?.id,
      );
    } catch {
      setRequests([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadJobs = useCallback(async () => {
    try {
      const res = await api.listExportJobs({ page: 1, limit: 20, requestId });
      setJobs(res.data);
    } catch {
      /* keep previous */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestId]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);
  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  useEffect(() => {
    if (pollRef.current) clearInterval(pollRef.current);
    const active = jobs.some(
      (j) => j.status === "queued" || j.status === "processing",
    );
    if (!active) return;
    pollRef.current = setInterval(() => {
      void loadJobs();
    }, 3000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [jobs, loadJobs]);

  const loadRequestAnalytics = useCallback(async () => {
    if (!requestId) return;
    setLoading(true);
    try {
      const [comp, dem] = await Promise.all([
        api.getComparison({ id: requestId }).catch(() => null),
        api
          .getDemandConsolidation({ id: requestId, groupBy: demandGroupBy })
          .catch(() => null),
      ]);
      setComparison(comp);
      setDemand(dem);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestId, demandGroupBy]);

  useEffect(() => {
    void loadRequestAnalytics();
  }, [loadRequestAnalytics]);

  const createJob = async () => {
    if (!requestId) return;
    try {
      const job = await api.createExportJob({
        id: requestId,
        kind: exportKind,
      });
      message.success(
        `Export job queued (${job.id.slice(0, 8)}) — you can leave this page; progress shows here.`,
      );
      void loadJobs();
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Failed to create export job",
      );
    }
  };

  const selected = requests.find((r) => r.id === requestId);

  return (
    <div>
      <PageHeader
        title={t("infoSurvey.analytics.title")}
        description={t("infoSurvey.analytics.desc")}
        actions={
          <Button
            icon={<ReloadOutlined />}
            onClick={() => {
              void loadRequests();
              void loadRequestAnalytics();
              void loadJobs();
            }}
          >
            {t("common.refresh")}
          </Button>
        }
      />
      <Space wrap style={{ marginBottom: 12 }}>
        <Select
          style={{ width: 420 }}
          placeholder={t("infoSurvey.analytics.selectRequest")}
          value={requestId}
          options={requests.map((r) => ({
            value: r.id,
            label: `${r.requestCode} — ${r.title}`,
          }))}
          onChange={setRequestId}
          notFoundContent={t("infoSurvey.analytics.noRequests")}
        />
        {selected ? (
          <Tag>{requestTypeLabel(t, selected.requestType)}</Tag>
        ) : null}
        {selected ? <InformationStatusTag status={selected.status} /> : null}
        {selected?.requestType === "demand_survey" ? (
          <Select
            value={demandGroupBy}
            onChange={setDemandGroupBy}
            style={{ width: 210 }}
            options={[
              { value: "item", label: t("infoSurvey.analytics.groupItem") },
              {
                value: "category",
                label: t("infoSurvey.analytics.groupCategory"),
              },
              {
                value: "department",
                label: t("infoSurvey.analytics.groupDepartment"),
              },
              {
                value: "costCenter",
                label: t("infoSurvey.analytics.groupCostCenter"),
              },
              { value: "period", label: t("infoSurvey.analytics.groupPeriod") },
              {
                value: "priority",
                label: t("infoSurvey.analytics.groupPriority"),
              },
            ]}
          />
        ) : null}
      </Space>

      {selected ? (
        <Card size="small" style={{ marginBottom: 12 }}>
          <Row gutter={[16, 12]}>
            <Col xs={24} sm={12} lg={6}>
              <Typography.Text
                type="secondary"
                style={{ display: "block", fontSize: 12 }}
              >
                {t("infoSurvey.overview.totalAssignments")}
              </Typography.Text>
              <Typography.Text
                strong
                style={{ display: "block", marginTop: 4 }}
              >
                {selected.assignmentCount ?? 0}
              </Typography.Text>
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <Typography.Text
                type="secondary"
                style={{ display: "block", fontSize: 12 }}
              >
                {t("infoSurvey.overview.submittedResponses")}
              </Typography.Text>
              <Typography.Text
                strong
                style={{ display: "block", marginTop: 4 }}
              >
                {selected.submittedCount ?? 0} / {selected.assignmentCount ?? 0}{" "}
                ({selected.responseRate ?? 0}%)
              </Typography.Text>
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <Typography.Text
                type="secondary"
                style={{ display: "block", fontSize: 12 }}
              >
                {t("infoSurvey.overview.responseRate")}
              </Typography.Text>
              <Progress
                percent={selected.responseRate ?? 0}
                showInfo={false}
                style={{ marginTop: 8, marginBottom: 0 }}
              />
            </Col>
            <Col xs={24} sm={12} lg={6}>
              <Typography.Text
                type="secondary"
                style={{ display: "block", fontSize: 12 }}
              >
                {t("infoSurvey.requests.dueDate")}
              </Typography.Text>
              <Typography.Text
                strong
                style={{ display: "block", marginTop: 4 }}
              >
                {selected.dueDate ? formatDate(selected.dueDate) : "—"}
                {selected.isOverdue ? (
                  <Tag color="red" style={{ marginLeft: 6 }}>
                    {t("status.overdue")}
                  </Tag>
                ) : null}
              </Typography.Text>
            </Col>
          </Row>
        </Card>
      ) : null}
      <FullScreenLoading active={loading && !!requestId} />
      {requestId ? (
        <Tabs
          activeKey={
            analyticsTab === "demand" &&
            selected?.requestType !== "demand_survey"
              ? "comparison"
              : analyticsTab
          }
          onChange={setAnalyticsTab}
          items={[
            {
              key: "comparison",
              label: t("infoSurvey.analytics.tabComparison"),
              children: comparison ? (
                <ComparisonMatrix data={comparison} />
              ) : (
                <Empty description={t("infoSurvey.analytics.noComparison")} />
              ),
            },
            ...(selected?.requestType === "demand_survey"
              ? [
                  {
                    key: "demand",
                    label: t("infoSurvey.analytics.tabDemand"),
                    children: demand ? (
                      <DemandConsolidationPanel data={demand} />
                    ) : (
                      <Empty description={t("infoSurvey.analytics.noDemand")} />
                    ),
                  },
                ]
              : []),
            {
              key: "exports",
              label: t("infoSurvey.analytics.tabExports"),
              children: (
                <Space
                  direction="vertical"
                  style={{ width: "100%" }}
                  size="middle"
                >
                  <Card
                    size="small"
                    title={t("infoSurvey.analytics.createExport")}
                  >
                    <Space wrap>
                      <Select
                        value={exportKind}
                        onChange={setExportKind}
                        style={{ width: 260 }}
                        options={[
                          {
                            value: "all_responses",
                            label: t("infoSurvey.analytics.kindAll"),
                          },
                          {
                            value: "comparison",
                            label: t("infoSurvey.analytics.kindComparison"),
                          },
                          {
                            value: "demand",
                            label: t("infoSurvey.analytics.kindDemand"),
                          },
                          {
                            value: "summary",
                            label: t("infoSurvey.analytics.kindSummary"),
                          },
                          {
                            value: "attachments",
                            label: t("infoSurvey.analytics.kindAttachments"),
                          },
                        ]}
                      />
                      <Button type="primary" onClick={() => void createJob()}>
                        {t("infoSurvey.analytics.queueExport")}
                      </Button>
                      <Button
                        icon={<DownloadOutlined />}
                        onClick={async () => {
                          const name =
                            exportKind === "attachments"
                              ? `${selected?.requestCode}-attachments.zip`
                              : `${selected?.requestCode}-${exportKind}.xlsx`;
                          await downloadInformationFile(
                            `/information-survey/requests/${requestId}/export?kind=${exportKind}`,
                            name,
                          );
                        }}
                      >
                        {t("infoSurvey.analytics.downloadSync")}
                      </Button>
                    </Space>
                    <Typography.Text
                      type="secondary"
                      style={{ display: "block", marginTop: 8 }}
                    >
                      {t("infoSurvey.analytics.exportHint")}
                    </Typography.Text>
                  </Card>
                  <Table<InformationExportJob>
                    size="small"
                    rowKey="id"
                    dataSource={jobs}
                    pagination={false}
                    columns={[
                      {
                        title: t("infoSurvey.analytics.typeCol"),
                        dataIndex: "jobType",
                        render: (v: string) => v.replaceAll("_", " "),
                      },
                      {
                        title: t("infoSurvey.analytics.statusCol"),
                        dataIndex: "status",
                        key: "status",
                        render: (v: string) => (
                          <Tag
                            color={
                              v === "completed"
                                ? "green"
                                : v === "failed"
                                  ? "red"
                                  : "blue"
                            }
                          >
                            {v}
                          </Tag>
                        ),
                      },
                      {
                        title: t("infoSurvey.analytics.progressCol"),
                        key: "progress",
                        width: 180,
                        render: (_x, r) => (
                          <Progress
                            percent={r.progress}
                            size="small"
                            status={
                              r.status === "failed" ? "exception" : undefined
                            }
                          />
                        ),
                      },
                      {
                        title: t("infoSurvey.analytics.recordsCol"),
                        key: "records",
                        width: 150,
                        render: (_x, r) =>
                          `${r.processedRecords}/${r.totalRecords} · ✓ ${r.successCount} · ✗ ${r.failedCount}`,
                      },
                      {
                        title: t("infoSurvey.analytics.errorCol"),
                        dataIndex: "errorMessage",
                        key: "error",
                        render: (v: string | null) =>
                          v ? (
                            <Typography.Text type="danger">{v}</Typography.Text>
                          ) : (
                            "—"
                          ),
                      },
                      {
                        title: t("infoSurvey.analytics.createdCol"),
                        dataIndex: "createdAt",
                        key: "created",
                        render: (v: string) => formatDate(v),
                      },
                      {
                        title: t("infoSurvey.analytics.actionsCol"),
                        key: "actions",
                        render: (_x, r) => (
                          <Space size={4}>
                            <Button
                              icon={<DownloadOutlined />}
                              disabled={r.status !== "completed"}
                              onClick={() =>
                                void downloadInformationFile(
                                  `/information-survey/exports/${r.id}/download`,
                                  r.resultFileName ?? "export.xlsx",
                                )
                              }
                            >
                              {t("infoSurvey.analytics.download")}
                            </Button>
                            {r.status === "failed" ? (
                              <Button
                                icon={<RetweetOutlined />}
                                onClick={async () => {
                                  try {
                                    await api.retryExportJob(r.id);
                                    message.success("Export re-queued");
                                    void loadJobs();
                                  } catch (err) {
                                    message.error(
                                      err instanceof Error
                                        ? err.message
                                        : "Retry failed",
                                    );
                                  }
                                }}
                              >
                                {t("infoSurvey.analytics.retry")}
                              </Button>
                            ) : null}
                          </Space>
                        ),
                      },
                    ]}
                    locale={{ emptyText: t("infoSurvey.analytics.noJobs") }}
                  />
                </Space>
              ),
            },
          ]}
        />
      ) : (
        <Empty description={t("infoSurvey.analytics.emptyFirst")} />
      )}
    </div>
  );
}
