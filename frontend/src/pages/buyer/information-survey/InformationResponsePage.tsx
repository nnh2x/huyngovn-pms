import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Col,
  Modal,
  Popconfirm,
  Progress,
  Row,
  Space,
  Tag,
  Typography,
  message,
} from "antd";
import {
  DownloadOutlined,
  HistoryOutlined,
  PaperClipOutlined,
  SaveOutlined,
  SendOutlined,
} from "@ant-design/icons";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  downloadInformationFile,
  useInformationSurveyApi,
} from "../../../api/information-survey";
import { DynamicFormRenderer } from "../../../components/information-survey/DynamicFormRenderer";
import { PageHeader } from "../../../components/ui/PageHeader";
import { FullScreenLoading } from "../../../components/ui/FullScreenLoading";
import { useI18n } from "../../../i18n/LocaleProvider";
import { requestTypeLabel } from "./shared";
import type {
  InformationAttachment,
  InformationResponseVersion,
  MyAssignmentDetail,
} from "../../../types/information-survey";
import { formatDate } from "../../../utils/format";
import {
  computeProgressClient,
  flattenFields,
  validateAnswersClient,
} from "../../../utils/dynamic-form";

export function InformationResponsePage() {
  const { t } = useI18n();
  const api = useInformationSurveyApi();
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams();
  const assignmentId = params.id ?? "";
  const isSupplier = location.pathname.startsWith("/supplier");
  const backPath = isSupplier
    ? "/supplier/information-survey"
    : "/buyer/information-survey/my-assignments";

  const [detail, setDetail] = useState<MyAssignmentDetail | null>(null);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [rowVersion, setRowVersion] = useState<number | undefined>(undefined);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [attachmentsByField, setAttachmentsByField] = useState<
    Record<string, InformationAttachment[]>
  >({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [historyVersions, setHistoryVersions] = useState<
    InformationResponseVersion[]
  >([]);
  const [historyOpenFor, setHistoryOpenFor] =
    useState<InformationResponseVersion | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const answersRef = useRef(answers);
  answersRef.current = answers;

  const editable = detail
    ? ["pending", "draft", "revision_required"].includes(
        detail.assignment.status,
      )
    : false;

  const load = useCallback(async () => {
    try {
      const d = await api.getMyAssignment(assignmentId);
      setDetail(d);
      setAnswers(d.answers ?? {});
      setRowVersion(d.rowVersion);
      const byField: Record<string, InformationAttachment[]> = {};
      for (const a of d.attachments) {
        if (a.fieldKey)
          byField[a.fieldKey] = [...(byField[a.fieldKey] ?? []), a];
      }
      setAttachmentsByField(byField);
      setDirty(false);
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Failed to load assignment",
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignmentId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const attachmentCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const [k, v] of Object.entries(attachmentsByField))
      counts[k] = v.length;
    return counts;
  }, [attachmentsByField]);

  const progress = useMemo(() => {
    if (!detail) return 0;
    if (!editable) return 100;
    return computeProgressClient(detail.schema, answers, attachmentCounts);
  }, [detail, answers, attachmentCounts, editable]);

  const saveDraft = useCallback(
    async (silent = false) => {
      if (!detail || !editable) return;
      setSaving(true);
      try {
        const res = await api.saveDraft({
          id: assignmentId,
          answers: answersRef.current,
          expectedRowVersion: rowVersion,
        });
        setRowVersion(res.rowVersion);
        setDirty(false);
        if (!silent) message.success(`Draft saved (${res.progress}% complete)`);
      } catch (err) {
        if (!silent)
          message.error(err instanceof Error ? err.message : "Save failed");
        else if (
          err instanceof Error &&
          err.message.includes("another session")
        ) {
          message.warning(
            "This response changed in another session — reload the page before continuing.",
          );
        }
      } finally {
        setSaving(false);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    },
    [assignmentId, detail, editable, rowVersion],
  );

  const onChange = (next: Record<string, unknown>) => {
    setAnswers(next);
    setDirty(true);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    // Debounced auto-save; manual Save remains available and submit always saves current state.
    saveTimer.current = setTimeout(() => void saveDraft(true), 1800);
  };

  const submit = async () => {
    if (!detail) return;
    const errors = validateAnswersClient(
      detail.schema,
      answers,
      attachmentCounts,
    );
    setFieldErrors(errors);
    const firstKey = Object.keys(errors)[0];
    if (firstKey) {
      message.error(
        `${Object.keys(errors).length} field(s) need attention — highlighted below.`,
      );
      document
        .getElementById(`field-${firstKey}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSubmitting(true);
    try {
      await api.submitResponse({
        id: assignmentId,
        answers,
        expectedRowVersion: rowVersion,
      });
      message.success(t("infoSurvey.toast.responseSubmitted"));
      setDirty(false);
      void load();
      navigate(backPath);
    } catch (err) {
      // Keep the user's entered data intact on API errors (spec: preserve input).
      message.error(err instanceof Error ? err.message : "Submit failed");
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (detail?.history?.length) void loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail?.assignment.id]);

  const loadHistory = async () => {
    try {
      const h = await api.getMyAssignmentHistory(assignmentId);
      setHistoryVersions(h.versions ?? []);
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Failed to load history",
      );
    }
  };

  if (!detail) return <FullScreenLoading active />;

  const revisionFields = detail.feedback.revisionFieldKeys ?? [];
  const requiredFields = flattenFields(detail.schema)
    .filter(({ field }) => field.required)
    .map(({ field }) => field.label);
  const responseStatus = detail.assignment.isOverdue
    ? "overdue"
    : detail.assignment.status;
  const responseStatusColor =
    (
      {
        submitted: "blue",
        accepted: "green",
        rejected: "red",
        revision_required: "orange",
        pending: "gold",
        draft: "default",
        overdue: "red",
      } as Record<string, string>
    )[responseStatus] ?? "default";

  return (
    <div>
      <PageHeader
        title={`${detail.request.requestCode} — ${detail.request.title}`}
        description={detail.request.purpose ?? detail.request.description ?? ""}
        back={() => navigate(backPath)}
        status={
          <Tag
            color={responseStatusColor}
            style={{ fontSize: 13, padding: "3px 12px", fontWeight: 600 }}
          >
            {t(`status.${responseStatus}` as never)}
          </Tag>
        }
        actions={
          editable ? (
            <Space>
              <Button
                icon={<SaveOutlined />}
                loading={saving}
                onClick={() => void saveDraft()}
              >
                {t("infoSurvey.builder.saveDraft")}
              </Button>
              <Popconfirm
                title={t("infoSurvey.response.submitConfirm")}
                onConfirm={() => void submit()}
              >
                <Button
                  type="primary"
                  icon={<SendOutlined />}
                  loading={submitting}
                >
                  {t("infoSurvey.response.submit")}
                </Button>
              </Popconfirm>
            </Space>
          ) : undefined
        }
      />

      <Card size="small" style={{ marginBottom: 12 }}>
        <Row gutter={[16, 12]}>
          <Col xs={24} sm={12} lg={6}>
            <Typography.Text
              type="secondary"
              style={{ display: "block", fontSize: 12 }}
            >
              {t("infoSurvey.requests.typeCol")}
            </Typography.Text>
            <Tag style={{ marginTop: 4 }}>
              {requestTypeLabel(t, detail.request.requestType)}
            </Tag>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Typography.Text
              type="secondary"
              style={{ display: "block", fontSize: 12 }}
            >
              {t("infoSurvey.response.due")}
            </Typography.Text>
            <Typography.Text
              strong
              style={
                detail.request.dueDate &&
                new Date(detail.request.dueDate).getTime() < Date.now() &&
                editable
                  ? { color: "#cf1322", marginTop: 4, display: "block" }
                  : { marginTop: 4, display: "block" }
              }
            >
              {detail.request.dueDate
                ? formatDate(detail.request.dueDate)
                : "—"}
            </Typography.Text>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Typography.Text
              type="secondary"
              style={{ display: "block", fontSize: 12 }}
            >
              {t("infoSurvey.my.progress")} — {progress}%
            </Typography.Text>
            <Progress
              percent={progress}
              showInfo={false}
              style={{ marginTop: 8, marginBottom: 0 }}
            />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            {editable ? (
              <>
                <Typography.Text
                  type="secondary"
                  style={{ display: "block", fontSize: 12 }}
                >
                  {t("infoSurvey.response.saved")}
                </Typography.Text>
                <Tag
                  color={dirty ? "orange" : "green"}
                  style={{ marginTop: 4 }}
                >
                  {dirty
                    ? t("infoSurvey.response.unsaved")
                    : t("infoSurvey.response.saved")}
                </Tag>
              </>
            ) : (
              <>
                <Typography.Text
                  type="secondary"
                  style={{ display: "block", fontSize: 12 }}
                >
                  {t("infoSurvey.response.history")}
                </Typography.Text>
                <Typography.Text
                  strong
                  style={{ marginTop: 4, display: "block" }}
                >
                  {detail.history?.[0]
                    ? `v${detail.history[0].versionNumber} · ${formatDate(detail.history[0].submittedAt)}`
                    : "—"}
                </Typography.Text>
              </>
            )}
          </Col>
        </Row>
        <Typography.Text
          type="secondary"
          style={{ display: "block", marginTop: 8, fontSize: 12 }}
        >
          {t("infoSurvey.response.completionHint")}
        </Typography.Text>
      </Card>

      {detail.assignment.status === "revision_required" ||
      revisionFields.length ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message={t("infoSurvey.response.revisionRequired")}
          description={
            detail.feedback.overallComment ??
            t("infoSurvey.response.revisionDefault")
          }
        />
      ) : null}
      {detail.feedback.comments.length ? (
        <Card
          size="small"
          title={t("infoSurvey.response.feedback")}
          style={{ marginBottom: 12 }}
        >
          {detail.feedback.comments.map((c) => (
            <div key={c.id} style={{ marginBottom: 6 }}>
              {c.fieldKey ? <Tag>{c.fieldKey}</Tag> : null}
              <Typography.Text>{c.body}</Typography.Text>
            </div>
          ))}
        </Card>
      ) : null}
      {!detail.assignment.status ||
      detail.assignment.status === "submitted" ||
      detail.assignment.status === "accepted" ||
      detail.assignment.status === "rejected" ? (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          message={`${t(("status." + detail.assignment.status) as never)} — ${t("infoSurvey.response.locked")}`}
        />
      ) : null}

      {detail.request.supportingAttachments?.length ? (
        <Card
          size="small"
          title={t("infoSurvey.create.supportingAttachments")}
          style={{ marginBottom: 12 }}
        >
          <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
            {t("infoSurvey.create.supportingHint")}
          </Typography.Paragraph>
          {detail.request.supportingAttachments.map((f, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                marginBottom: 6,
              }}
            >
              <PaperClipOutlined />
              <Typography.Text>{f.originalName}</Typography.Text>
              {f.sizeBytes ? (
                <Typography.Text type="secondary">
                  ({Math.max(1, Math.round(f.sizeBytes / 1024))} KB)
                </Typography.Text>
              ) : null}
              <Button
                type="link"
                size="small"
                icon={<DownloadOutlined />}
                onClick={() =>
                  void downloadInformationFile(
                    `/information-survey/request-attachments/download?requestId=${detail.request.id}&index=${i}`,
                    f.originalName,
                  )
                }
              >
                {t("infoSurvey.renderer.download")}
              </Button>
            </div>
          ))}
        </Card>
      ) : null}

      <Card size="small" title={t("infoSurvey.response.formTitle")}>
        <DynamicFormRenderer
          schema={detail.schema}
          answers={answers}
          onChange={editable ? onChange : undefined}
          mode={editable ? "edit" : "readonly"}
          disabled={!editable}
          fieldErrors={fieldErrors}
          highlightFields={revisionFields}
          assignmentId={editable ? assignmentId : undefined}
          tenantId={detail.assignment.tenantId}
          guideRequestId={detail.request.id}
          attachmentsByField={attachmentsByField}
          onAttachmentsChanged={(fieldKey, next) => {
            setAttachmentsByField((m) => ({ ...m, [fieldKey]: next }));
            setDirty(true);
          }}
          onRemoveAttachment={async (a) => {
            try {
              await api.removeAttachment(a.id);
              setAttachmentsByField((m) => ({
                ...m,
                [a.fieldKey ?? ""]: (m[a.fieldKey ?? ""] ?? []).filter(
                  (x) => x.id !== a.id,
                ),
              }));
              setDirty(true);
            } catch (err) {
              message.error(
                err instanceof Error ? err.message : "Remove failed",
              );
            }
          }}
        />
      </Card>

      <Card size="small" style={{ marginTop: 12 }}>
        <Row gutter={[24, 16]}>
          <Col xs={24} lg={12}>
            <Typography.Text
              strong
            >{`${t("infoSurvey.response.requiredFields")} (${requiredFields.length})`}</Typography.Text>
            <div style={{ marginTop: 10 }}>
              {requiredFields.length ? (
                <Space wrap>
                  {requiredFields.map((label) => (
                    <Tag key={label}>{label}</Tag>
                  ))}
                </Space>
              ) : (
                <Typography.Text type="secondary">—</Typography.Text>
              )}
            </div>
          </Col>
          <Col xs={24} lg={12}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
              }}
            >
              <Typography.Text strong>
                {t("infoSurvey.response.history")}
              </Typography.Text>
              <Button
                icon={<HistoryOutlined />}
                onClick={() => void loadHistory()}
              >
                {t("infoSurvey.response.loadVersions")}
              </Button>
            </div>
            <div style={{ marginTop: 10 }}>
              {historyVersions.length ? (
                historyVersions.map((v) => (
                  <div
                    key={v.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                      marginBottom: 8,
                    }}
                  >
                    <Space size={6}>
                      <Typography.Text strong>
                        v{v.versionNumber}
                      </Typography.Text>
                      <Typography.Text type="secondary">
                        {formatDate(v.submittedAt)}
                        {v.changeReason ? ` — ${v.changeReason}` : ""}
                      </Typography.Text>
                    </Space>
                    <Button
                      type="link"
                      size="small"
                      onClick={() => setHistoryOpenFor(v)}
                    >
                      {t("infoSurvey.response.viewAnswers")}
                    </Button>
                  </div>
                ))
              ) : (
                <Typography.Text type="secondary">
                  {t("infoSurvey.response.noVersions")}
                </Typography.Text>
              )}
            </div>
          </Col>
        </Row>
      </Card>

      <Modal
        title={
          historyOpenFor ? `Response v${historyOpenFor.versionNumber}` : ""
        }
        open={Boolean(historyOpenFor)}
        onCancel={() => setHistoryOpenFor(null)}
        footer={null}
        width={860}
        destroyOnHidden
      >
        {historyOpenFor ? (
          <DynamicFormRenderer
            schema={detail.schema}
            answers={historyOpenFor.answers}
            mode="readonly"
            guideRequestId={detail.request.id}
          />
        ) : null}
      </Modal>
    </div>
  );
}
