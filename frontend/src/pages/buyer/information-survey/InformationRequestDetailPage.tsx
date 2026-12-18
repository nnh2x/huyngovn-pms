import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Button,
  Card,
  Descriptions,
  Divider,
  Drawer,
  Dropdown,
  Input,
  InputNumber,
  Modal,
  Progress,
  Select,
  Space,
  Spin,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from "antd";
import {
  ClockCircleOutlined,
  CopyOutlined,
  DownloadOutlined,
  EyeOutlined,
  MoreOutlined,
  PaperClipOutlined,
  SendOutlined,
  UserAddOutlined,
} from "@ant-design/icons";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import dayjs from "dayjs";
import { DatePicker } from "antd";
import {
  downloadInformationFile,
  useInformationSurveyApi,
} from "../../../api/information-survey";
import {
  AttachmentThumbnail,
  DynamicFormRenderer,
} from "../../../components/information-survey/DynamicFormRenderer";
import {
  ComparisonMatrix,
  DemandConsolidationPanel,
} from "../../../components/information-survey/analytics-panels";
import { PageHeader } from "../../../components/ui/PageHeader";
import { FullScreenLoading } from "../../../components/ui/FullScreenLoading";
import { useI18n } from "../../../i18n/LocaleProvider";
import { requestTypeLabel } from "./shared";
import type {
  ComparisonData,
  DemandConsolidation,
  DirectoryOption,
  InformationAssignment,
  InformationRequest,
  ResponseReviewDetail,
} from "../../../types/information-survey";
import { formatDate } from "../../../utils/format";
import { flattenFields } from "../../../utils/dynamic-form";
import { InformationStatusTag } from "./shared";

function MultiDirectorySelect({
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
  onChange: (n: DirectoryOption[]) => void;
}) {
  const api = useInformationSurveyApi();
  const [options, setOptions] = useState<DirectoryOption[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const load = async (search?: string) => {
    try {
      setOptions(
        (await api.listDirectory({ kind, type, page: 1, limit: 30, search }))
          .data,
      );
    } catch {
      /* ignore */
    }
  };
  useEffect(() => {
    void load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const merged = [...value, ...options].filter(
    (o, i, a) => a.findIndex((x) => x.id === o.id) === i,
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
      onSearch={(t) => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => void load(t), 300);
      }}
      onChange={(ids: string[]) =>
        onChange(
          ids.map((id) => merged.find((o) => o.id === id) ?? { id, label: id }),
        )
      }
    />
  );
}

function ReviewDrawer({
  responseId,
  onClose,
  onChanged,
}: {
  responseId: string | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { t } = useI18n();
  const api = useInformationSurveyApi();
  const [detail, setDetail] = useState<ResponseReviewDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [manualScores, setManualScores] = useState<Record<string, number>>({});
  const [commentBody, setCommentBody] = useState("");
  const [commentVisibility, setCommentVisibility] = useState<
    "internal" | "respondent"
  >("internal");
  const [revisionOpen, setRevisionOpen] = useState(false);
  const [revisionReason, setRevisionReason] = useState("");
  const [revisionFields, setRevisionFields] = useState<string[]>([]);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  const load = useCallback(async () => {
    if (!responseId) return;
    setLoading(true);
    try {
      const d = await api.getResponseForReview(responseId);
      setDetail(d);
      const init: Record<string, number> = {};
      for (const [k, v] of Object.entries(d.manualScores ?? {})) {
        init[k] =
          typeof v === "number"
            ? v
            : Number((v as { score?: unknown })?.score ?? 0);
      }
      setManualScores(init);
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Failed to load response",
      );
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [responseId]);

  useEffect(() => {
    if (responseId) void load();
  }, [load]);

  const act = async (action: string, extra: Record<string, unknown> = {}) => {
    if (!responseId) return;
    try {
      await api.reviewResponse({
        responseId,
        body: { action, scores: manualScores, ...extra },
      });
      message.success(
        `Response ${action === "score" ? "scores saved" : action.replace("_", " ")}`,
      );
      onChanged();
      void load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Review failed");
    }
  };

  const manualFields = useMemo(() => {
    if (!detail) return [];
    return flattenFields(detail.schema).filter(
      ({ field }) =>
        field.scoring?.mode === "manual" || field.scoring?.mode === "auto",
    );
  }, [detail]);

  return (
    <>
      <Drawer
        title={t("infoSurvey.review.title")}
        open={Boolean(responseId)}
        onClose={onClose}
        width={900}
        destroyOnHidden
      >
        {loading || !detail ? (
          <Spin />
        ) : (
          <div>
            <Space wrap>
              <Tag>
                {String(
                  detail.assignment.snapshot?.label ??
                    detail.assignment.scopeKey,
                )}
              </Tag>
              <InformationStatusTag status={detail.response.status} />
              {detail.version ? (
                <Tag>v{detail.version.versionNumber}</Tag>
              ) : null}
              {detail.totalScore != null ? (
                <Tag color="blue">Score {detail.totalScore}</Tag>
              ) : null}
            </Space>
            <Divider />
            <DynamicFormRenderer
              schema={detail.schema}
              answers={detail.answers}
              mode="readonly"
              guideRequestId={detail.request.id}
            />
            <Divider />
            <Typography.Title level={5}>
              {t("infoSurvey.review.attachments")}
            </Typography.Title>
            {detail.attachments.length ? (
              detail.attachments.map((a) => (
                <div
                  key={a.id}
                  style={{ display: "flex", alignItems: "center", gap: 8 }}
                >
                  {a.mimeType?.startsWith("image/") ? (
                    <AttachmentThumbnail attachment={a} />
                  ) : null}
                  <Button
                    type="link"
                    icon={<DownloadOutlined />}
                    onClick={() =>
                      void downloadInformationFile(
                        `/information-survey/attachments/${a.id}/download`,
                        a.originalName,
                      )
                    }
                  >
                    {a.originalName}
                  </Button>
                  <Typography.Text type="secondary">
                    {a.fieldKey ?? ""}
                  </Typography.Text>
                </div>
              ))
            ) : (
              <Typography.Text type="secondary">
                {t("infoSurvey.review.none")}
              </Typography.Text>
            )}
            <Divider />
            <Typography.Title level={5}>
              {t("infoSurvey.review.scores")}
            </Typography.Title>
            {detail.autoScores && Object.keys(detail.autoScores).length ? (
              <Table
                size="small"
                pagination={false}
                rowKey="k"
                dataSource={Object.entries(detail.autoScores).map(([k, v]) => ({
                  k,
                  v: v as { score: number; maxScore: number },
                }))}
                columns={[
                  { title: t("infoSurvey.review.fieldCol"), dataIndex: "k" },
                  {
                    title: t("infoSurvey.review.scoreCol"),
                    render: (_x, r) => `${r.v.score} / ${r.v.maxScore}`,
                  },
                ]}
              />
            ) : (
              <Typography.Text type="secondary">
                {t("infoSurvey.review.noAutoScores")}
              </Typography.Text>
            )}
            {manualFields.length ? (
              <div style={{ marginTop: 12 }}>
                {manualFields.map(({ field }) => (
                  <Space
                    key={field.key}
                    style={{ display: "flex", marginBottom: 6 }}
                  >
                    <Typography.Text style={{ width: 240 }}>
                      {field.label}
                    </Typography.Text>
                    <InputNumber
                      value={manualScores[field.key] ?? null}
                      placeholder={
                        field.scoring?.maxPoints
                          ? `max ${field.scoring.maxPoints}`
                          : ""
                      }
                      onChange={(v) =>
                        setManualScores((m) => ({ ...m, [field.key]: v ?? 0 }))
                      }
                    />
                  </Space>
                ))}
              </div>
            ) : null}
            <Divider />
            <Typography.Title level={5}>
              {t("infoSurvey.review.comments")}
            </Typography.Title>
            {detail.comments.map((c) => (
              <div key={c.id} style={{ marginBottom: 8 }}>
                <Tag color={c.visibility === "internal" ? "orange" : "blue"}>
                  {c.visibility === "internal"
                    ? t("infoSurvey.review.internalTag")
                    : t("infoSurvey.review.respondentTag")}
                </Tag>
                {c.fieldKey ? <Tag>{c.fieldKey}</Tag> : null}
                <Typography.Text>{c.body}</Typography.Text>
                <Typography.Text type="secondary">
                  {" "}
                  · {formatDate(c.createdAt)}
                </Typography.Text>
              </div>
            ))}
            <Space direction="vertical" style={{ width: "100%", marginTop: 8 }}>
              <Input.TextArea
                rows={2}
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder={t("infoSurvey.review.commentPh")}
              />
              <Space>
                <Select
                  value={commentVisibility}
                  onChange={setCommentVisibility}
                  style={{ width: 170 }}
                  options={[
                    {
                      value: "internal",
                      label: t("infoSurvey.review.internalOnly"),
                    },
                    {
                      value: "respondent",
                      label: t("infoSurvey.review.visibleRespondent"),
                    },
                  ]}
                />
                <Button
                  disabled={!commentBody.trim()}
                  onClick={async () => {
                    try {
                      await api.addComment({
                        responseId: detail.response.id,
                        body: {
                          body: commentBody.trim(),
                          visibility: commentVisibility,
                        },
                      });
                      setCommentBody("");
                      void load();
                    } catch (err) {
                      message.error(
                        err instanceof Error ? err.message : "Comment failed",
                      );
                    }
                  }}
                >
                  {t("infoSurvey.review.addComment")}
                </Button>
              </Space>
            </Space>
            {detail.accessRole !== "respondent" &&
            detail.response.status === "submitted" ? (
              <>
                <Divider />
                <Space wrap>
                  <Button type="primary" onClick={() => void act("accept")}>
                    {t("infoSurvey.review.accept")}
                  </Button>
                  <Button danger onClick={() => setRejectOpen(true)}>
                    {t("infoSurvey.review.reject")}
                  </Button>
                  <Button onClick={() => setRevisionOpen(true)}>
                    {t("infoSurvey.review.requestRevision")}
                  </Button>
                  <Button onClick={() => void act("score")}>
                    {t("infoSurvey.review.saveScores")}
                  </Button>
                </Space>
              </>
            ) : null}
          </div>
        )}
      </Drawer>
      <Modal
        title={t("infoSurvey.review.revisionTitle")}
        open={revisionOpen}
        onCancel={() => setRevisionOpen(false)}
        onOk={async () => {
          if (!revisionReason.trim()) {
            message.warning("Revision reason is required");
            return;
          }
          setRevisionOpen(false);
          await act("request_revision", {
            overallComment: revisionReason.trim(),
            reason: revisionReason.trim(),
            revisionFieldKeys: revisionFields,
          });
        }}
        okText={t("infoSurvey.review.sendRevision")}
      >
        <Space direction="vertical" style={{ width: "100%" }}>
          <Input.TextArea
            rows={3}
            value={revisionReason}
            onChange={(e) => setRevisionReason(e.target.value)}
            placeholder={t("infoSurvey.review.revisionPh")}
          />
          <Select
            mode="multiple"
            style={{ width: "100%" }}
            placeholder={t("infoSurvey.review.revisionFieldsPh")}
            value={revisionFields}
            onChange={setRevisionFields}
            options={(detail ? flattenFields(detail.schema) : []).map(
              ({ field }) => ({ value: field.key, label: field.label }),
            )}
          />
        </Space>
      </Modal>
      <Modal
        title={t("infoSurvey.review.rejectTitle")}
        open={rejectOpen}
        onCancel={() => setRejectOpen(false)}
        onOk={async () => {
          if (!rejectReason.trim()) {
            message.warning("A rejection reason is required");
            return;
          }
          setRejectOpen(false);
          await act("reject", {
            overallComment: rejectReason.trim(),
            reason: rejectReason.trim(),
          });
        }}
        okText="Reject"
        okButtonProps={{ danger: true }}
      >
        <Input.TextArea
          rows={3}
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder={t("infoSurvey.review.rejectPh")}
        />
      </Modal>
    </>
  );
}

export function InformationRequestDetailPage() {
  const { t } = useI18n();
  const api = useInformationSurveyApi();
  const navigate = useNavigate();
  const params = useParams();
  const id = params.id ?? "";
  const [request, setRequest] = useState<InformationRequest | null>(null);
  const [assignments, setAssignments] = useState<InformationAssignment[]>([]);
  const [assignTotal, setAssignTotal] = useState(0);
  const [assignPage, setAssignPage] = useState(1);
  const [assignStatus, setAssignStatus] = useState("");
  const [attachments, setAttachments] = useState<
    Array<Record<string, unknown>>
  >([]);
  const [activity, setActivity] = useState<Array<Record<string, unknown>>>([]);
  const [links, setLinks] = useState<Array<Record<string, unknown>>>([]);
  const [comparison, setComparison] = useState<ComparisonData | null>(null);
  const [demand, setDemand] = useState<DemandConsolidation | null>(null);
  const [demandGroupBy, setDemandGroupBy] = useState("item");
  const [loading, setLoading] = useState(false);
  const [reviewResponseId, setReviewResponseId] = useState<string | null>(null);
  // Each tab has its own URL (?tab=assignments …) so links are shareable
  // and refresh/back restore the tab the user was on.
  const [searchParams, setSearchParams] = useSearchParams();
  const DETAIL_TAB_KEYS = [
    "overview",
    "assignments",
    "responses",
    "comparison",
    "demand",
    "attachments",
    "activity",
  ] as const;
  const tabParam = searchParams.get("tab") ?? "overview";
  const tab = (DETAIL_TAB_KEYS as readonly string[]).includes(tabParam)
    ? tabParam
    : "overview";
  const activeTab =
    tab === "demand" && request && request.requestType !== "demand_survey"
      ? "overview"
      : tab;
  const setTab = (k: string) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (k === "overview") next.delete("tab");
      else next.set("tab", k);
      return next;
    });
  };
  const [extendOpen, setExtendOpen] = useState(false);
  const [newDue, setNewDue] = useState<dayjs.Dayjs | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [addKind, setAddKind] = useState("user");
  const [addPicked, setAddPicked] = useState<DirectoryOption[]>([]);
  const [convertOpen, setConvertOpen] = useState(false);
  const [convertKind, setConvertKind] = useState("purchase_requisition");
  const [convertNote, setConvertNote] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editPurpose, setEditPurpose] = useState("");
  const [editPriority, setEditPriority] = useState("normal");
  const [editDue, setEditDue] = useState<dayjs.Dayjs | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.getRequest(id);
      setRequest(r);
      if (r.accessRole !== "respondent") {
        const [a, atts, act, lnk] = await Promise.all([
          api
            .listRequestAssignments({
              id,
              page: assignPage,
              limit: 20,
              status: assignStatus || undefined,
            })
            .catch(() => null),
          api.listRequestAttachments(id).catch(() => [] as never[]),
          api.getRequestActivity(id).catch(() => [] as never[]),
          api.listLinks(id).catch(() => [] as never[]),
        ]);
        if (a) {
          setAssignments(a.data);
          setAssignTotal(a.meta.total);
        }
        setAttachments(atts as unknown as Array<Record<string, unknown>>);
        setActivity(act as unknown as Array<Record<string, unknown>>);
        setLinks(lnk as unknown as Array<Record<string, unknown>>);
      }
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Failed to load request",
      );
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, assignPage, assignStatus]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!request || activeTab !== "comparison") return;
    void api
      .getComparison({ id })
      .then(setComparison)
      .catch(() => setComparison(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, request?.id]);

  useEffect(() => {
    if (!request || activeTab !== "demand") return;
    void api
      .getDemandConsolidation({ id, groupBy: demandGroupBy })
      .then(setDemand)
      .catch(() => setDemand(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, demandGroupBy, request?.id]);

  const action = async (a: "publish" | "duplicate" | "cancel" | "close") => {
    try {
      const res = (await api.requestAction({ id, action: a })) as
        InformationRequest | undefined;
      message.success(`Request ${a}d`);
      if (a === "duplicate" && res?.id)
        navigate(`/buyer/information-survey/requests/${res.id}`);
      void load();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Action failed");
    }
  };

  const syncExport = async (kind: string) => {
    const name =
      kind === "attachments"
        ? `${request?.requestCode}-attachments.zip`
        : `${request?.requestCode}-${kind}.xlsx`;
    await downloadInformationFile(
      `/information-survey/requests/${id}/export?kind=${kind}`,
      name,
    );
  };

  if (!request && !loading) {
    return (
      <Typography.Text type="secondary">{t("common.loading")}…</Typography.Text>
    );
  }
  if (!request) return <FullScreenLoading active />;

  if (request.accessRole === "respondent") {
    const myId = request.myAssignmentIds?.[0];
    return (
      <div>
        <PageHeader title={`${request.requestCode} — ${request.title}`} back />
        <Card>
          <Space direction="vertical">
            <Space>
              <InformationStatusTag status={request.status} />
              <Tag>{requestTypeLabel(t, request.requestType)}</Tag>
            </Space>
            <Typography.Paragraph>
              {request.purpose ?? request.description ?? ""}
            </Typography.Paragraph>
            <Typography.Text>
              {t("infoSurvey.detail.dueLabel")}:{" "}
              {request.dueDate ? formatDate(request.dueDate) : "—"}
            </Typography.Text>
            {myId ? (
              <Button
                type="primary"
                onClick={() =>
                  navigate(
                    `/buyer/information-survey/my-assignments/${myId}/respond`,
                  )
                }
              >
                {t("infoSurvey.detail.openMyResponse")}
              </Button>
            ) : null}
          </Space>
        </Card>
      </div>
    );
  }

  const isManager =
    request.accessRole === "owner" || request.accessRole === "reviewer";
  const isOwner = request.accessRole === "owner";

  const assignmentColumns = [
    {
      title: t("infoSurvey.detail.assignmentCol"),
      key: "assignment",
      render: (_v: unknown, r: InformationAssignment) => (
        <div>
          <div>{String(r.snapshot?.label ?? r.scopeKey)}</div>
          <Typography.Text type="secondary">
            {r.targetKind}
            {r.itemId ? "" : ""}
          </Typography.Text>
        </div>
      ),
    },
    {
      title: t("infoSurvey.templates.status"),
      dataIndex: "status",
      key: "status",
      width: 150,
      render: (v: string, r: InformationAssignment) => (
        <Space>
          <InformationStatusTag status={v} />
          {r.isOverdue ? <Tag color="red">overdue</Tag> : null}
        </Space>
      ),
    },
    {
      title: t("infoSurvey.detail.progressCol"),
      dataIndex: "progress",
      key: "progress",
      width: 120,
      render: (v: number) => <Progress percent={v ?? 0} size="small" />,
    },
    {
      title: t("infoSurvey.detail.dueCol"),
      dataIndex: "dueDate",
      key: "due",
      width: 120,
      render: (v: string | null) => (v ? formatDate(v) : "—"),
    },
    {
      title: t("infoSurvey.detail.actionsCol"),
      key: "actions",
      width: 220,
      render: (_v: unknown, r: InformationAssignment) => (
        <Space size={4}>
          {r.responseId ? (
            <Button
              size="small"
              icon={<EyeOutlined />}
              onClick={() => setReviewResponseId(r.responseId as string)}
            >
              {t("infoSurvey.detail.viewResponse")}
            </Button>
          ) : null}
          {isOwner ? (
            <Button
              size="small"
              icon={<SendOutlined />}
              onClick={async () => {
                try {
                  const res = await api.remind({ id, assignmentIds: [r.id] });
                  message.success(
                    `Reminder sent (${res.notifiedUsers} user(s) notified)`,
                  );
                } catch (err) {
                  message.error(
                    err instanceof Error ? err.message : "Reminder failed",
                  );
                }
              }}
            >
              {t("infoSurvey.detail.remind")}
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  const tabs = [
    {
      key: "overview",
      label: t("infoSurvey.detail.tabOverview"),
      children: (
        <Space direction="vertical" style={{ width: "100%" }} size="middle">
          <Descriptions bordered size="small" column={2}>
            <Descriptions.Item label={t("infoSurvey.detail.requestCode")}>
              {request.requestCode}
            </Descriptions.Item>
            <Descriptions.Item label={t("infoSurvey.requests.typeCol")}>
              {requestTypeLabel(t, request.requestType)}
            </Descriptions.Item>
            <Descriptions.Item label={t("infoSurvey.templates.status")}>
              <InformationStatusTag status={request.status} />
            </Descriptions.Item>
            <Descriptions.Item label={t("infoSurvey.requests.allPriorities")}>
              {t(`infoSurvey.priority.${request.priority}` as never)}
            </Descriptions.Item>
            <Descriptions.Item label={t("infoSurvey.detail.responseScope")}>
              {request.responseScope.replaceAll("_", " ")}
            </Descriptions.Item>
            <Descriptions.Item label={t("infoSurvey.requests.dueDate")}>
              {request.dueDate ? formatDate(request.dueDate) : "—"}
              {request.isOverdue ? " (overdue)" : ""}
            </Descriptions.Item>
            <Descriptions.Item label={t("infoSurvey.detail.purpose")} span={2}>
              {request.purpose ?? "—"}
            </Descriptions.Item>
            <Descriptions.Item
              label={t("infoSurvey.detail.description")}
              span={2}
            >
              {request.description ?? "—"}
            </Descriptions.Item>
          </Descriptions>
          <Card
            size="small"
            title={`${t("infoSurvey.detail.responseProgress")} — ${request.submittedCount ?? 0}/${request.assignmentCount ?? 0}`}
          >
            <Progress percent={request.responseRate ?? 0} />
          </Card>
          <Card size="small" title={t("infoSurvey.detail.relatedItems")}>
            {request.relatedItems?.length ? (
              <Table
                size="small"
                pagination={false}
                rowKey="id"
                dataSource={request.relatedItems}
                columns={[
                  {
                    title: t("infoSurvey.detail.itemCol"),
                    render: (_v, r) =>
                      String(
                        r.snapshot.label ??
                          r.snapshot.itemCode ??
                          r.itemId ??
                          "—",
                      ),
                  },
                  {
                    title: t("infoSurvey.detail.codeCol"),
                    dataIndex: "snapshot",
                    render: (v: Record<string, unknown>) =>
                      String(v.itemCode ?? "—"),
                  },
                ]}
              />
            ) : (
              <Typography.Text type="secondary">
                {t("infoSurvey.detail.noRelatedItems")}
              </Typography.Text>
            )}
          </Card>
          {(request.supportingAttachments?.length ?? 0) > 0 ? (
            <Card
              size="small"
              title={t("infoSurvey.create.supportingAttachments")}
            >
              {(request.supportingAttachments ?? []).map((f, i) => (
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
                  <Typography.Text>
                    {String(f.originalName ?? "attachment")}
                  </Typography.Text>
                  <Button
                    type="link"
                    size="small"
                    icon={<DownloadOutlined />}
                    onClick={() =>
                      void downloadInformationFile(
                        `/information-survey/request-attachments/download?requestId=${id}&index=${i}`,
                        String(f.originalName ?? "attachment"),
                      )
                    }
                  >
                    {t("infoSurvey.detail.download")}
                  </Button>
                </div>
              ))}
            </Card>
          ) : null}
          <Card size="small" title={t("infoSurvey.detail.conversions")}>
            {links.length ? (
              links.map((l) => (
                <div key={String(l.id)}>
                  <Tag>{String(l.linkedEntityType).replaceAll("_", " ")}</Tag>
                  <Typography.Text type="secondary">
                    {formatDate(String(l.createdAt))}
                  </Typography.Text>
                </div>
              ))
            ) : (
              <Typography.Text type="secondary">
                {t("infoSurvey.detail.noConversions")}
              </Typography.Text>
            )}
          </Card>
        </Space>
      ),
    },
    {
      key: "assignments",
      label: t("infoSurvey.detail.tabAssignments"),
      children: (
        <div>
          <Space style={{ marginBottom: 12 }}>
            <Select
              style={{ width: 190 }}
              allowClear
              placeholder={t("infoSurvey.detail.assignmentStatusPh")}
              value={assignStatus || undefined}
              onChange={(v) => {
                setAssignStatus(v ?? "");
                setAssignPage(1);
              }}
              options={[
                "pending",
                "draft",
                "submitted",
                "revision_required",
                "accepted",
                "rejected",
              ].map((v) => ({ value: v, label: t(`status.${v}` as never) }))}
            />
            {isOwner &&
            ["open", "in_progress", "under_review"].includes(request.status) ? (
              <Button
                icon={<UserAddOutlined />}
                onClick={() => setAddOpen(true)}
              >
                {t("infoSurvey.detail.addRecipients")}
              </Button>
            ) : null}
          </Space>
          <Table<InformationAssignment>
            rowKey="id"
            loading={loading}
            dataSource={assignments}
            columns={assignmentColumns as never}
            pagination={{
              current: assignPage,
              pageSize: 20,
              total: assignTotal,
              onChange: setAssignPage,
            }}
            locale={{ emptyText: t("infoSurvey.detail.noAssignments") }}
          />
        </div>
      ),
    },
    {
      key: "responses",
      label: t("infoSurvey.detail.tabResponses"),
      children: (
        <Table<InformationAssignment>
          rowKey="id"
          loading={loading}
          dataSource={assignments.filter(
            (a) => a.response?.status !== undefined || a.responseId,
          )}
          columns={assignmentColumns as never}
          pagination={false}
          locale={{ emptyText: t("infoSurvey.detail.noResponses") }}
        />
      ),
    },
    {
      key: "comparison",
      label: t("infoSurvey.detail.tabComparison"),
      children: comparison ? (
        <ComparisonMatrix data={comparison} />
      ) : (
        <Typography.Text type="secondary">
          {t("infoSurvey.detail.loadingComparison")}
        </Typography.Text>
      ),
    },
    ...(request.requestType === "demand_survey"
      ? [
          {
            key: "demand",
            label: t("infoSurvey.detail.tabDemand"),
            children: (
              <div>
                <Space style={{ marginBottom: 12 }}>
                  <Select
                    value={demandGroupBy}
                    onChange={setDemandGroupBy}
                    style={{ width: 220 }}
                    options={[
                      {
                        value: "item",
                        label: t("infoSurvey.analytics.groupItem"),
                      },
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
                      {
                        value: "period",
                        label: t("infoSurvey.analytics.groupPeriod"),
                      },
                      {
                        value: "priority",
                        label: t("infoSurvey.analytics.groupPriority"),
                      },
                    ]}
                  />
                </Space>
                {demand ? (
                  <DemandConsolidationPanel data={demand} />
                ) : (
                  <Typography.Text type="secondary">
                    {t("infoSurvey.detail.loadingDemand")}
                  </Typography.Text>
                )}
              </div>
            ),
          },
        ]
      : []),
    {
      key: "attachments",
      label: t("infoSurvey.detail.tabAttachments"),
      children: (
        <div>
          <Space style={{ marginBottom: 12 }}>
            <Button
              icon={<DownloadOutlined />}
              disabled={!attachments.length}
              onClick={() => void syncExport("attachments")}
            >
              {t("infoSurvey.detail.bulkDownload")}
            </Button>
          </Space>
          <Table
            size="small"
            pagination={false}
            rowKey={(r) => String(r.id)}
            dataSource={attachments}
            columns={[
              {
                title: t("infoSurvey.detail.fileCol"),
                dataIndex: "originalName",
              },
              {
                title: t("infoSurvey.detail.respondentCol"),
                dataIndex: "respondentLabel",
              },
              {
                title: t("infoSurvey.detail.fieldKeyCol"),
                dataIndex: "fieldKey",
              },
              {
                title: t("infoSurvey.detail.uploadedCol"),
                dataIndex: "createdAt",
                render: (v: string) => formatDate(v),
              },
              {
                title: t("infoSurvey.detail.downloadCol"),
                key: "dl",
                render: (_v, r) => (
                  <Button
                    size="small"
                    icon={<DownloadOutlined />}
                    onClick={() =>
                      void downloadInformationFile(
                        `/information-survey/attachments/${String(r.id)}/download`,
                        String(r.originalName),
                      )
                    }
                  >
                    Download
                  </Button>
                ),
              },
            ]}
            locale={{ emptyText: t("infoSurvey.detail.noAttachments") }}
          />
        </div>
      ),
    },
    {
      key: "activity",
      label: t("infoSurvey.detail.tabActivity"),
      children: activity.length ? (
        <div>
          {activity.map((a, i) => (
            <div key={String(a.id ?? i)} style={{ marginBottom: 10 }}>
              <Space>
                <ClockCircleOutlined />
                <Typography.Text strong>
                  {String(a.action).replaceAll("_", " ")}
                </Typography.Text>
                <Typography.Text type="secondary">
                  {formatDate(String(a.createdAt))}
                </Typography.Text>
              </Space>
              {a.metadata ? (
                <div>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {JSON.stringify(a.metadata)}
                  </Typography.Text>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <Typography.Text type="secondary">
          {t("infoSurvey.detail.noActivity")}
        </Typography.Text>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={`${request.requestCode} — ${request.title}`}
        back
        status={<InformationStatusTag status={request.status} />}
        description={requestTypeLabel(t, request.requestType)}
        actions={
          isManager ? (
            <Space wrap>
              {request.status === "draft" && isOwner ? (
                <Button type="primary" onClick={() => void action("publish")}>
                  {t("infoSurvey.detail.publish")}
                </Button>
              ) : null}
              {request.status === "draft" && isOwner ? (
                <Button
                  onClick={() => {
                    setEditTitle(request.title);
                    setEditDesc(request.description ?? "");
                    setEditPurpose(request.purpose ?? "");
                    setEditPriority(request.priority);
                    setEditDue(request.dueDate ? dayjs(request.dueDate) : null);
                    setEditOpen(true);
                  }}
                >
                  {t("infoSurvey.detail.editDraft")}
                </Button>
              ) : null}
              <Dropdown
                menu={{
                  items: [
                    {
                      key: "all",
                      label: t("infoSurvey.detail.exportAll"),
                      onClick: () => void syncExport("all_responses"),
                    },
                    {
                      key: "comparison",
                      label: t("infoSurvey.detail.exportComparison"),
                      onClick: () => void syncExport("comparison"),
                    },
                    ...(request.requestType === "demand_survey"
                      ? [
                          {
                            key: "demand",
                            label: t("infoSurvey.detail.exportDemand"),
                            onClick: () => void syncExport("demand"),
                          },
                        ]
                      : []),
                    {
                      key: "summary",
                      label: t("infoSurvey.detail.exportSummary"),
                      onClick: () => void syncExport("summary"),
                    },
                    {
                      key: "attachments",
                      label: t("infoSurvey.detail.exportAttachments"),
                      onClick: () => void syncExport("attachments"),
                    },
                    {
                      key: "job",
                      label: t("infoSurvey.detail.exportJob"),
                      onClick: async () => {
                        try {
                          const job = await api.createExportJob({
                            id,
                            kind: "all_responses",
                          });
                          message.success(
                            `${t("infoSurvey.toast.exportJobQueued")} (${job.id.slice(0, 8)})`,
                          );
                        } catch (err) {
                          message.error(
                            err instanceof Error
                              ? err.message
                              : "Export job failed",
                          );
                        }
                      },
                    },
                  ],
                }}
              >
                <Button icon={<DownloadOutlined />}>
                  {t("infoSurvey.detail.export")} <MoreOutlined />
                </Button>
              </Dropdown>
              {isOwner &&
              ["open", "in_progress", "under_review"].includes(
                request.status,
              ) ? (
                <>
                  <Button onClick={() => setExtendOpen(true)}>
                    {t("infoSurvey.detail.extendDeadline")}
                  </Button>
                  <Button
                    icon={<SendOutlined />}
                    onClick={async () => {
                      try {
                        const res = await api.remind({ id });
                        message.success(
                          `Reminders sent to ${res.notifiedUsers} user(s)`,
                        );
                        void load();
                      } catch (err) {
                        message.error(
                          err instanceof Error
                            ? err.message
                            : "Reminder failed",
                        );
                      }
                    }}
                  >
                    {t("infoSurvey.detail.sendReminder")}
                  </Button>
                </>
              ) : null}
              {isOwner &&
              ["open", "in_progress", "under_review", "completed"].includes(
                request.status,
              ) ? (
                <Button onClick={() => setConvertOpen(true)}>
                  {t("infoSurvey.detail.convert")}
                </Button>
              ) : null}
              <Dropdown
                menu={{
                  items: [
                    {
                      key: "duplicate",
                      label: t("infoSurvey.detail.duplicateDraft"),
                      icon: <CopyOutlined />,
                      onClick: () => void action("duplicate"),
                    },
                    ...(isOwner &&
                    !["closed", "cancelled", "completed"].includes(
                      request.status,
                    )
                      ? [
                          {
                            key: "cancel",
                            label: t("infoSurvey.detail.cancelRequest"),
                            danger: true,
                            onClick: () => void action("cancel"),
                          },
                        ]
                      : []),
                    ...(isOwner &&
                    !["closed", "cancelled"].includes(request.status)
                      ? [
                          {
                            key: "close",
                            label: t("infoSurvey.detail.closeRequest"),
                            onClick: () => void action("close"),
                          },
                        ]
                      : []),
                  ],
                }}
              >
                <Button>
                  {t("infoSurvey.detail.moreActions")} <MoreOutlined />
                </Button>
              </Dropdown>
            </Space>
          ) : undefined
        }
      />
      {request.status === "draft" ? (
        <AlertInfo text="{t('infoSurvey.detail.draftHint')}" />
      ) : null}
      <Tabs activeKey={activeTab} onChange={setTab} items={tabs} />

      <ReviewDrawer
        responseId={reviewResponseId}
        onClose={() => setReviewResponseId(null)}
        onChanged={() => void load()}
      />

      <Modal
        title={t("infoSurvey.detail.editTitle")}
        open={editOpen}
        onCancel={() => setEditOpen(false)}
        onOk={async () => {
          try {
            await api.updateRequest({
              id,
              body: {
                title: editTitle,
                description: editDesc,
                purpose: editPurpose,
                priority: editPriority,
                dueDate: editDue?.toISOString(),
              },
            });
            message.success(t("infoSurvey.toast.draftSaved"));
            setEditOpen(false);
            void load();
          } catch (err) {
            message.error(err instanceof Error ? err.message : "Update failed");
          }
        }}
      >
        <Space direction="vertical" style={{ width: "100%" }}>
          <Input
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            placeholder={t("infoSurvey.detail.titlePh")}
          />
          <Input.TextArea
            rows={2}
            value={editDesc}
            onChange={(e) => setEditDesc(e.target.value)}
            placeholder={t("infoSurvey.builder.descriptionPh")}
          />
          <Input.TextArea
            rows={2}
            value={editPurpose}
            onChange={(e) => setEditPurpose(e.target.value)}
            placeholder={t("infoSurvey.detail.purpose")}
          />
          <Select
            value={editPriority}
            onChange={setEditPriority}
            options={["low", "normal", "high", "urgent"].map((v) => ({
              value: v,
              label: t(`infoSurvey.priority.${v}` as never),
            }))}
          />
          <DatePicker
            style={{ width: "100%" }}
            value={editDue}
            onChange={setEditDue}
            placeholder={t("infoSurvey.requests.dueDate")}
          />
        </Space>
      </Modal>

      <Modal
        title={t("infoSurvey.detail.extendTitle")}
        open={extendOpen}
        onCancel={() => setExtendOpen(false)}
        onOk={async () => {
          if (!newDue) {
            message.warning("Pick a new due date");
            return;
          }
          try {
            await api.extendDeadline({ id, dueDate: newDue.toISOString() });
            message.success(t("infoSurvey.toast.deadlineExtended"));
            setExtendOpen(false);
            void load();
          } catch (err) {
            message.error(err instanceof Error ? err.message : "Failed");
          }
        }}
      >
        <DatePicker
          style={{ width: "100%" }}
          value={newDue}
          onChange={setNewDue}
          placeholder={t("infoSurvey.detail.newDuePh")}
        />
      </Modal>

      <Modal
        title={t("infoSurvey.detail.addTitle")}
        open={addOpen}
        onCancel={() => setAddOpen(false)}
        onOk={async () => {
          if (!addPicked.length) {
            message.warning("Select at least one recipient");
            return;
          }
          try {
            const field =
              addKind === "user"
                ? "users"
                : addKind === "supplier"
                  ? "suppliers"
                  : "orgUnits";
            const res = await api.addRecipients({
              id,
              body: { [field]: addPicked.map((p) => p.id) },
            });
            message.success(
              `${res.added} recipient(s) added (duplicates skipped)`,
            );
            setAddOpen(false);
            setAddPicked([]);
            void load();
          } catch (err) {
            message.error(
              err instanceof Error ? err.message : "Failed to add recipients",
            );
          }
        }}
      >
        <Space direction="vertical" style={{ width: "100%" }}>
          <Select
            style={{ width: "100%" }}
            value={addKind}
            onChange={(v) => {
              setAddKind(v);
              setAddPicked([]);
            }}
            options={[
              { value: "user", label: t("infoSurvey.create.users") },
              { value: "supplier", label: t("infoSurvey.create.suppliers") },
              {
                value: "org_unit",
                label: t("infoSurvey.create.teamsOrgUnits"),
              },
            ]}
          />
          <MultiDirectorySelect
            kind={
              addKind === "user"
                ? "users"
                : addKind === "supplier"
                  ? "suppliers"
                  : "org-units"
            }
            placeholder={t("infoSurvey.detail.searchRecipients")}
            value={addPicked}
            onChange={setAddPicked}
          />
          <Typography.Text type="secondary">
            {t("infoSurvey.detail.addHint")}
          </Typography.Text>
        </Space>
      </Modal>

      <Modal
        title={t("infoSurvey.detail.convertTitle")}
        open={convertOpen}
        onCancel={() => setConvertOpen(false)}
        onOk={async () => {
          try {
            const res = await api.convertRequest({
              id,
              targetKind: convertKind,
              note: convertNote,
            });
            message.success(res.message);
            setConvertOpen(false);
            void load();
          } catch (err) {
            message.error(
              err instanceof Error ? err.message : "Conversion failed",
            );
          }
        }}
        okText={t("infoSurvey.detail.convertOk")}
      >
        <Space direction="vertical" style={{ width: "100%" }}>
          <Typography.Text>
            {t("infoSurvey.detail.convertDesc")}
          </Typography.Text>
          <Select
            style={{ width: "100%" }}
            value={convertKind}
            onChange={setConvertKind}
            options={[
              {
                value: "purchase_requisition",
                label: t("infoSurvey.convert.purchase_requisition"),
              },
              { value: "rfq", label: t("infoSurvey.convert.rfq") },
              {
                value: "demand_planning",
                label: t("infoSurvey.convert.demand_planning"),
              },
              {
                value: "supplier_qualification",
                label: t("infoSurvey.convert.supplier_qualification"),
              },
              {
                value: "supplier_profile_update",
                label: t("infoSurvey.convert.supplier_profile_update"),
              },
            ]}
          />
          <Input.TextArea
            rows={2}
            value={convertNote}
            onChange={(e) => setConvertNote(e.target.value)}
            placeholder={t("infoSurvey.detail.notePh")}
          />
        </Space>
      </Modal>
    </div>
  );
}

function AlertInfo({ text }: { text: string }) {
  return (
    <div
      style={{
        background: "#e6f4ff",
        border: "1px solid #91caff",
        borderRadius: 8,
        padding: "8px 12px",
        marginBottom: 12,
      }}
    >
      <Typography.Text>{text}</Typography.Text>
    </div>
  );
}
