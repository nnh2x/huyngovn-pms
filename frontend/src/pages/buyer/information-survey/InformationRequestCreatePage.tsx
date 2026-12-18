import { useEffect, useMemo, useRef, useState } from "react";
import {
  Button,
  Card,
  Collapse,
  DatePicker,
  Input,
  Modal,
  Select,
  Space,
  Switch,
  Table,
  Typography,
  Upload,
  message,
} from "antd";
import {
  ArrowLeftOutlined,
  DeleteOutlined,
  EyeOutlined,
  PaperClipOutlined,
  SaveOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import dayjs from "dayjs";
import {
  uploadSupportingAttachment,
  useInformationSurveyApi,
  type CreateRequestBody,
  type SupportingAttachmentUpload,
} from "../../../api/information-survey";
import { PageHeader } from "../../../components/ui/PageHeader";
import { useI18n } from "../../../i18n/LocaleProvider";
import type {
  DirectoryOption,
  InformationFormSchema,
  InformationTemplateType,
  InformationTemplateVersion,
} from "../../../types/information-survey";
import { flattenFields } from "../../../utils/dynamic-form";
import { REQUEST_TYPE_LABELS } from "./shared";

function DirectoryMultiSelect({
  kind,
  type,
  placeholder,
  value,
  onChange,
}: {
  kind: string;
  type?: string;
  placeholder: string;
  value: DirectoryOption[];
  onChange: (next: DirectoryOption[]) => void;
}) {
  const api = useInformationSurveyApi();
  const [options, setOptions] = useState<DirectoryOption[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const load = async (search?: string) => {
    try {
      const res = await api.listDirectory({
        kind,
        type,
        page: 1,
        limit: 30,
        search,
      });
      setOptions(res.data);
    } catch {
      /* options remain */
    }
  };
  useEffect(() => {
    void load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const merged = [...value, ...options].filter(
    (o, i, arr) => arr.findIndex((x) => x.id === o.id) === i,
  );
  return (
    <Select
      mode="multiple"
      showSearch
      filterOption={false}
      style={{ width: "100%" }}
      placeholder={placeholder}
      value={value.map((v) => v.id)}
      options={merged.map((o) => ({ value: o.id, label: o.label }))}
      onSearch={(text) => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => void load(text), 300);
      }}
      onChange={(ids: string[]) =>
        onChange(
          ids.map((id) => merged.find((o) => o.id === id) ?? { id, label: id }),
        )
      }
    />
  );
}

const SEMANTIC_ROLES = [
  "itemId",
  "itemRef",
  "itemName",
  "itemCategory",
  "quantity",
  "uom",
  "currency",
  "expectedDate",
  "estimatedUnitPrice",
  "priority",
  "departmentId",
  "costCenterId",
];

export function InformationRequestCreatePage({
  kind,
}: {
  kind: "requests" | "surveys";
}) {
  const { t } = useI18n();
  const api = useInformationSurveyApi();
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [code, setCode] = useState("");
  const [requestType, setRequestType] = useState<InformationTemplateType>(
    kind === "requests" ? "information_request" : "demand_survey",
  );
  const [description, setDescription] = useState("");
  const [purpose, setPurpose] = useState("");
  const [priority, setPriority] = useState("normal");
  const [startDate, setStartDate] = useState<dayjs.Dayjs | null>(null);
  const [dueDate, setDueDate] = useState<dayjs.Dayjs | null>(null);
  const [responseScope, setResponseScope] = useState("per_user");
  const [templates, setTemplates] = useState<
    Array<{ id: string; code: string; name: string }>
  >([]);
  const [templateId, setTemplateId] = useState<string | undefined>(undefined);
  const [versions, setVersions] = useState<InformationTemplateVersion[]>([]);
  const [versionId, setVersionId] = useState<string | undefined>(undefined);
  const [users, setUsers] = useState<DirectoryOption[]>([]);
  const [suppliers, setSuppliers] = useState<DirectoryOption[]>([]);
  // In PMS a department is an organization unit (OrgUnit type "department"),
  // so audience org selection is a single "organization units" field.
  const [orgUnits, setOrgUnits] = useState<DirectoryOption[]>([]);
  const [deptRespondents, setDeptRespondents] = useState<
    Record<string, string>
  >({});
  const [reviewers, setReviewers] = useState<DirectoryOption[]>([]);
  const [relatedItems, setRelatedItems] = useState<DirectoryOption[]>([]);
  const [relatedCostCenters, setRelatedCostCenters] = useState<
    DirectoryOption[]
  >([]);
  const [supportingFiles, setSupportingFiles] = useState<
    SupportingAttachmentUpload[]
  >([]);
  const [supportingBusy, setSupportingBusy] = useState(false);
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderDays, setReminderDays] = useState<number[]>([3, 1]);
  const [semanticMapping, setSemanticMapping] = useState<
    Record<string, string>
  >({});
  const [preview, setPreview] = useState<Array<{
    label: string;
    targetKind: string;
  }> | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const res = await api.listTemplates({
          status: "published",
          templateType: requestType,
          limit: 50,
        });
        setTemplates(
          res.data.map((t) => ({ id: t.id, code: t.code, name: t.name })),
        );
        setTemplateId(undefined);
        setVersions([]);
        setVersionId(undefined);
      } catch {
        setTemplates([]);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestType]);

  useEffect(() => {
    if (!templateId) return;
    void (async () => {
      try {
        const t = await api.getTemplate(templateId);
        const published = (t.versions ?? []).filter(
          (v) => v.status === "published",
        );
        setVersions(published);
        setVersionId(published[0]?.id);
      } catch {
        setVersions([]);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateId]);

  const chosenVersion = versions.find((v) => v.id === versionId);
  const schemaFields = useMemo(
    () =>
      chosenVersion
        ? flattenFields(chosenVersion.schema as InformationFormSchema)
        : [],
    [chosenVersion],
  );

  const buildBody = (): CreateRequestBody => {
    const audience: Array<Record<string, unknown>> = [
      ...users.map((u) => ({ kind: "user", id: u.id })),
      ...suppliers.map((s) => ({ kind: "supplier", id: s.id })),
      ...orgUnits.map((o) => ({
        kind: "org_unit",
        id: o.id,
        respondentUserId: deptRespondents[o.id] ?? null,
      })),
    ];
    const mapping = Object.fromEntries(
      Object.entries(semanticMapping)
        .filter(([, v]) => v)
        .map(([fieldKey, role]) => [fieldKey, role]),
    );
    return {
      code: code.trim() || undefined,
      title: title.trim(),
      requestType,
      templateVersionId: versionId ?? "",
      description: description.trim() || undefined,
      purpose: purpose.trim() || undefined,
      priority,
      startDate: startDate?.toISOString(),
      dueDate: dueDate?.toISOString(),
      responseScope,
      audience,
      reviewers: reviewers.map((r) => r.id),
      relatedItems: relatedItems.map((i) => ({ itemId: i.id })),
      relatedCostCenters: relatedCostCenters.map((c) => c.id),
      relatedSuppliers: suppliers.map((s) => s.id),
      supportingAttachments: supportingFiles.length
        ? supportingFiles.map((f) => ({ ...f }))
        : undefined,
      reminderConfig: {
        enabled: reminderEnabled,
        beforeDays: [...reminderDays].sort((a, b) => b - a),
      },
      semanticMapping: Object.keys(mapping).length ? mapping : undefined,
    };
  };

  const doPreview = async () => {
    if (!versionId) {
      message.warning(t("infoSurvey.create.templatePh"));
      return;
    }
    try {
      const res = await api.previewRecipients(buildBody());
      setPreview(
        res.recipients.map((r) => ({
          label: r.label,
          targetKind: r.targetKind,
        })),
      );
      setPreviewOpen(true);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Preview failed");
    }
  };

  const saveDraft = async () => {
    if (!title.trim()) {
      message.warning(t("infoSurvey.create.titlePh"));
      return;
    }
    if (!versionId) {
      message.warning(t("infoSurvey.create.noTemplate"));
      return;
    }
    setSaving(true);
    try {
      const created = await api.createRequest(buildBody());
      message.success(
        `${created.requestCode} draft created — publish it from the detail page`,
      );
      navigate(`/buyer/information-survey/requests/${created.id}`);
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Failed to create request",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={
          kind === "requests"
            ? t("infoSurvey.create.requestTitle")
            : t("infoSurvey.create.surveyTitle")
        }
        description={t("infoSurvey.create.desc")}
        back
        actions={
          <Space>
            <Button
              icon={<ArrowLeftOutlined />}
              onClick={() =>
                navigate(
                  kind === "requests"
                    ? "/buyer/information-survey/requests"
                    : "/buyer/information-survey/surveys",
                )
              }
            >
              {t("common.cancel")}
            </Button>
            <Button icon={<EyeOutlined />} onClick={() => void doPreview()}>
              {t("infoSurvey.create.previewRecipients")}
            </Button>
            <Button
              type="primary"
              icon={<SaveOutlined />}
              loading={saving}
              onClick={() => void saveDraft()}
            >
              {t("infoSurvey.builder.saveDraft")}
            </Button>
          </Space>
        }
      />
      <Card
        size="small"
        title={t("infoSurvey.create.requestInfo")}
        style={{ marginBottom: 12 }}
      >
        <Space wrap>
          <Input
            style={{ width: 320 }}
            placeholder={t("infoSurvey.create.titlePh")}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <Input
            style={{ width: 170 }}
            placeholder={t("infoSurvey.create.codePh")}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <Select
            style={{ width: 210 }}
            value={requestType}
            disabled={kind === "requests"}
            options={Object.entries(REQUEST_TYPE_LABELS)
              .filter(([v]) =>
                kind === "requests"
                  ? v === "information_request"
                  : v !== "information_request",
              )
              .map(([value, label]) => ({ value, label: t(label) }))}
            onChange={(v) => setRequestType(v)}
          />
          <Select
            style={{ width: 260 }}
            placeholder={t("infoSurvey.create.templatePh")}
            value={templateId}
            options={templates.map((t) => ({
              value: t.id,
              label: `${t.code} — ${t.name}`,
            }))}
            onChange={(v) => setTemplateId(v)}
            notFoundContent={t("infoSurvey.create.noTemplate")}
          />
          <Select
            style={{ width: 180 }}
            placeholder={t("infoSurvey.create.version")}
            value={versionId}
            disabled={!versions.length}
            options={versions.map((v) => ({
              value: v.id,
              label: `v${v.versionNumber} (${v.fieldCount} ${t("infoSurvey.create.fieldsSuffix")})`,
            }))}
            onChange={(v) => setVersionId(v)}
          />
          <Select
            style={{ width: 150 }}
            value={priority}
            options={["low", "normal", "high", "urgent"].map((v) => ({
              value: v,
              label: t(`infoSurvey.priority.${v}` as never),
            }))}
            onChange={setPriority}
          />
          <Select
            style={{ width: 240 }}
            value={responseScope}
            options={[
              { value: "per_user", label: t("infoSurvey.create.scopePerUser") },
              {
                value: "per_department",
                label: t("infoSurvey.create.scopePerDepartment"),
              },
              { value: "per_team", label: t("infoSurvey.create.scopePerTeam") },
              {
                value: "per_supplier",
                label: t("infoSurvey.create.scopePerSupplier"),
              },
              {
                value: "per_supplier_item",
                label: t("infoSurvey.create.scopePerSupplierItem"),
              },
              {
                value: "multiple",
                label: t("infoSurvey.create.scopeMultiple"),
              },
            ]}
            onChange={setResponseScope}
          />
          <DatePicker
            placeholder={t("infoSurvey.create.startDate")}
            value={startDate}
            onChange={setStartDate}
          />
          <DatePicker
            placeholder={t("infoSurvey.requests.dueDate")}
            value={dueDate}
            onChange={setDueDate}
          />
        </Space>
        <Space direction="vertical" style={{ width: "100%", marginTop: 12 }}>
          <Input.TextArea
            rows={2}
            placeholder={t("infoSurvey.create.descriptionPh")}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <Input.TextArea
            rows={2}
            placeholder={t("infoSurvey.create.purposePh")}
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
          />
        </Space>
      </Card>

      <Card
        size="small"
        title={t("infoSurvey.create.audience")}
        style={{ marginBottom: 12 }}
      >
        <Space direction="vertical" style={{ width: "100%" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "150px 1fr",
              gap: 8,
              alignItems: "center",
            }}
          >
            <Typography.Text>{t("infoSurvey.create.users")}</Typography.Text>
            <DirectoryMultiSelect
              kind="users"
              placeholder={t("infoSurvey.create.searchUsers")}
              value={users}
              onChange={setUsers}
            />
            <Typography.Text>
              {t("infoSurvey.create.suppliers")}
            </Typography.Text>
            <DirectoryMultiSelect
              kind="suppliers"
              placeholder={t("infoSurvey.create.searchSuppliers")}
              value={suppliers}
              onChange={setSuppliers}
            />
            <Typography.Text>
              {t("infoSurvey.create.teamsOrgUnits")}
            </Typography.Text>
            <DirectoryMultiSelect
              kind="org-units"
              placeholder={t("infoSurvey.create.searchOrgUnits")}
              value={orgUnits}
              onChange={setOrgUnits}
            />
          </div>
          {orgUnits.length ? (
            <div>
              <Typography.Text strong>
                {t("infoSurvey.create.designatedTitle")}
              </Typography.Text>
              <Typography.Text type="secondary" style={{ display: "block" }}>
                {t("infoSurvey.create.designatedHint")}
              </Typography.Text>
              {orgUnits.map((d) => (
                <Space key={d.id} style={{ display: "flex", marginTop: 6 }}>
                  <Typography.Text style={{ width: 240 }}>
                    {d.label}
                  </Typography.Text>
                  <DirectoryMultiSelect
                    kind="users"
                    placeholder={t("infoSurvey.create.respondentPh")}
                    value={
                      deptRespondents[d.id]
                        ? [
                            {
                              id: deptRespondents[d.id],
                              label: deptRespondents[d.id],
                            },
                          ]
                        : []
                    }
                    onChange={(next) =>
                      setDeptRespondents((m) => ({
                        ...m,
                        [d.id]: next[0]?.id ?? "",
                      }))
                    }
                  />
                </Space>
              ))}
            </div>
          ) : null}
          <Typography.Text type="secondary">
            {t("infoSurvey.create.snapshotHint")}
          </Typography.Text>
        </Space>
      </Card>

      <Card
        size="small"
        title={t("infoSurvey.create.relatedTitle")}
        style={{ marginBottom: 12 }}
      >
        <Space direction="vertical" style={{ width: "100%" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "150px 1fr",
              gap: 8,
              alignItems: "center",
            }}
          >
            <Typography.Text>
              {t("infoSurvey.create.relatedItems")}
            </Typography.Text>
            <DirectoryMultiSelect
              kind="items"
              placeholder={t("infoSurvey.create.searchItems")}
              value={relatedItems}
              onChange={setRelatedItems}
            />
            <Typography.Text>
              {t("infoSurvey.create.costCenters")}
            </Typography.Text>
            <DirectoryMultiSelect
              kind="cost-centers"
              placeholder={t("infoSurvey.create.searchCostCenters")}
              value={relatedCostCenters}
              onChange={setRelatedCostCenters}
            />
            <Typography.Text>
              {t("infoSurvey.create.reviewers")}
            </Typography.Text>
            <DirectoryMultiSelect
              kind="users"
              placeholder={t("infoSurvey.create.assignedReviewers")}
              value={reviewers}
              onChange={setReviewers}
            />
          </div>
          <div>
            <Typography.Text strong>
              {t("infoSurvey.create.supportingAttachments")}
            </Typography.Text>
            <Typography.Text
              type="secondary"
              style={{ display: "block", marginTop: 4 }}
            >
              {t("infoSurvey.create.supportingHint")}
            </Typography.Text>
            <Upload
              multiple
              showUploadList={false}
              disabled={supportingBusy}
              beforeUpload={async (file) => {
                setSupportingBusy(true);
                try {
                  const saved = await uploadSupportingAttachment(
                    file as unknown as File,
                  );
                  setSupportingFiles((prev) => [...prev, saved]);
                } catch (err) {
                  message.error(
                    err instanceof Error ? err.message : "Upload failed",
                  );
                }
                setSupportingBusy(false);
                return Upload.LIST_IGNORE;
              }}
            >
              <Button
                icon={<UploadOutlined />}
                loading={supportingBusy}
                style={{ marginTop: 8 }}
              >
                {t("infoSurvey.create.supportingAttachments")}
              </Button>
            </Upload>
            {supportingFiles.map((f) => (
              <Space
                key={f.storageKey}
                size={4}
                style={{ display: "flex", marginTop: 6 }}
              >
                <PaperClipOutlined />
                <Typography.Text>{f.originalName}</Typography.Text>
                <Typography.Text type="secondary">
                  ({Math.max(1, Math.round(f.sizeBytes / 1024))} KB)
                </Typography.Text>
                <Button
                  type="link"
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={() =>
                    setSupportingFiles((prev) =>
                      prev.filter((x) => x.storageKey !== f.storageKey),
                    )
                  }
                />
              </Space>
            ))}
          </div>
          <div>
            <Space>
              <Switch checked={reminderEnabled} onChange={setReminderEnabled} />
              <Typography.Text strong>
                {t("infoSurvey.create.reminderTitle")}
              </Typography.Text>
            </Space>
            <Typography.Text
              type="secondary"
              style={{ display: "block", marginTop: 4 }}
            >
              {t("infoSurvey.create.reminderHint")}
            </Typography.Text>
            <Select
              mode="multiple"
              style={{ width: 360, marginTop: 8 }}
              disabled={!reminderEnabled}
              value={reminderDays}
              onChange={(v: number[]) => setReminderDays(v)}
              options={[0, 1, 3, 7].map((d) => ({
                value: d,
                label:
                  d === 0
                    ? t("infoSurvey.create.reminderOnDueDate")
                    : `${d} ${t("infoSurvey.create.reminderDaysWord")}`,
              }))}
            />
          </div>
        </Space>
      </Card>

      <Collapse
        items={[
          {
            key: "semantic",
            label: t("infoSurvey.create.semanticTitle"),
            children: (
              <div>
                <Typography.Text type="secondary">
                  {t("infoSurvey.create.semanticHint")}
                </Typography.Text>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fill, minmax(260px, 1fr))",
                    gap: 8,
                    marginTop: 8,
                  }}
                >
                  {SEMANTIC_ROLES.map((role) => {
                    const currentFieldKey = Object.entries(
                      semanticMapping,
                    ).find(([, r]) => r === role)?.[0];
                    return (
                      <Space key={role}>
                        <Typography.Text style={{ width: 150 }}>
                          {role}
                        </Typography.Text>
                        <Select
                          style={{ width: 200 }}
                          allowClear
                          placeholder={t("infoSurvey.create.fieldPh")}
                          value={currentFieldKey}
                          options={schemaFields.map(({ field }) => ({
                            value: field.key,
                            label: field.label,
                          }))}
                          onChange={(v) =>
                            setSemanticMapping((m) => {
                              const next = { ...m };
                              for (const k of Object.keys(next))
                                if (next[k] === role) delete next[k];
                              if (v) next[v] = role;
                              return next;
                            })
                          }
                        />
                      </Space>
                    );
                  })}
                </div>
              </div>
            ),
          },
        ]}
      />

      <Modal
        title={t("infoSurvey.create.previewTitle")}
        open={previewOpen}
        onCancel={() => setPreviewOpen(false)}
        footer={null}
        width={640}
      >
        <Typography.Text>
          {preview?.length ?? 0} {t("infoSurvey.create.previewWouldCreate")}
        </Typography.Text>
        <Table
          size="small"
          pagination={false}
          style={{ marginTop: 8 }}
          rowKey={(_r, i) => String(i)}
          dataSource={preview ?? []}
          columns={[
            { title: t("infoSurvey.create.recipientCol"), dataIndex: "label" },
            { title: t("infoSurvey.create.kindCol"), dataIndex: "targetKind" },
          ]}
        />
      </Modal>
    </div>
  );
}
