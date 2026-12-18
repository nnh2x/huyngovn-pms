import { useEffect, useRef, useState } from "react";
import {
  Button,
  Checkbox,
  DatePicker,
  Input,
  InputNumber,
  Popconfirm,
  Radio,
  Rate,
  Image,
  Select,
  Space,
  Table,
  Typography,
  Upload,
} from "antd";
import {
  DeleteOutlined,
  DownloadOutlined,
  PaperClipOutlined,
  PlusOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import { http } from "../../api/client";
import { useI18n } from "../../i18n/LocaleProvider";
import {
  downloadInformationFile,
  uploadInformationAttachment,
} from "../../api/information-survey";
import type {
  DirectoryOption,
  InformationAttachment,
  InformationFormField,
  InformationFormSchema,
  InformationFormSection,
} from "../../types/information-survey";
import {
  formatAnswerValueClient,
  isEmptyValue,
  isFieldRequired,
  isFieldVisible,
  isSectionVisible,
} from "../../utils/dynamic-form";

type Answers = Record<string, unknown>;

export type DynamicFormRendererProps = {
  schema: InformationFormSchema;
  answers: Answers;
  onChange?: (next: Answers) => void;
  mode?: "edit" | "readonly";
  disabled?: boolean;
  fieldErrors?: Record<string, string>;
  highlightFields?: string[];
  /** assignment id enables real uploads; omit in preview */
  assignmentId?: string;
  /** Buyer tenant of the assignment (supplier cross-tenant selector lookups). */
  tenantId?: string;
  /** When set, per-question guide files download through this request's access-checked endpoint. */
  guideRequestId?: string;
  /** Quotation context: guide files download through the quotation-checked endpoint. */
  guideQuotationContext?: { quotationId: string; rfqLineRequirementId: string };
  /** Custom upload handler (e.g. quotation requirement attachments on S3). */
  onUploadAttachment?: (
    fieldKey: string,
    file: File,
  ) => Promise<InformationAttachment>;
  attachmentsByField?: Record<string, InformationAttachment[]>;
  onAttachmentsChanged?: (
    fieldKey: string,
    next: InformationAttachment[],
  ) => void;
  onRemoveAttachment?: (
    attachment: InformationAttachment,
  ) => Promise<void> | void;
};

const SELECTOR_PATHS: Record<string, string> = {
  item: "items",
  supplier: "suppliers",
  user: "users",
  department: "org-units?type=department",
  org_unit: "org-units",
  cost_center: "cost-centers",
};

function selectorKind(field: InformationFormField): string | null {
  if (field.masterDataRef) return field.masterDataRef;
  const map: Record<string, string> = {
    item_selector: "item",
    supplier_selector: "supplier",
    user_selector: "user",
    department_selector: "department",
    organization_unit_selector: "org_unit",
    cost_center_selector: "cost_center",
  };
  return map[field.type] ?? null;
}

type SelectorValue = { id: string; label: string };

function toSelectorValues(value: unknown, multiple: boolean): SelectorValue[] {
  if (multiple) {
    if (!Array.isArray(value)) return [];
    return value
      .map((v) =>
        typeof v === "string"
          ? { id: v, label: v }
          : {
              id: String((v as SelectorValue).id ?? ""),
              label: String(
                (v as SelectorValue).label ?? (v as SelectorValue).id ?? "",
              ),
            },
      )
      .filter((v) => v.id);
  }
  if (typeof value === "string" && value) return [{ id: value, label: value }];
  if (value && typeof value === "object" && "id" in (value as object)) {
    const v = value as SelectorValue;
    return v.id ? [{ id: v.id, label: v.label ?? v.id }] : [];
  }
  return [];
}

function SelectorField({
  field,
  value,
  disabled,
  tenantId,
  onChange,
}: {
  field: InformationFormField;
  value: unknown;
  disabled?: boolean;
  tenantId?: string;
  onChange: (v: unknown) => void;
}) {
  const { t } = useI18n();
  const kind = selectorKind(field) ?? "item";
  const path = SELECTOR_PATHS[kind] ?? SELECTOR_PATHS.item;
  const multiple = Boolean(field.multiple);
  const [options, setOptions] = useState<DirectoryOption[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = async (search?: string) => {
    try {
      const sep = path.includes("?") ? "&" : "?";
      const tenantParam = tenantId
        ? `&tenantId=${encodeURIComponent(tenantId)}`
        : "";
      const res = await http.get<{ data: DirectoryOption[] }>(
        `/information-survey/directory/${path}${sep}page=1&limit=20${tenantParam}${search ? `&search=${encodeURIComponent(search)}` : ""}`,
      );
      setOptions(res.data.data ?? []);
    } catch {
      /* keep existing options */
    }
  };
  useEffect(() => {
    void load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const selected = toSelectorValues(value, multiple);
  const mergedOptions = [...selected, ...options].filter(
    (o, i, arr) => arr.findIndex((x) => x.id === o.id) === i,
  );

  return (
    <Select
      mode={multiple ? "multiple" : undefined}
      showSearch
      filterOption={false}
      disabled={disabled}
      style={{ width: "100%" }}
      placeholder={
        field.placeholder ??
        t(
          (
            {
              item: "infoSurvey.create.searchItems",
              supplier: "infoSurvey.create.searchSuppliers",
              user: "infoSurvey.create.searchUsers",
              department: "infoSurvey.create.searchDepartments",
              org_unit: "infoSurvey.create.searchOrgUnits",
              cost_center: "infoSurvey.create.searchCostCenters",
            } as Record<
              string,
              | "infoSurvey.create.searchItems"
              | "infoSurvey.create.searchSuppliers"
              | "infoSurvey.create.searchUsers"
              | "infoSurvey.create.searchDepartments"
              | "infoSurvey.create.searchOrgUnits"
              | "infoSurvey.create.searchCostCenters"
            >
          )[kind] ?? "infoSurvey.create.searchItems",
        )
      }
      value={
        multiple ? selected.map((s) => s.id) : (selected[0]?.id ?? undefined)
      }
      options={mergedOptions.map((o) => ({ value: o.id, label: o.label }))}
      onSearch={(text) => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => void load(text), 300);
      }}
      onChange={(val: string | string[]) => {
        const values = Array.isArray(val) ? val : [val];
        const picked = values.map((id) => {
          const opt = mergedOptions.find((o) => o.id === id);
          return { id, label: opt?.label ?? id };
        });
        onChange(multiple ? picked : (picked[0] ?? null));
      }}
    />
  );
}

/** Authenticated thumbnail for uploaded images (fetches the protected download as a blob). */
export function AttachmentThumbnail({
  attachment,
}: {
  attachment: InformationAttachment;
}) {
  const [url, setUrl] = useState<string | undefined>(() =>
    attachment.id.startsWith("blob:") ? attachment.id : undefined,
  );
  useEffect(() => {
    if (attachment.id.startsWith("blob:")) {
      setUrl(attachment.id);
      return;
    }
    let objectUrl: string | undefined;
    let cancelled = false;
    void (async () => {
      try {
        const res = await http.get<Blob>(
          `/information-survey/attachments/${attachment.id}/download`,
          {
            responseType: "blob",
          },
        );
        if (!cancelled) {
          objectUrl = URL.createObjectURL(res.data);
          setUrl(objectUrl);
        }
      } catch {
        /* keep the text-only row */
      }
    })();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [attachment.id]);
  if (!url) return null;
  return (
    <Image
      src={url}
      alt={attachment.originalName}
      width={64}
      height={64}
      style={{ objectFit: "cover", borderRadius: 6 }}
      preview={{ src: url }}
    />
  );
}

function FileField({
  field,
  assignmentId,
  attachments,
  disabled,
  readonly,
  onAttachmentsChanged,
  onRemoveAttachment,
  onUploadAttachment,
}: {
  field: InformationFormField;
  assignmentId?: string;
  attachments: InformationAttachment[];
  disabled?: boolean;
  readonly?: boolean;
  onAttachmentsChanged?: (
    fieldKey: string,
    next: InformationAttachment[],
  ) => void;
  onRemoveAttachment?: (a: InformationAttachment) => Promise<void> | void;
  onUploadAttachment?: (
    fieldKey: string,
    file: File,
  ) => Promise<InformationAttachment>;
}) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  // Preview mode (no assignment): keep picked files locally so the builder
  // preview feels real; they are never sent to the backend.
  const [localFiles, setLocalFiles] = useState<InformationAttachment[]>([]);
  const isLocalPreview = !assignmentId && !onUploadAttachment && !readonly;
  const displayed = isLocalPreview ? localFiles : attachments;
  const accept = field.validation?.allowedExtensions
    ?.map((e) => `.${e.replace(".", "")}`)
    .join(",");
  const removeLocal = (a: InformationAttachment) => {
    setLocalFiles((prev) => prev.filter((x) => x.id !== a.id));
    if (a.id.startsWith("blob:")) URL.revokeObjectURL(a.id);
  };
  return (
    <div>
      {readonly ? null : (
        <Upload
          accept={accept || undefined}
          multiple
          showUploadList={false}
          disabled={disabled || busy}
          beforeUpload={async (file) => {
            if (isLocalPreview) {
              const picked = file as unknown as File;
              const local: InformationAttachment = {
                id: URL.createObjectURL(picked),
                responseId: "",
                responseVersionId: null,
                fieldKey: field.key,
                originalName: picked.name,
                mimeType: picked.type || "application/octet-stream",
                sizeBytes: picked.size,
                version: 1,
                uploadedBy: "",
                createdAt: new Date().toISOString(),
              };
              setLocalFiles((prev) => [...prev, local]);
              return Upload.LIST_IGNORE;
            }
            setBusy(true);
            try {
              const saved = onUploadAttachment
                ? await onUploadAttachment(field.key, file as unknown as File)
                : await uploadInformationAttachment(
                    assignmentId!,
                    field.key,
                    file as unknown as File,
                  );
              onAttachmentsChanged?.(field.key, [...attachments, saved]);
            } catch {
              /* global notify via http interceptor */
            }
            setBusy(false);
            return Upload.LIST_IGNORE;
          }}
        >
          <Button icon={<UploadOutlined />} loading={busy} disabled={disabled}>
            {t("infoSurvey.renderer.upload")}
          </Button>
        </Upload>
      )}
      {!readonly && field.validation?.maxFiles ? (
        <Typography.Text type="secondary">
          {" "}
          {t("infoSurvey.renderer.maxFilesHint").replace(
            "{n}",
            String(field.validation.maxFiles),
          )}
        </Typography.Text>
      ) : null}
      <div
        style={{
          marginTop: 8,
          display: "flex",
          flexDirection: "column",
          gap: 6,
        }}
      >
        {displayed.map((a) => (
          <Space key={a.id} size={8} align="center">
            {a.mimeType?.startsWith("image/") || a.id.startsWith("blob:") ? (
              <AttachmentThumbnail attachment={a} />
            ) : (
              <PaperClipOutlined />
            )}
            <Typography.Text>{a.originalName}</Typography.Text>
            <Typography.Text type="secondary">
              ({Math.max(1, Math.round(a.sizeBytes / 1024))} KB)
            </Typography.Text>
            <Button
              type="link"
              size="small"
              icon={<DownloadOutlined />}
              onClick={() => {
                if (a.id.startsWith("blob:")) window.open(a.id, "_blank");
                else
                  void downloadInformationFile(
                    `/information-survey/attachments/${a.id}/download`,
                    a.originalName,
                  );
              }}
            >
              {t("infoSurvey.renderer.download")}
            </Button>
            {!disabled && isLocalPreview ? (
              <Popconfirm
                title={t("infoSurvey.renderer.removeConfirm")}
                onConfirm={() => removeLocal(a)}
              >
                <Button
                  type="link"
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                >
                  {t("infoSurvey.renderer.removeFile")}
                </Button>
              </Popconfirm>
            ) : !disabled && onRemoveAttachment ? (
              <Popconfirm
                title={t("infoSurvey.renderer.removeConfirm")}
                onConfirm={() => void onRemoveAttachment(a)}
              >
                <Button
                  type="link"
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                >
                  {t("infoSurvey.renderer.removeFile")}
                </Button>
              </Popconfirm>
            ) : null}
          </Space>
        ))}
        {!displayed.length ? (
          <Typography.Text type="secondary">
            {t("infoSurvey.renderer.noFile")}
          </Typography.Text>
        ) : null}
      </div>
    </div>
  );
}

export function DynamicFormRenderer(props: DynamicFormRendererProps) {
  const { t } = useI18n();
  const {
    schema,
    answers,
    onChange,
    mode = "edit",
    disabled,
    fieldErrors = {},
    highlightFields = [],
  } = props;
  const isReadonly = mode === "readonly";
  const setValue = (key: string, value: unknown) =>
    onChange?.({ ...answers, [key]: value });

  const renderFieldControl = (
    section: InformationFormSection,
    field: InformationFormField,
    value: unknown,
    set: (v: unknown) => void,
    ctx: Answers,
  ) => {
    void ctx;
    if (isReadonly) {
      if (field.type === "file_upload" || field.type === "image_upload") {
        const atts = (props.attachmentsByField?.[field.key] ?? []).filter(
          Boolean,
        );
        if (atts.length) {
          return (
            <FileField
              field={field}
              attachments={atts}
              readonly
              onRemoveAttachment={props.onRemoveAttachment}
            />
          );
        }
      }
      if (field.type === "dynamic_table" && Array.isArray(value)) {
        return (
          <Table
            size="small"
            pagination={false}
            rowKey={(_, i) => String(i)}
            dataSource={value as Array<Record<string, unknown>>}
            columns={(field.columns ?? []).map((c) => ({
              title: c.label,
              dataIndex: c.key,
              render: (v: unknown) => formatAnswerValueClient(v),
            }))}
          />
        );
      }
      return (
        <Typography.Text>{formatAnswerValueClient(value)}</Typography.Text>
      );
    }
    const dis = disabled || field.readonly;
    switch (field.type) {
      case "short_text":
        return (
          <Input
            value={typeof value === "string" ? value : ""}
            placeholder={field.placeholder}
            disabled={dis}
            onChange={(e) => set(e.target.value)}
          />
        );
      case "long_text":
      case "rich_text":
        return (
          <Input.TextArea
            rows={field.type === "rich_text" ? 6 : 4}
            value={typeof value === "string" ? value : ""}
            placeholder={field.placeholder}
            disabled={dis}
            onChange={(e) => set(e.target.value)}
          />
        );
      case "number":
      case "currency":
      case "percentage":
        return (
          <InputNumber
            style={{ width: "100%" }}
            value={
              typeof value === "number"
                ? value
                : value === "" || value == null
                  ? null
                  : Number(value)
            }
            placeholder={field.placeholder}
            disabled={dis}
            min={field.validation?.min}
            max={field.validation?.max}
            addonAfter={field.type === "percentage" ? "%" : undefined}
            onChange={(v) => set(v ?? null)}
          />
        );
      case "single_choice":
        return (
          <Radio.Group
            value={typeof value === "string" ? value : undefined}
            disabled={dis}
            onChange={(e) => set(e.target.value)}
          >
            <Space direction="vertical">
              {(field.options ?? []).map((o) => (
                <Radio key={o.value} value={o.value}>
                  {o.label}
                </Radio>
              ))}
            </Space>
          </Radio.Group>
        );
      case "multiple_choice":
        return (
          <Checkbox.Group
            value={Array.isArray(value) ? (value as string[]) : []}
            disabled={dis}
            onChange={(v) => set(v)}
          >
            <Space direction="vertical">
              {(field.options ?? []).map((o) => (
                <Checkbox key={o.value} value={o.value}>
                  {o.label}
                </Checkbox>
              ))}
            </Space>
          </Checkbox.Group>
        );
      case "dropdown":
        return (
          <Select
            style={{ width: "100%" }}
            allowClear
            disabled={dis}
            placeholder={field.placeholder}
            mode={field.multiple ? "multiple" : undefined}
            value={
              field.multiple
                ? Array.isArray(value)
                  ? (value as string[])
                  : []
                : typeof value === "string" && value
                  ? value
                  : undefined
            }
            options={(field.options ?? []).map((o) => ({
              value: o.value,
              label: o.label,
            }))}
            onChange={(v) => set(v ?? null)}
          />
        );
      case "checkbox":
        return (
          <Checkbox
            checked={Boolean(value)}
            disabled={dis}
            onChange={(e) => set(e.target.checked)}
          >
            {field.label}
          </Checkbox>
        );
      case "yes_no":
        return (
          <Radio.Group
            value={
              typeof value === "boolean" ? (value ? "yes" : "no") : undefined
            }
            disabled={dis}
            onChange={(e) => set(e.target.value === "yes")}
          >
            <Radio value="yes">{t("infoSurvey.renderer.yes")}</Radio>
            <Radio value="no">{t("infoSurvey.renderer.no")}</Radio>
          </Radio.Group>
        );
      case "date":
        return (
          <DatePicker
            style={{ width: "100%" }}
            disabled={dis}
            value={value ? dayjs(String(value)) : null}
            onChange={(d) => set(d ? d.format("YYYY-MM-DD") : null)}
          />
        );
      case "date_range": {
        const r = (value && typeof value === "object" ? value : {}) as {
          from?: string;
          to?: string;
        };
        return (
          <DatePicker.RangePicker
            style={{ width: "100%" }}
            disabled={dis}
            value={[r.from ? dayjs(r.from) : null, r.to ? dayjs(r.to) : null]}
            onChange={(dates) =>
              set(
                dates?.[0] && dates?.[1]
                  ? {
                      from: dates[0].format("YYYY-MM-DD"),
                      to: dates[1].format("YYYY-MM-DD"),
                    }
                  : null,
              )
            }
          />
        );
      }
      case "rating":
        return (
          <Rate
            value={typeof value === "number" ? value : 0}
            disabled={dis}
            count={field.validation?.max ?? 5}
            onChange={(v) => set(v || null)}
          />
        );
      case "item_selector":
      case "supplier_selector":
      case "user_selector":
      case "department_selector":
      case "organization_unit_selector":
      case "cost_center_selector":
        return (
          <SelectorField
            field={field}
            value={value}
            disabled={dis}
            tenantId={props.tenantId}
            onChange={set}
          />
        );
      case "file_upload":
      case "image_upload": {
        const atts = (props.attachmentsByField?.[field.key] ?? []).filter(
          Boolean,
        );
        void section;
        return (
          <FileField
            field={field}
            assignmentId={props.assignmentId}
            attachments={atts}
            disabled={dis}
            onAttachmentsChanged={props.onAttachmentsChanged}
            onRemoveAttachment={props.onRemoveAttachment}
            onUploadAttachment={props.onUploadAttachment}
          />
        );
      }
      case "dynamic_table": {
        const rows = (Array.isArray(value) ? value : []) as Array<
          Record<string, unknown>
        >;
        const columns = (field.columns ?? []).map((c) => ({
          title: c.label,
          dataIndex: c.key,
          render: (
            cell: unknown,
            _row: Record<string, unknown>,
            index: number,
          ) => {
            void _row;
            const update = (v: unknown) => {
              const next = rows.map((r, i) =>
                i === index ? { ...r, [c.key]: v } : r,
              );
              set(next);
            };
            if (isReadonly) return formatAnswerValueClient(cell);
            if (c.type === "number" || c.type === "currency") {
              return (
                <InputNumber
                  size="small"
                  style={{ width: "100%" }}
                  value={typeof cell === "number" ? cell : null}
                  onChange={(v) => update(v ?? null)}
                  placeholder={c.placeholder}
                />
              );
            }
            if (c.type === "date") {
              return (
                <DatePicker
                  size="small"
                  style={{ width: "100%" }}
                  value={cell ? dayjs(String(cell)) : null}
                  onChange={(d) => update(d ? d.format("YYYY-MM-DD") : null)}
                />
              );
            }
            if (c.type === "single_choice" || c.type === "dropdown") {
              return (
                <Select
                  size="small"
                  style={{ width: "100%" }}
                  allowClear
                  value={typeof cell === "string" && cell ? cell : undefined}
                  options={(c.options ?? []).map((o) => ({
                    value: o.value,
                    label: o.label,
                  }))}
                  onChange={(v) => update(v ?? null)}
                />
              );
            }
            return (
              <Input
                size="small"
                value={typeof cell === "string" ? cell : ""}
                placeholder={c.placeholder}
                onChange={(e) => update(e.target.value)}
              />
            );
          },
        }));
        if (!isReadonly && !dis) {
          columns.push({
            title: "",
            key: "_actions",
            width: 48,
            render: (
              _v: unknown,
              _r: Record<string, unknown>,
              index: number,
            ) => (
              <Button
                type="text"
                size="small"
                danger
                icon={<DeleteOutlined />}
                onClick={() => set(rows.filter((_, i) => i !== index))}
              />
            ),
          } as never);
        }
        return (
          <div>
            <Table
              size="small"
              pagination={false}
              rowKey={(_, i) => String(i)}
              dataSource={rows}
              columns={columns as never}
            />
            {!isReadonly && !dis ? (
              <Button
                type="dashed"
                size="small"
                icon={<PlusOutlined />}
                style={{ marginTop: 8 }}
                disabled={
                  field.maxRows !== undefined && rows.length >= field.maxRows
                }
                onClick={() => set([...rows, {}])}
              >
                {t("infoSurvey.renderer.addRow")}
              </Button>
            ) : null}
          </div>
        );
      }
      default:
        return (
          <Input
            value={typeof value === "string" ? value : ""}
            disabled={dis}
            onChange={(e) => set(e.target.value)}
          />
        );
    }
  };

  const renderField = (
    section: InformationFormSection,
    field: InformationFormField,
    ctxAnswers: Answers,
    value: unknown,
    set: (v: unknown) => void,
    rowNo?: number,
  ) => {
    if (field.type === "section_header") {
      return (
        <div key={field.key} className="dyn-form-table__subhead">
          {field.label}
        </div>
      );
    }
    if (field.type === "instruction_text") {
      return (
        <div key={field.key} className="dyn-form-table__instruction">
          {field.description ?? field.label}
        </div>
      );
    }
    if (!isFieldVisible(field, ctxAnswers)) return null;
    const required = isFieldRequired(field, ctxAnswers);
    const error = fieldErrors[field.key];
    const highlighted = highlightFields.includes(field.key);
    const control = renderFieldControl(section, field, value, set, ctxAnswers);
    return (
      <div
        key={field.key}
        id={`field-${field.key}`}
        className={`dyn-form-table__row${highlighted ? " is-highlighted" : ""}`}
      >
        <span className="dyn-form-table__no">{rowNo ?? "·"}</span>
        <div className="dyn-form-table__question">
          <label>
            {field.label}
            {required ? <span style={{ color: "#ff4d4f" }}> *</span> : null}
            {highlighted ? (
              <Typography.Text color="#d46b08" style={{ marginLeft: 8 }}>
                {t("infoSurvey.renderer.revisionRequested")}
              </Typography.Text>
            ) : null}
          </label>
          {field.description ? (
            <Typography.Text
              type="secondary"
              style={{ display: "block", marginTop: 4 }}
            >
              {field.description}
            </Typography.Text>
          ) : null}
        </div>
        <div className="dyn-form-table__answer">
          {isReadonly &&
          field.type !== "dynamic_table" &&
          !isEmptyValue(value) ? (
            <div
              style={{
                background: "#fafafa",
                border: "1px solid #f0f0f0",
                borderRadius: 8,
                padding: "8px 12px",
                minHeight: 36,
              }}
            >
              {control}
            </div>
          ) : (
            control
          )}
          {error ? (
            <Typography.Text
              type="danger"
              style={{ display: "block", marginTop: 4 }}
            >
              {error}
            </Typography.Text>
          ) : null}
        </div>
        <div className="dyn-form-table__guide">
          {field.guideText ? (
            <Typography.Text
              type="secondary"
              style={{ whiteSpace: "pre-line", display: "block" }}
            >
              {field.guideText}
            </Typography.Text>
          ) : null}
          {(field.guideAttachments ?? []).map((g, gi) => (
            <div key={g.storageKey}>
              <Button
                type="link"
                size="small"
                icon={<DownloadOutlined />}
                style={{ paddingInline: 0 }}
                onClick={() =>
                  void downloadInformationFile(
                    props.guideQuotationContext
                      ? `/information-survey/field-guides/download?quotationId=${props.guideQuotationContext.quotationId}&rfqLineRequirementId=${props.guideQuotationContext.rfqLineRequirementId}&fieldKey=${field.key}&index=${gi}`
                      : props.guideRequestId
                        ? `/information-survey/field-guides/download?requestId=${props.guideRequestId}&fieldKey=${field.key}&index=${gi}`
                        : `/information-survey/field-guides/download?storageKey=${encodeURIComponent(g.storageKey)}&index=${gi}`,
                    g.originalName,
                  )
                }
              >
                {g.originalName}
              </Button>
            </div>
          ))}
          {!field.guideText && !field.guideAttachments?.length ? (
            <Typography.Text type="secondary">—</Typography.Text>
          ) : null}
        </div>
      </div>
    );
  };

  return (
    <div>
      {(schema.sections ?? []).map((section) => {
        if (!isSectionVisible(section, answers)) return null;
        if (section.repeatable) {
          const rows = (
            Array.isArray(answers[section.key]) ? answers[section.key] : []
          ) as Array<Record<string, unknown>>;
          const setRows = (next: Array<Record<string, unknown>>) =>
            setValue(section.key, next);
          return (
            <section key={section.key} style={{ marginBottom: 24 }}>
              <Typography.Title level={4}>{section.title}</Typography.Title>
              {section.description ? (
                <Typography.Paragraph type="secondary">
                  {section.description}
                </Typography.Paragraph>
              ) : null}
              {fieldErrors[section.key] ? (
                <Typography.Text type="danger">
                  {fieldErrors[section.key]}
                </Typography.Text>
              ) : null}
              {rows.map((row, idx) => {
                const ctx = { ...answers, ...row };
                return (
                  <div
                    key={idx}
                    style={{
                      border: "1px solid #f0f0f0",
                      borderRadius: 8,
                      padding: 12,
                      marginBottom: 12,
                    }}
                  >
                    <Space
                      style={{
                        width: "100%",
                        justifyContent: "space-between",
                        marginBottom: 8,
                      }}
                    >
                      <Typography.Text strong>
                        {t("infoSurvey.renderer.entry")} {idx + 1}
                      </Typography.Text>
                      {!isReadonly ? (
                        <Button
                          type="text"
                          size="small"
                          danger
                          icon={<DeleteOutlined />}
                          disabled={
                            section.minRows !== undefined &&
                            rows.length <= section.minRows
                          }
                          onClick={() =>
                            setRows(rows.filter((_, i) => i !== idx))
                          }
                        >
                          {t("infoSurvey.renderer.removeEntry")}
                        </Button>
                      ) : null}
                    </Space>
                    {section.fields.map((f, fi) =>
                      renderField(
                        section,
                        f,
                        ctx,
                        row[f.key],
                        (v) => {
                          const next = rows.map((r, i) =>
                            i === idx ? { ...r, [f.key]: v } : r,
                          );
                          setRows(next);
                        },
                        fi + 1,
                      ),
                    )}
                  </div>
                );
              })}
              {!isReadonly && !disabled ? (
                <Button
                  type="dashed"
                  icon={<PlusOutlined />}
                  disabled={
                    section.maxRows !== undefined &&
                    rows.length >= section.maxRows
                  }
                  onClick={() => setRows([...rows, {}])}
                >
                  {t("infoSurvey.renderer.addEntry")}
                </Button>
              ) : null}
              {isEmptyValue(rows) && isReadonly ? (
                <Typography.Text type="secondary">
                  {t("infoSurvey.renderer.noEntries")}
                </Typography.Text>
              ) : null}
            </section>
          );
        }
        let questionNo = 0;
        return (
          <section key={section.key} style={{ marginBottom: 24 }}>
            <Typography.Title level={4}>{section.title}</Typography.Title>
            {section.description ? (
              <Typography.Paragraph type="secondary">
                {section.description}
              </Typography.Paragraph>
            ) : null}
            <div className="dyn-form-table">
              <div
                className="dyn-form-table__row dyn-form-table__head"
                aria-hidden="true"
              >
                <span>{t("infoSurvey.renderer.colNo")}</span>
                <span>{t("infoSurvey.renderer.colQuestion")}</span>
                <span>{t("infoSurvey.renderer.colAnswer")}</span>
                <span>{t("infoSurvey.renderer.colGuide")}</span>
              </div>
              {section.fields.map((f) => {
                const visible =
                  isFieldVisible(f, answers) &&
                  f.type !== "section_header" &&
                  f.type !== "instruction_text";
                const no = visible ? ++questionNo : undefined;
                return renderField(
                  section,
                  f,
                  answers,
                  answers[f.key],
                  (v) => setValue(f.key, v),
                  no,
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
