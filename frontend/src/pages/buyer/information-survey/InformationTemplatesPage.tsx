import { useCallback, useEffect, useState } from "react";
import {
  Button,
  Card,
  Input,
  Modal,
  Select,
  Space,
  Typography,
  message,
} from "antd";
import {
  CopyOutlined,
  EyeOutlined,
  PlusOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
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
import type { InformationTemplate } from "../../../types/information-survey";
import { formatDate } from "../../../utils/format";
import {
  InformationStatusTag,
  REQUEST_TYPE_LABELS,
  requestTypeLabel,
} from "./shared";

export function InformationTemplatesPage() {
  const { t } = useI18n();
  const api = useInformationSurveyApi();
  const navigate = useNavigate();
  const [rows, setRows] = useState<InformationTemplate[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  // Draft filter values — applied only via Tìm kiếm / Đặt lại (standard list pattern).
  const [search, setSearch] = useState("");
  const [draftSearch, setDraftSearch] = useState("");
  const [status, setStatus] = useState("");
  const [draftStatus, setDraftStatus] = useState("");
  const [templateType, setTemplateType] = useState("");
  const [draftTemplateType, setDraftTemplateType] = useState("");
  const [loading, setLoading] = useState(false);
  const [cloneTarget, setCloneTarget] = useState<InformationTemplate | null>(
    null,
  );
  const [cloneCode, setCloneCode] = useState("");
  const [cloneName, setCloneName] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listTemplates({
        page,
        limit: pageSize,
        search: search.trim() || undefined,
        status: status || undefined,
        templateType: templateType || undefined,
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } catch {
      setRows([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pageSize, search, status, templateType]);

  useEffect(() => {
    void load();
  }, [load]);

  const applySearch = () => {
    setSearch(draftSearch);
    setStatus(draftStatus);
    setTemplateType(draftTemplateType);
    setPage(1);
  };

  const resetSearch = () => {
    setDraftSearch("");
    setSearch("");
    setDraftStatus("");
    setStatus("");
    setDraftTemplateType("");
    setTemplateType("");
    setPage(1);
  };

  const doClone = async () => {
    if (!cloneTarget) return;
    try {
      const created = await api.cloneTemplate({
        id: cloneTarget.id,
        code: cloneCode || undefined,
        name: cloneName || undefined,
      });
      message.success(t("infoSurvey.templates.cloneSuccess"));
      setCloneTarget(null);
      navigate(`/buyer/information-survey/templates/${created.id}/builder`);
    } catch (err) {
      message.error(
        err instanceof Error
          ? err.message
          : t("infoSurvey.templates.cloneTitle"),
      );
    }
  };

  const columns: EnterpriseColumnsType<InformationTemplate> = [
    {
      title: t("infoSurvey.templates.code"),
      dataIndex: "code",
      key: "code",
      width: 170,
      render: (v: string) => (
        <span style={{ whiteSpace: "nowrap", fontWeight: 500 }}>{v}</span>
      ),
    },
    {
      title: t("infoSurvey.templates.name"),
      dataIndex: "name",
      key: "name",
      ellipsis: true,
      render: (v: string, r) => (
        <a
          onClick={() =>
            navigate(`/buyer/information-survey/templates/${r.id}/builder`)
          }
        >
          {v}
        </a>
      ),
    },
    {
      title: t("infoSurvey.templates.type"),
      dataIndex: "templateType",
      key: "templateType",
      width: 190,
      render: (v: string) => requestTypeLabel(t, v),
    },
    {
      title: t("infoSurvey.templates.version"),
      key: "version",
      width: 90,
      render: (_v, r) =>
        r.versionNumber != null ? `v${r.versionNumber}` : "—",
    },
    {
      title: t("infoSurvey.templates.fields"),
      dataIndex: "fieldCount",
      key: "fieldCount",
      width: 90,
    },
    {
      title: t("infoSurvey.templates.requests"),
      dataIndex: "requestCount",
      key: "requestCount",
      width: 110,
    },
    {
      title: t("infoSurvey.templates.status"),
      dataIndex: "status",
      key: "status",
      width: 140,
      render: (v: string) => <InformationStatusTag status={v} />,
    },
    {
      title: t("infoSurvey.templates.lastUpdated"),
      dataIndex: "updatedAt",
      key: "updatedAt",
      width: 140,
      render: (v: string) => (
        <span style={{ whiteSpace: "nowrap" }}>{formatDate(v)}</span>
      ),
    },
    {
      title: t("infoSurvey.templates.actions"),
      key: "actions",
      width: 210,
      fixed: "right",
      render: (_v, r) => (
        <Space size={4}>
          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() =>
              navigate(`/buyer/information-survey/templates/${r.id}/builder`)
            }
          >
            {t("infoSurvey.templates.builder")}
          </Button>
          <Button
            size="small"
            icon={<CopyOutlined />}
            onClick={() => {
              setCloneTarget(r);
              setCloneCode(`${r.code}-COPY`);
              setCloneName(`${r.name} (copy)`);
            }}
          >
            {t("infoSurvey.templates.clone")}
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <ListWorkspace
      title={t("infoSurvey.templates.title")}
      description={t("infoSurvey.templates.desc")}
      actions={
        <Space>
          <Button icon={<ReloadOutlined />} onClick={() => void load()}>
            {t("common.refresh")}
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() =>
              navigate("/buyer/information-survey/templates/new/builder")
            }
          >
            {t("infoSurvey.templates.new")}
          </Button>
        </Space>
      }
      summary={
        <SummaryChip
          label={t("infoSurvey.requests.summaryTotal")}
          value={total}
        />
      }
      filters={
        <CollapsibleSearchPanel
          onSearch={applySearch}
          onReset={resetSearch}
          loading={loading}
        >
          <SearchFilterForm>
            <FilterField label={t("infoSurvey.templates.searchPh")}>
              <Input
                allowClear
                placeholder={t("infoSurvey.templates.searchPh")}
                value={draftSearch}
                onChange={(e) => setDraftSearch(e.target.value)}
              />
            </FilterField>
            <FilterField label={t("infoSurvey.templates.allStatuses")}>
              <Select
                allowClear
                placeholder={t("infoSurvey.templates.allStatuses")}
                value={draftStatus || undefined}
                onChange={(v) => setDraftStatus(v ?? "")}
                options={["draft", "published", "archived"].map((v) => ({
                  value: v,
                  label: t(`status.${v}` as never),
                }))}
              />
            </FilterField>
            <FilterField label={t("infoSurvey.templates.allTypes")}>
              <Select
                allowClear
                placeholder={t("infoSurvey.templates.allTypes")}
                value={draftTemplateType || undefined}
                onChange={(v) => setDraftTemplateType(v ?? "")}
                options={Object.entries(REQUEST_TYPE_LABELS).map(
                  ([value, label]) => ({ value, label: t(label) }),
                )}
              />
            </FilterField>
          </SearchFilterForm>
        </CollapsibleSearchPanel>
      }
    >
      <Card>
        <EnterpriseTable<InformationTemplate>
          tableId="information-templates"
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={rows}
          emptyText={t("infoSurvey.templates.empty")}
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
      <Modal
        title={t("infoSurvey.templates.cloneTitle")}
        open={Boolean(cloneTarget)}
        onOk={() => void doClone()}
        onCancel={() => setCloneTarget(null)}
        okText={t("infoSurvey.templates.cloneAsDraft")}
      >
        <Space direction="vertical" style={{ width: "100%" }}>
          <Typography.Text>
            {t("infoSurvey.templates.cloneDesc")}
          </Typography.Text>
          <Input
            value={cloneCode}
            onChange={(e) => setCloneCode(e.target.value)}
            placeholder={t("infoSurvey.templates.cloneCodePh")}
          />
          <Input
            value={cloneName}
            onChange={(e) => setCloneName(e.target.value)}
            placeholder={t("infoSurvey.templates.cloneNamePh")}
          />
        </Space>
      </Modal>
    </ListWorkspace>
  );
}
