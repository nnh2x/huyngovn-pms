import { useCallback, useEffect, useState } from "react";
import {
  Button,
  Card,
  Col,
  DatePicker,
  Empty,
  Row,
  Select,
  Space,
  Table,
  Typography,
} from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { useInformationSurveyApi } from "../../../api/information-survey";
import { MetricCard } from "../../../components/ui/MetricCard";
import { PageHeader } from "../../../components/ui/PageHeader";
import { useI18n } from "../../../i18n/LocaleProvider";
import { requestTypeLabel } from "./shared";
import type { InformationOverview } from "../../../types/information-survey";
import { REQUEST_TYPE_LABELS } from "./shared";

export function InformationSurveyOverviewPage() {
  const { t } = useI18n();
  const api = useInformationSurveyApi();
  const [type, setType] = useState("");
  const [range, setRange] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null);
  const [data, setData] = useState<InformationOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getOverview({
        requestType: type || undefined,
        from: range?.[0]?.format("YYYY-MM-DD"),
        to: range?.[1]?.format("YYYY-MM-DD"),
      });
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("infoSurvey.overview.loadFailed"),
      );
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, range]);

  useEffect(() => {
    void load();
  }, [load]);

  const breakdown = (
    rows: Array<{ key: string; assignments: number; submitted: number }>,
  ) =>
    rows.map((r) => {
      const label = r.key.includes(":")
        ? r.key.slice(r.key.indexOf(":") + 1)
        : r.key;
      return { ...r, label: label || r.key };
    });

  return (
    <div>
      <PageHeader
        title={t("infoSurvey.overview.title")}
        description={t("infoSurvey.overview.desc")}
        actions={
          <Button
            icon={<ReloadOutlined />}
            loading={loading}
            onClick={() => void load()}
          >
            {t("common.refresh")}
          </Button>
        }
      />
      <Space wrap style={{ marginBottom: 16 }}>
        <Select
          style={{ width: 220 }}
          allowClear
          placeholder={t("infoSurvey.overview.allTypes")}
          value={type || undefined}
          onChange={(v) => setType(v ?? "")}
          options={Object.entries(REQUEST_TYPE_LABELS).map(
            ([value, label]) => ({ value, label: t(label) }),
          )}
        />
        <DatePicker.RangePicker
          value={range}
          onChange={(v) => setRange(v as [dayjs.Dayjs, dayjs.Dayjs] | null)}
        />
      </Space>
      {error ? <Typography.Text type="danger">{error}</Typography.Text> : null}
      {data ? (
        <>
          <Row gutter={[12, 12]}>
            <Col xs={12} md={6}>
              <MetricCard
                label={t("infoSurvey.overview.totalTemplates")}
                value={String(data.totalTemplates)}
              />
            </Col>
            <Col xs={12} md={6}>
              <MetricCard
                label={t("infoSurvey.overview.activeRequests")}
                value={String(data.activeRequests)}
                tone="primary"
              />
            </Col>
            <Col xs={12} md={6}>
              <MetricCard
                label={t("infoSurvey.overview.activeSurveys")}
                value={String(data.activeSurveys)}
                tone="success"
              />
            </Col>
            <Col xs={12} md={6}>
              <MetricCard
                label={t("infoSurvey.overview.completedRequests")}
                value={String(data.completedRequests)}
              />
            </Col>
            <Col xs={12} md={6}>
              <MetricCard
                label={t("infoSurvey.overview.totalAssignments")}
                value={String(data.totalAssignments)}
              />
            </Col>
            <Col xs={12} md={6}>
              <MetricCard
                label={t("infoSurvey.overview.pendingResponses")}
                value={String(data.pendingResponses)}
                tone="warning"
              />
            </Col>
            <Col xs={12} md={6}>
              <MetricCard
                label={t("infoSurvey.overview.submittedResponses")}
                value={String(data.submittedResponses)}
                tone="success"
              />
            </Col>
            <Col xs={12} md={6}>
              <MetricCard
                label={t("infoSurvey.overview.overdueResponses")}
                value={String(data.overdueResponses)}
                tone="danger"
              />
            </Col>
            <Col xs={12} md={6}>
              <MetricCard
                label={t("infoSurvey.overview.responseRate")}
                value={`${data.responseRate}%`}
                hint={t("infoSurvey.overview.responseRateHint")}
              />
            </Col>
            <Col xs={12} md={6}>
              <MetricCard
                label={t("infoSurvey.overview.avgCompletion")}
                value={
                  data.averageCompletionTimeHours != null
                    ? `${data.averageCompletionTimeHours} h`
                    : "—"
                }
                hint={t("infoSurvey.overview.avgCompletionHint")}
              />
            </Col>
          </Row>
          <Row gutter={[12, 12]} style={{ marginTop: 12 }}>
            <Col xs={24} lg={8}>
              <Card title={t("infoSurvey.overview.byType")} size="small">
                {data.requestsByType.length ? (
                  <Table
                    size="small"
                    pagination={false}
                    rowKey="type"
                    dataSource={data.requestsByType}
                    columns={[
                      {
                        title: t("infoSurvey.templates.type"),
                        dataIndex: "type",
                        render: (v: string) => requestTypeLabel(t, v),
                      },
                      {
                        title: t("infoSurvey.templates.requests"),
                        dataIndex: "requests",
                      },
                      {
                        title: t("infoSurvey.overview.totalAssignments"),
                        dataIndex: "assignments",
                      },
                      {
                        title: t("infoSurvey.overview.submittedResponses"),
                        dataIndex: "submitted",
                      },
                    ]}
                  />
                ) : (
                  <Empty description={t("infoSurvey.overview.noScopeData")} />
                )}
              </Card>
            </Col>
            <Col xs={24} lg={8}>
              <Card title={t("infoSurvey.overview.byDepartment")} size="small">
                {data.responsesByDepartment.length ? (
                  <Table
                    size="small"
                    pagination={false}
                    rowKey="key"
                    dataSource={breakdown(data.responsesByDepartment)}
                    columns={[
                      {
                        title: t("infoSurvey.panel.departmentCol"),
                        dataIndex: "label",
                      },
                      {
                        title: t("infoSurvey.overview.totalAssignments"),
                        dataIndex: "assignments",
                      },
                      {
                        title: t("infoSurvey.overview.submittedResponses"),
                        dataIndex: "submitted",
                      },
                    ]}
                  />
                ) : (
                  <Empty
                    description={t("infoSurvey.overview.noDeptResponses")}
                  />
                )}
              </Card>
            </Col>
            <Col xs={24} lg={8}>
              <Card title={t("infoSurvey.overview.bySupplier")} size="small">
                {data.responsesBySupplier.length ? (
                  <Table
                    size="small"
                    pagination={false}
                    rowKey="key"
                    dataSource={breakdown(data.responsesBySupplier)}
                    columns={[
                      {
                        title: t("infoSurvey.create.suppliers"),
                        dataIndex: "label",
                      },
                      { title: "Assignments", dataIndex: "assignments" },
                      { title: "Submitted", dataIndex: "submitted" },
                    ]}
                  />
                ) : (
                  <Empty
                    description={t("infoSurvey.overview.noSupplierResponses")}
                  />
                )}
              </Card>
            </Col>
          </Row>
        </>
      ) : null}
    </div>
  );
}
