import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  App as AntApp,
  Button,
  Card,
  Col,
  Flex,
  Input,
  Row,
  Space,
  Tag,
  Timeline,
  Typography,
} from "antd";
import type { TableColumnsType } from "antd";
import { useApprovalInstancesApi } from "../api/approval-instances";
import { useEmployeesApi } from "../api/employees";
import { usePurchaseOrdersApi } from "../api/purchase-orders";
import { usePurchaseRequisitionsApi } from "../api/purchase-requisitions";
import { useI18n } from "../i18n/LocaleProvider";
import type {
  ApprovalEvent,
  ApprovalInstance,
  ApprovalTask,
} from "../types/approval";
import { formatDate, formatMoney } from "../utils/format";
import { KeywordSearchPanel } from "./ui/CollapsibleSearchPanel";
import { TableToolbar } from "./ui/TableToolbar";
import { SemanticTag, StatusTag } from "./layout/StatusTag";
import { confirmDialog } from "./ui/ConfirmDialog";
import { EnterpriseTable } from "./ui/EnterpriseTable";
import { ErrorState } from "./ui/ErrorState";
import { LoadingSkeleton } from "./ui/LoadingSkeleton";
import { StatCard } from "./ui/StatCard";
import { TabStrip } from "./ui/TabStrip";
import { ApprovalInboxTab } from "../types/enums";
import type { MessageKey } from "../i18n/messages";

type AuthSession = {
  token: string;
  tenantId: string;
  email: string;
};

type Props = {
  session: AuthSession;
  onSignOut: () => void;
  embedded?: boolean;
  variant?: "legacy" | "figma";
};

const INBOX_TABS: { id: ApprovalInboxTab; labelKey: MessageKey }[] = [
  { id: ApprovalInboxTab.Pending, labelKey: "approvals.tab.pending" },
  { id: ApprovalInboxTab.Delegated, labelKey: "approvals.tab.delegated" },
  { id: ApprovalInboxTab.History, labelKey: "approvals.tab.history" },
];

function documentLink(documentType: string, documentId: string): string | null {
  if (documentType === "purchase_requisition") {
    return `/buyer/purchase-requisitions/${documentId}`;
  }
  if (documentType === "purchase_order") {
    return `/buyer/purchase-orders/${documentId}`;
  }
  return null;
}

export function ApprovalInbox({ session, onSignOut, embedded }: Props) {
  const {
    listApprovalInbox,
    listApprovalHistory,
    getApprovalInstance,
    listApprovalInstanceEvents,
    actOnApprovalTask,
  } = useApprovalInstancesApi();
  const { listEmployeeDirectoryUsers, listEmployeeProfiles } =
    useEmployeesApi();
  const { getPurchaseRequisition } = usePurchaseRequisitionsApi();
  const { getPurchaseOrder } = usePurchaseOrdersApi();
  const { message } = AntApp.useApp();
  const { t, locale } = useI18n();
  const { token } = session;

  const [inbox, setInbox] = useState<ApprovalTask[]>([]);
  const [historyTasks, setHistoryTasks] = useState<ApprovalTask[]>([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [approverEmails, setApproverEmails] = useState<Map<string, string>>(
    new Map(),
  );
  const [actorLabels, setActorLabels] = useState<Map<string, string>>(
    new Map(),
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ApprovalInstance | null>(null);
  const [docNumber, setDocNumber] = useState<string | null>(null);
  const [events, setEvents] = useState<ApprovalEvent[]>([]);
  const [comment, setComment] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [searchDraft, setSearchDraft] = useState("");

  function applySearch() {
    setSearch(searchDraft.trim());
  }

  function resetSearch() {
    setSearchDraft("");
    setSearch("");
  }
  const [activeTab, setActiveTab] = useState<ApprovalInboxTab>(
    ApprovalInboxTab.Pending,
  );

  const loadInbox = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rows, users, profiles] = await Promise.all([
        listApprovalInbox(),
        listEmployeeDirectoryUsers(),
        listEmployeeProfiles().catch(() => []),
      ]);
      setInbox(rows);
      setApproverEmails(new Map(users.map((user) => [user.id, user.email])));
      const profileByUserId = new Map(
        profiles.map((profile) => [profile.userId, profile]),
      );
      setActorLabels(
        new Map(
          users.map((user) => {
            const profile = profileByUserId.get(user.id);
            return [
              user.id,
              profile?.fullName
                ? `${profile.fullName} \u00b7 ${user.email}`
                : user.email,
            ] as const;
          }),
        ),
      );
      if (rows.length === 0) {
        setSelectedTaskId(null);
        setDetail(null);
        setDocNumber(null);
        setEvents([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load inbox");
    } finally {
      setLoading(false);
    }
  }, [
    token,
    listApprovalInbox,
    listEmployeeDirectoryUsers,
    listEmployeeProfiles,
  ]);

  useEffect(() => {
    void loadInbox();
  }, [loadInbox]);

  useEffect(() => {
    if (activeTab !== ApprovalInboxTab.History || historyLoaded || !token)
      return;
    let cancelled = false;
    void listApprovalHistory()
      .then((rows) => {
        if (!cancelled) {
          setHistoryTasks(rows);
          setHistoryLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) setHistoryLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, historyLoaded, token, listApprovalHistory]);

  const filteredInbox = useMemo(() => {
    let rows = inbox;
    if (activeTab === ApprovalInboxTab.Delegated) {
      rows = rows.filter((item) => item.delegatedToRole);
    } else if (activeTab === ApprovalInboxTab.History) {
      const q = search.trim().toLowerCase();
      if (!q) return historyTasks;
      return historyTasks.filter(
        (item) =>
          item.approverRole.toLowerCase().includes(q) ||
          item.status.toLowerCase().includes(q) ||
          item.instanceId.toLowerCase().includes(q) ||
          item.id.toLowerCase().includes(q),
      );
    }
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (item) =>
        item.approverRole.toLowerCase().includes(q) ||
        (item.approverUserId
          ? approverEmails.get(item.approverUserId)?.toLowerCase().includes(q)
          : false) ||
        item.instanceId.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q),
    );
  }, [inbox, historyTasks, activeTab, search, approverEmails]);

  const kpis = useMemo(
    () => [
      {
        label: t("approvals.kpi.assigned"),
        value: String(inbox.length),
        hint: t("approvals.kpi.assignedHint"),
      },
      {
        label: t("approvals.kpi.dueSoon"),
        value: "—",
        hint: t("approvals.kpi.dueSoonHint"),
      },
      {
        label: t("approvals.kpi.delegated"),
        value: String(inbox.filter((item) => item.delegatedToRole).length),
        hint: t("approvals.kpi.delegatedHint"),
      },
      {
        label: t("approvals.kpi.completed"),
        value: historyLoaded ? String(historyTasks.length) : "\u2014",
        hint: t("approvals.kpi.completedHint"),
      },
    ],
    [inbox, historyTasks, historyLoaded, t],
  );

  async function openTask(task: ApprovalTask): Promise<void> {
    setSelectedTaskId(task.id);
    setDocNumber(null);
    setError(null);
    try {
      const [inst, timeline] = await Promise.all([
        getApprovalInstance(task.instanceId),
        listApprovalInstanceEvents(task.instanceId),
      ]);
      setDetail(inst);
      setEvents(timeline);

      if (inst.documentType === "purchase_requisition") {
        void getPurchaseRequisition(inst.documentId)
          .then((pr) => setDocNumber(pr.documentNumber))
          .catch(() => undefined);
      } else if (inst.documentType === "purchase_order") {
        void getPurchaseOrder(inst.documentId)
          .then((po) => setDocNumber(po.documentNumber))
          .catch(() => undefined);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load detail");
    }
  }

  async function runAction(
    action: "approve" | "reject" | "return",
  ): Promise<void> {
    if (!selectedTaskId) return;
    if (action !== "approve" && !comment.trim()) {
      setError(t("approvals.commentRequired"));
      return;
    }
    setActionBusy(true);
    setError(null);
    try {
      const idempotencyKey = `ui-${action}-${selectedTaskId}-${Date.now()}`;
      await actOnApprovalTask(
        selectedTaskId,
        action,
        idempotencyKey,
        comment || undefined,
      );
      setComment("");
      message.success(t("approvals.actionSuccess"));
      await loadInbox();
      setSelectedTaskId(null);
      setDetail(null);
      setDocNumber(null);
      setEvents([]);
      setHistoryLoaded(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setActionBusy(false);
    }
  }

  function handleActionClick(action: "approve" | "reject" | "return"): void {
    if (action === "approve") {
      void runAction("approve");
      return;
    }
    if (!comment.trim()) {
      setError(t("approvals.commentRequired"));
      return;
    }
    confirmDialog({
      title:
        action === "reject"
          ? t("approvals.confirmRejectTitle")
          : t("approvals.confirmReturnTitle"),
      content:
        action === "reject"
          ? t("approvals.confirmRejectDesc")
          : t("approvals.confirmReturnDesc"),
      okText:
        action === "reject" ? t("approvals.reject") : t("approvals.return"),
      cancelText: t("common.cancel"),
      danger: action === "reject",
      onOk: () => runAction(action),
    });
  }

  const selectedTask = inbox.find((item) => item.id === selectedTaskId);
  const canAct =
    !!selectedTaskId &&
    !!detail &&
    detail.tasks.some(
      (item) => item.id === selectedTaskId && item.status === "pending",
    );

  const docHref =
    detail && documentLink(detail.documentType, detail.documentId);

  const formatDocType = (docType: string) => {
    if (docType === "purchase_requisition")
      return t("docType.purchase_requisition");
    if (docType === "purchase_order") return t("docType.purchase_order");
    return docType.replaceAll("_", " ");
  };

  const columns: TableColumnsType<ApprovalTask> = [
    {
      title: t("approvals.col.task"),
      key: "task",
      render: (_, task) => (
        <Button type="link" onClick={() => void openTask(task)}>
          #{task.stepIndex} ·{" "}
          {approverEmails.get(task.approverUserId ?? "") ?? task.approverRole}
        </Button>
      ),
    },
    {
      title: t("approvals.col.role"),
      dataIndex: "approverRole",
      key: "role",
    },
    {
      title: t("approvals.col.step"),
      dataIndex: "stepIndex",
      key: "step",
      width: 72,
    },
    {
      title: t("approvals.col.status"),
      dataIndex: "status",
      key: "status",
      render: (s: string) => <StatusTag status={s} />,
    },
  ];

  return (
    <div className="approval-inbox-layout">
      {!embedded ? (
        <Flex justify="space-between" align="center">
          <Typography.Text type="secondary">
            <strong>{session.email}</strong>
          </Typography.Text>
          <Space>
            <Button onClick={() => void loadInbox()}>
              {t("common.refresh")}
            </Button>
            <Button onClick={onSignOut}>{t("shell.signOut")}</Button>
          </Space>
        </Flex>
      ) : null}

      <TabStrip
        tabs={INBOX_TABS.map((tab) => ({ id: tab.id, label: t(tab.labelKey) }))}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as ApprovalInboxTab)}
      />

      {loading && inbox.length === 0 ? (
        <LoadingSkeleton
          variant="dashboard"
          showHeader={false}
          tabs={0}
          statCards={4}
          summaryItems={0}
        />
      ) : (
        <Row className="approval-kpi-row" gutter={[12, 12]}>
          {kpis.map((k) => (
            <Col xs={24} sm={12} lg={6} key={k.label}>
              <StatCard label={k.label} value={k.value} hint={k.hint} />
            </Col>
          ))}
        </Row>
      )}

      {error ? (
        <ErrorState message={error} onRetry={() => void loadInbox()} />
      ) : null}

      <KeywordSearchPanel
        value={searchDraft}
        onChange={setSearchDraft}
        onSearch={applySearch}
        onReset={resetSearch}
        loading={loading}
        placeholder={t("pr.search")}
      />

      <div className="inbox-split">
        <Card className="approval-queue-card" variant="borderless">
          <TableToolbar
            onRefresh={() => void loadInbox()}
            refreshLoading={loading}
          />

          {
            <EnterpriseTable<ApprovalTask>
              rowKey="id"
              loading={loading}
              columns={columns}
              dataSource={filteredInbox}
              rowClassName={(row) =>
                selectedTaskId === row.id ? "ant-table-row-selected" : ""
              }
              emptyText={
                activeTab === ApprovalInboxTab.History
                  ? t("approvals.historyEmpty")
                  : t("approvals.empty")
              }
              pagination={false}
            />
          }
        </Card>

        <Card
          className="approval-detail-card"
          title={t("approvals.detailTitle")}
          variant="borderless"
        >
          {!detail || !selectedTask ? (
            <Typography.Text type="secondary">
              {t("approvals.selectHint")}
            </Typography.Text>
          ) : (
            <Space direction="vertical" size="middle" style={{ width: "100%" }}>
              <Space wrap aria-label="Workflow steps">
                {detail.tasks.map((taskItem) => (
                  <Tag key={taskItem.id}>
                    {String(taskItem.stepIndex).padStart(2, "0")} ·{" "}
                    {approverEmails.get(taskItem.approverUserId ?? "") ??
                      taskItem.approverRole}{" "}
                    <StatusTag status={taskItem.status} />
                  </Tag>
                ))}
              </Space>
              <Row gutter={16}>
                <Col xs={24} md={12}>
                  <Card
                    size="small"
                    title={t("approvals.sourceDoc")}
                    variant="borderless"
                  >
                    <Typography.Paragraph style={{ marginBottom: 4 }}>
                      <strong>
                        {docNumber ?? formatDocType(detail.documentType)}
                      </strong>
                      {docNumber
                        ? ` (${formatDocType(detail.documentType)})`
                        : ""}
                    </Typography.Paragraph>
                    <Typography.Text type="secondary">
                      {detail.workflowName} ·{" "}
                      {formatMoney(detail.amount, "VND", locale)}
                    </Typography.Text>
                    {docHref ? (
                      <div style={{ marginTop: 8 }}>
                        <Link to={docHref}>
                          <Button size="small">{t("approvals.openDoc")}</Button>
                        </Link>
                      </div>
                    ) : null}
                  </Card>
                </Col>
                <Col xs={24} md={12}>
                  <Card
                    size="small"
                    title={t("approvals.eligibility")}
                    variant="borderless"
                  >
                    <Typography.Text type="secondary">
                      {selectedTask.approverRole}
                      {selectedTask.delegatedToRole
                        ? ` · ${selectedTask.delegatedToRole}`
                        : ""}
                    </Typography.Text>
                    <div style={{ marginTop: 8 }}>
                      <SemanticTag
                        tone={canAct ? "processing" : "neutral"}
                        size="compact"
                      >
                        {canAct
                          ? t("approvals.awaiting")
                          : t("approvals.viewOnly")}
                      </SemanticTag>
                    </div>
                  </Card>
                </Col>
              </Row>

              {events.length > 0 ? (
                <Timeline
                  items={events.map((ev) => ({
                    key: ev.id,
                    children: (
                      <>
                        <Typography.Text strong>
                          {actorLabels.get(ev.actorUserId) ??
                            approverEmails.get(ev.actorUserId) ??
                            `${ev.actorUserId.slice(0, 8)}\u2026`}
                        </Typography.Text>
                        <Typography.Text>{` \u2014 ${ev.actionType}`}</Typography.Text>
                        {ev.comment ? ` \u2014 ${ev.comment}` : ""}
                        <br />
                        <Typography.Text type="secondary">
                          {formatDate(ev.createdAt, locale, true)}
                        </Typography.Text>
                      </>
                    ),
                  }))}
                />
              ) : null}

              <div>
                <Typography.Text>{t("approvals.commentLabel")}</Typography.Text>
                <Input.TextArea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={t("approvals.commentPh")}
                  style={{ marginTop: 8 }}
                />
              </div>

              {canAct ? (
                <Space wrap>
                  <Button
                    type="primary"
                    loading={actionBusy}
                    onClick={() => handleActionClick("approve")}
                  >
                    {t("approvals.approve")}
                  </Button>
                  <Button
                    loading={actionBusy}
                    onClick={() => handleActionClick("return")}
                  >
                    {t("approvals.return")}
                  </Button>
                  <Button
                    danger
                    loading={actionBusy}
                    onClick={() => handleActionClick("reject")}
                  >
                    {t("approvals.reject")}
                  </Button>
                </Space>
              ) : null}
            </Space>
          )}
        </Card>
      </div>
    </div>
  );
}
