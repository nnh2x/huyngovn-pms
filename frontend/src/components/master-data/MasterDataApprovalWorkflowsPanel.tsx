import {
  useApprovalWorkflowsApi,
  APPROVAL_DOCUMENT_TYPES,
  type ApprovalWorkflowDetail,
} from "../../api/approval-workflows";
import { useEmployeesApi } from "../../api/employees";
import { useOrganizationApi, type OrgUnit } from "../../api/organization";
import { useCostCentersApi, type CostCenter } from "../../api/cost-centers";
import { formatMoney } from "../../utils/format";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Alert,
  App as AntApp,
  Button,
  Col,
  Descriptions,
  Divider,
  Drawer,
  Flex,
  Form,
  Input,
  Row,
  Select,
  Space,
  Steps,
  Typography,
} from "antd";
import {
  DeleteOutlined,
  DownOutlined,
  EditOutlined,
  EyeOutlined,
  FileAddOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  RightOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { useI18n } from "../../i18n/LocaleProvider";
import type { MessageKey } from "../../i18n/messages";
import { Badge } from "../ui/Badge";
import { ApprovalStepsTree } from "../approval/ApprovalStepsTree";
import { EnterpriseTable } from "../ui/EnterpriseTable";
import { ApprovalDocumentType } from "../../types/enums";
import {
  useToken,
  IconActionButton,
  MasterPanel,
  MasterToolbar,
  SectionTitle,
} from "./shared";
import { KeywordSearchPanel } from "../ui/CollapsibleSearchPanel";

type WorkflowRow = Awaited<
  ReturnType<
    ReturnType<typeof useApprovalWorkflowsApi>["listApprovalWorkflows"]
  >
>[number];
type WorkflowLevel = { stepIndex: number; approverUserIds: string[] };

const DOC_LABEL_KEYS: Record<string, MessageKey> = {
  purchase_requisition: "docType.purchase_requisition",
  purchase_order: "docType.purchase_order",
};

/**
 * Approval-workflow master data — template-style sections inside one
 * panel: typed table, step detail in a Drawer, create form on a proper
 * grid, and the match tester as its own block with an Alert result.
 * All API calls and state logic are unchanged from the previous layout.
 */
export function MasterDataApprovalWorkflowsPanel() {
  const {
    listApprovalWorkflowsPaged,
    createApprovalWorkflow,
    updateApprovalWorkflow,
    activateApprovalWorkflow,
    getApprovalWorkflow,
    newVersionApprovalWorkflow,
    matchApprovalWorkflow,
  } = useApprovalWorkflowsApi();
  const { listEmployeeDirectoryUsers, listEmployeeProfiles } =
    useEmployeesApi();
  const { listOrgUnits, listMemberships } = useOrganizationApi();
  const { listCostCenters } = useCostCentersApi();

  const token = useToken();
  const { t, locale } = useI18n();
  const { message } = AntApp.useApp();
  const [rows, setRows] = useState<WorkflowRow[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [total, setTotal] = useState(0);
  const [keywordDraft, setKeywordDraft] = useState("");
  const [keyword, setKeyword] = useState("");
  const [orgUnits, setOrgUnits] = useState<OrgUnit[]>([]);
  const [costCenters, setCostCenters] = useState<CostCenter[]>([]);
  const [orgUnitId, setOrgUnitId] = useState<string | undefined>(undefined);
  const [costCenterId, setCostCenterId] = useState<string | undefined>(
    undefined,
  );
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [matchOrgUnitId, setMatchOrgUnitId] = useState<string | undefined>(
    undefined,
  );
  const [matchCostCenterId, setMatchCostCenterId] = useState<
    string | undefined
  >(undefined);
  /** Member user ids of the selected department; null = global (all approvers). */
  const [deptMemberIds, setDeptMemberIds] = useState<string[] | null>(null);
  const [approvers, setApprovers] = useState<
    Awaited<ReturnType<typeof listEmployeeDirectoryUsers>>
  >([]);
  const [profileByUserId, setProfileByUserId] = useState<
    Record<
      string,
      { fullName: string; employeeCode: string; jobTitle: string | null }
    >
  >({});
  const [name, setName] = useState("");
  const [documentType, setDocumentType] = useState<ApprovalDocumentType>(
    ApprovalDocumentType.PurchaseRequisition,
  );
  const [steps, setSteps] = useState<WorkflowLevel[]>([
    { stepIndex: 1, approverUserIds: [""] },
  ]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formDrawerOpen, setFormDrawerOpen] = useState(false);
  const [expandedWorkflowKeys, setExpandedWorkflowKeys] = useState<string[]>(
    [],
  );
  const [workflowStepsById, setWorkflowStepsById] = useState<
    Record<string, ApprovalWorkflowDetail["steps"]>
  >({});
  const [collapsedEditLevels, setCollapsedEditLevels] = useState<Set<number>>(
    new Set(),
  );
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Awaited<
    ReturnType<typeof getApprovalWorkflow>
  > | null>(null);
  const [matchAmount, setMatchAmount] = useState("1000.00");
  const [matchResult, setMatchResult] = useState<{
    matched: boolean;
    text: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [workflowsRes, users, units, centers, profiles] = await Promise.all(
        [
          listApprovalWorkflowsPaged({
            page,
            limit: pageSize,
            status: "active",
            search: keyword.trim() || undefined,
          }),
          listEmployeeDirectoryUsers(),
          listOrgUnits({ limit: 100 }).catch(() => ({ data: [] as OrgUnit[] })),
          listCostCenters().catch(() => [] as CostCenter[]),
          listEmployeeProfiles().catch(() => []),
        ],
      );
      setRows(workflowsRes.data);
      setTotal(workflowsRes.meta.total);
      if (
        workflowsRes.data.length === 0 &&
        workflowsRes.meta.total > 0 &&
        page > 1
      )
        setPage(page - 1);
      setOrgUnits(units.data);
      setCostCenters(centers);
      setProfileByUserId(
        Object.fromEntries(
          profiles.map((p) => [
            p.userId,
            {
              fullName: p.fullName,
              employeeCode: p.employeeCode,
              jobTitle: p.jobTitle,
            },
          ]),
        ),
      );
      setApprovers(
        users.filter(
          (user) => user.role === "buyer" && user.accountStatus === "active",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [
    token,
    page,
    pageSize,
    keyword,
    listApprovalWorkflowsPaged,
    listEmployeeDirectoryUsers,
    listOrgUnits,
    listCostCenters,
    listEmployeeProfiles,
  ]);

  function applySearch() {
    setKeyword(keywordDraft.trim());
    setPage(1);
  }

  function resetSearch() {
    setKeywordDraft("");
    setKeyword("");
    setPage(1);
  }

  // When a department scope is chosen, approvers narrow to that
  // department's own members; global workflows keep the full list.
  useEffect(() => {
    if (!token || !orgUnitId) {
      setDeptMemberIds(null);
      return;
    }
    let cancelled = false;
    void listMemberships(orgUnitId)
      .then((members) => {
        if (!cancelled) {
          setDeptMemberIds(
            members
              .filter((m) => m.accountStatus === "active")
              .map((m) => m.userId),
          );
        }
      })
      .catch(() => {
        if (!cancelled) setDeptMemberIds([]);
      });
    return () => {
      cancelled = true;
    };
  }, [token, orgUnitId, listMemberships]);

  const visibleApprovers = deptMemberIds
    ? approvers.filter((a) => deptMemberIds.includes(a.id))
    : approvers;

  useEffect(() => {
    void load().catch((e) => setError(String(e)));
  }, [load]);

  useEffect(() => {
    if (!token || !detailId) {
      setDetail(null);
      return;
    }
    void getApprovalWorkflow(detailId)
      .then(setDetail)
      .catch((e) => setError(String(e)));
  }, [token, detailId, getApprovalWorkflow]);

  const docLabel = (value: string) => {
    const key = DOC_LABEL_KEYS[value];
    return key ? t(key) : value.replace(/_/g, " ");
  };

  function resetForm() {
    setEditingId(null);
    setName("");
    setDocumentType(ApprovalDocumentType.PurchaseRequisition);
    setOrgUnitId(undefined);
    setCostCenterId(undefined);
    setMinAmount("");
    setMaxAmount("");
    setSteps([{ stepIndex: 1, approverUserIds: [""] }]);
  }

  function openCreate() {
    resetForm();
    setFormDrawerOpen(true);
  }

  function closeForm() {
    setFormDrawerOpen(false);
    resetForm();
  }

  async function startEdit(id: string): Promise<void> {
    if (!token) return;
    try {
      const detail = await getApprovalWorkflow(id);
      const byLevel = new Map<number, string[]>();
      for (const step of detail.steps) {
        const list = byLevel.get(step.stepIndex) ?? [];
        list.push(step.approverUserId ?? "");
        byLevel.set(step.stepIndex, list);
      }
      setEditingId(detail.id);
      setDocumentType(detail.documentType as ApprovalDocumentType);
      setName(detail.name);
      setOrgUnitId(detail.orgUnitId ?? undefined);
      setCostCenterId(detail.costCenterId ?? undefined);
      setMinAmount(detail.minAmount ?? "");
      setMaxAmount(detail.maxAmount ?? "");
      setSteps(
        [...byLevel.entries()]
          .sort((a, b) => a[0] - b[0])
          .map(([stepIndex, approverUserIds]) => ({
            stepIndex,
            approverUserIds,
          })),
      );
      setError(null);
      setFormDrawerOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    }
  }

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    if (steps.some((step) => step.approverUserIds.some((id) => !id))) {
      setError(t("workflows.selectApprover"));
      return;
    }
    const min = minAmount.trim();
    const max = maxAmount.trim();
    if (min && max && Number(min) > Number(max)) {
      setError(t("workflows.amountRangeInvalid"));
      return;
    }
    setBusy(true);
    try {
      const stepPayload = steps.flatMap((step) =>
        step.approverUserIds.map((approverUserId) => ({
          stepIndex: step.stepIndex,
          approverUserId,
          approverRole:
            approvers.find((approver) => approver.id === approverUserId)
              ?.role ?? "buyer",
        })),
      );
      if (editingId) {
        await updateApprovalWorkflow(editingId, {
          documentType,
          name: name.trim(),
          orgUnitId: orgUnitId ?? null,
          costCenterId: costCenterId ?? null,
          minAmount: min || null,
          maxAmount: max || null,
          steps: stepPayload,
        });
        message.success(t("common.updatedSuccess"));
      } else {
        const created = await createApprovalWorkflow({
          documentType,
          name: name.trim(),
          orgUnitId,
          costCenterId,
          minAmount: min || undefined,
          maxAmount: max || undefined,
          steps: stepPayload,
        });
        if (created?.id) {
          await activateApprovalWorkflow(created.id);
        }
        message.success(t("common.createdSuccess"));
      }
      const wasEditing = editingId;
      resetForm();
      setFormDrawerOpen(false);
      if (!wasEditing && page !== 1) setPage(1);
      else await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function activate(id: string): Promise<void> {
    if (!token) return;
    setBusy(true);
    try {
      await activateApprovalWorkflow(id);
      message.success(t("common.updatedSuccess"));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Activate failed");
    } finally {
      setBusy(false);
    }
  }

  async function bumpVersion(record: WorkflowRow): Promise<void> {
    if (!token) return;
    setBusy(true);
    try {
      const created = await newVersionApprovalWorkflow(record.id);
      message.success(t("common.createdSuccess"));
      await load();
      if (created?.id) await startEdit(created.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "New version failed";
      // A draft for this lineage already exists: open it for editing
      // instead of surfacing a dead-end error.
      // The table only holds active workflows now — look the draft up
      // server-side instead of searching the loaded page.
      const drafts = await listApprovalWorkflowsPaged({
        page: 1,
        limit: 200,
        status: "draft",
      }).catch(() => null);
      const existingDraft = drafts?.data.find(
        (r) => r.name === record.name && r.documentType === record.documentType,
      );
      if (msg.includes("draft version already exists") && existingDraft) {
        setError(null);
        await startEdit(existingDraft.id);
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  }

  async function runMatch(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      const hit = await matchApprovalWorkflow({
        documentType,
        amount: matchAmount.trim(),
        orgUnitId: matchOrgUnitId,
        costCenterId: matchCostCenterId,
      });
      setMatchResult(
        hit
          ? { matched: true, text: `${hit.name} · v${hit.version}` }
          : { matched: false, text: t("workflows.noMatch") },
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Match failed");
    } finally {
      setBusy(false);
    }
  }

  const columns: ColumnsType<WorkflowRow> = [
    {
      title: t("workflows.documentType"),
      dataIndex: "documentType",
      key: "documentType",
      width: 150,
      render: (value: string) => docLabel(value),
    },
    {
      title: t("master.field.name"),
      dataIndex: "name",
      key: "name",
      width: 240,
      ellipsis: true,
    },
    {
      title: t("workflows.scope"),
      key: "scope",
      width: 200,
      render: (_, record) => {
        const unit = record.orgUnitId
          ? orgUnits.find((u) => u.id === record.orgUnitId)
          : undefined;
        const center = record.costCenterId
          ? costCenters.find((c) => c.id === record.costCenterId)
          : undefined;
        if (!unit && !center) {
          return (
            <Typography.Text type="secondary">
              {t("workflows.scopeGlobal")}
            </Typography.Text>
          );
        }
        return (
          <Flex vertical gap={0}>
            {unit ? (
              <Typography.Text>{`${unit.code} · ${unit.name}`}</Typography.Text>
            ) : (
              <Typography.Text type="secondary">
                {t("workflows.scopeGlobal")}
              </Typography.Text>
            )}
            {center ? (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {`${t("nav.costCenters")}: ${center.code} · ${center.name}`}
              </Typography.Text>
            ) : null}
          </Flex>
        );
      },
    },
    {
      title: `${t("workflows.minAmount")} – ${t("workflows.maxAmount")}`,
      key: "amountRange",
      width: 170,
      align: "right",
      render: (_, record) =>
        record.minAmount || record.maxAmount
          ? `${record.minAmount ? formatMoney(record.minAmount, "VND", locale) : "—"} – ${
              record.maxAmount
                ? formatMoney(record.maxAmount, "VND", locale)
                : "∞"
            }`
          : "—",
    },
    {
      title: t("workflows.col.version"),
      dataIndex: "version",
      key: "version",
      width: 100,
      align: "center",
      render: (value: number) => `v${value}`,
    },
    {
      title: t("common.status"),
      dataIndex: "status",
      key: "status",
      width: 120,
      render: (value: string) => <Badge status={value} />,
    },
    {
      title: t("common.actions"),
      key: "actions",
      width: 140,
      align: "right",
      render: (_, record) => (
        <Space size="small">
          <IconActionButton
            size="small"
            icon={<EyeOutlined />}
            label={t("workflows.stepsView")}
            onClick={() => setDetailId(record.id)}
          />
          {record.status === "draft" ? (
            <>
              <IconActionButton
                size="small"
                icon={<EditOutlined />}
                label={t("common.edit")}
                disabled={busy}
                onClick={() => void startEdit(record.id)}
              />
              <IconActionButton
                size="small"
                type="primary"
                icon={<PlayCircleOutlined />}
                label={t("workflows.activate")}
                disabled={busy}
                onClick={() => void activate(record.id)}
              />
            </>
          ) : null}
          {record.status === "active" ? (
            <IconActionButton
              size="small"
              type="primary"
              icon={<EditOutlined />}
              label={t("common.edit")}
              disabled={busy}
              onClick={() => void startEdit(record.id)}
            />
          ) : null}
          {record.status === "retired" ? (
            <IconActionButton
              size="small"
              icon={<FileAddOutlined />}
              label={t("workflows.newVersion")}
              disabled={busy}
              onClick={() => void bumpVersion(record)}
            />
          ) : null}
        </Space>
      ),
    },
  ];

  const sortedDetailSteps = detail
    ? [...detail.steps].sort((a, b) => a.stepIndex - b.stepIndex)
    : [];

  const toTreeLevels = (steps: ApprovalWorkflowDetail["steps"]) =>
    [...new Set(steps.map((step) => step.stepIndex))]
      .sort((a, b) => a - b)
      .map((stepIndex) => ({
        level: stepIndex,
        approvers: steps
          .filter((step) => step.stepIndex === stepIndex)
          .map((step) => {
            const profile = step.approverUserId
              ? profileByUserId[step.approverUserId]
              : undefined;
            const email =
              approvers.find((a) => a.id === step.approverUserId)?.email ??
              null;
            return {
              key: step.approverUserId ?? step.approverRole,
              label: profile?.fullName ?? email ?? step.approverRole,
              sublabel:
                profile?.fullName && email
                  ? `${email}${profile.jobTitle ? ` \u00b7 ${profile.jobTitle}` : ""}`
                  : step.approverUserId
                    ? step.approverRole
                    : null,
            };
          }),
      }));

  async function toggleWorkflowExpand(record: WorkflowRow, expanded: boolean) {
    setExpandedWorkflowKeys((prev) =>
      expanded ? [...prev, record.id] : prev.filter((k) => k !== record.id),
    );
    if (expanded && !workflowStepsById[record.id]) {
      try {
        const loaded = await getApprovalWorkflow(record.id);
        setWorkflowStepsById((prev) => ({
          ...prev,
          [record.id]: loaded.steps,
        }));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed");
      }
    }
  }

  return (
    <>
      <KeywordSearchPanel
        value={keywordDraft}
        onChange={setKeywordDraft}
        onSearch={applySearch}
        onReset={resetSearch}
        loading={loading}
        placeholder={t("master.field.name")}
      />
      <MasterPanel title={t("master.workflows")} error={error}>
        <MasterToolbar
          count={total}
          onRefresh={() => void load()}
          refreshLoading={loading}
          onCreate={openCreate}
          createLabel={t("workflows.createTitle")}
        />
        <EnterpriseTable<WorkflowRow>
          loading={loading}
          columns={columns}
          expandable={{
            expandedRowKeys: expandedWorkflowKeys,
            onExpand: (expanded, record) =>
              void toggleWorkflowExpand(record, expanded),
            expandedRowRender: (record) => {
              const steps = workflowStepsById[record.id];
              if (!steps) {
                return (
                  <Typography.Text type="secondary">
                    {t("common.loading")}
                  </Typography.Text>
                );
              }
              if (steps.length === 0) {
                return (
                  <Typography.Text type="secondary">
                    {t("common.empty")}
                  </Typography.Text>
                );
              }
              return (
                <div style={{ padding: "8px 16px 12px 48px" }}>
                  <ApprovalStepsTree levels={toTreeLevels(steps)} />
                </div>
              );
            },
          }}
          dataSource={rows}
          rowKey="id"
          pagination={{
            current: page,
            pageSize,
            total,
            onChange: (p, s) => {
              setPage(p);
              setPageSize(s);
            },
          }}
          size="small"
          scroll={{ x: undefined }}
          emptyText={t("master.empty")}
        />

        <Drawer
          title={
            editingId ? t("workflows.editTitle") : t("workflows.createTitle")
          }
          open={formDrawerOpen}
          onClose={closeForm}
          width={680}
        >
          <form id="workflow-form" onSubmit={(e) => void submit(e)}>
            <Form layout="vertical" component={false}>
              <Row gutter={16}>
                <Col xs={24} md={6}>
                  <Form.Item label={t("workflows.documentType")}>
                    <Select
                      value={documentType}
                      onChange={(v) =>
                        setDocumentType(v as ApprovalDocumentType)
                      }
                      style={{ width: "100%" }}
                      options={APPROVAL_DOCUMENT_TYPES.map((d) => ({
                        value: d,
                        label: docLabel(d),
                      }))}
                    />
                  </Form.Item>
                </Col>
                <Col xs={24} md={9}>
                  <Form.Item label={t("employees.department")}>
                    <Select
                      value={orgUnitId}
                      onChange={(v) => {
                        setOrgUnitId(v);
                        // Approver options narrow to the new department's
                        // members — clear picks that may no longer be valid.
                        setSteps((current) =>
                          current.map((level) => ({
                            ...level,
                            approverUserIds: [""],
                          })),
                        );
                      }}
                      allowClear
                      placeholder={t("workflows.scopeGlobal")}
                      style={{ width: "100%" }}
                      options={orgUnits.map((u) => ({
                        value: u.id,
                        label: `${u.code} · ${u.name}`,
                      }))}
                    />
                  </Form.Item>
                </Col>
                <Col xs={24} md={9}>
                  <Form.Item label={t("nav.costCenters")}>
                    <Select
                      value={costCenterId}
                      onChange={setCostCenterId}
                      allowClear
                      placeholder={t("workflows.scopeGlobal")}
                      style={{ width: "100%" }}
                      options={costCenters.map((c) => ({
                        value: c.id,
                        label: `${c.code} · ${c.name}`,
                      }))}
                    />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={16}>
                <Col xs={24} md={12}>
                  <Form.Item label={t("master.field.workflowName")} required>
                    <Input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      placeholder={t("master.field.workflowName")}
                    />
                  </Form.Item>
                </Col>
                <Col xs={24} md={6}>
                  <Form.Item label={t("workflows.minAmount")}>
                    <Input
                      value={minAmount}
                      onChange={(e) => setMinAmount(e.target.value)}
                      inputMode="decimal"
                      placeholder="0"
                    />
                  </Form.Item>
                </Col>
                <Col xs={24} md={6}>
                  <Form.Item label={t("workflows.maxAmount")}>
                    <Input
                      value={maxAmount}
                      onChange={(e) => setMaxAmount(e.target.value)}
                      inputMode="decimal"
                      placeholder="∞"
                    />
                  </Form.Item>
                </Col>
              </Row>
              <Typography.Paragraph type="secondary" style={{ marginTop: -8 }}>
                {t("workflows.scopeHint")}
              </Typography.Paragraph>
              {orgUnitId &&
              deptMemberIds != null &&
              deptMemberIds.length === 0 ? (
                <Alert
                  type="warning"
                  showIcon
                  message={t("workflows.noDeptMembers")}
                  style={{ marginBottom: 16 }}
                />
              ) : null}

              <Typography.Paragraph type="secondary">
                {t("workflows.levelSequenceHint")}
              </Typography.Paragraph>
              <Steps
                direction="vertical"
                size="small"
                style={{ marginBottom: 16 }}
                items={steps.map((step, idx) => ({
                  status: "process" as const,
                  title: (
                    <Flex justify="space-between" align="center" gap="small">
                      <span
                        role="button"
                        tabIndex={0}
                        style={{
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                        }}
                        onClick={() =>
                          setCollapsedEditLevels((prev) => {
                            const next = new Set(prev);
                            if (next.has(idx)) next.delete(idx);
                            else next.add(idx);
                            return next;
                          })
                        }
                      >
                        {collapsedEditLevels.has(idx) ? (
                          <RightOutlined style={{ fontSize: 10 }} />
                        ) : (
                          <DownOutlined style={{ fontSize: 10 }} />
                        )}
                        <Typography.Text strong>
                          {`${t("workflows.level")} ${idx + 1}`}
                        </Typography.Text>
                      </span>
                      <Button
                        type="text"
                        danger
                        icon={<DeleteOutlined />}
                        aria-label={t("workflows.removeStep")}
                        title={t("workflows.removeStep")}
                        disabled={steps.length <= 1}
                        onClick={() =>
                          setSteps(
                            steps
                              .filter((_, i) => i !== idx)
                              .map((level, i) => ({
                                ...level,
                                stepIndex: i + 1,
                              })),
                          )
                        }
                      />
                    </Flex>
                  ),
                  description: collapsedEditLevels.has(idx) ? undefined : (
                    <Flex vertical gap="small" style={{ marginTop: 6 }}>
                      {step.approverUserIds.map((approverId, approverIndex) => (
                        <Flex
                          key={`${idx}-${approverIndex}`}
                          gap="small"
                          align="flex-end"
                        >
                          <Form.Item
                            label={`${t("master.field.approver")} ${approverIndex + 1}`}
                            required
                            style={{ flex: 1, marginBottom: 0 }}
                          >
                            <Select
                              showSearch
                              optionFilterProp="label"
                              value={approverId || undefined}
                              placeholder={t("workflows.selectApprover")}
                              options={visibleApprovers.map((approver) => ({
                                value: approver.id,
                                label: approver.email,
                                disabled: step.approverUserIds.some(
                                  (id, idIndex) =>
                                    id === approver.id &&
                                    idIndex !== approverIndex,
                                ),
                              }))}
                              onChange={(value) =>
                                setSteps((current) =>
                                  current.map((level, levelIndex) =>
                                    levelIndex === idx
                                      ? {
                                          ...level,
                                          approverUserIds:
                                            level.approverUserIds.map(
                                              (id, idIndex) =>
                                                idIndex === approverIndex
                                                  ? value
                                                  : id,
                                            ),
                                        }
                                      : level,
                                  ),
                                )
                              }
                            />
                          </Form.Item>
                          <Button
                            type="text"
                            danger
                            icon={<DeleteOutlined />}
                            disabled={step.approverUserIds.length <= 1}
                            aria-label={t("workflows.removeApprover")}
                            onClick={() =>
                              setSteps((current) =>
                                current.map((level, levelIndex) =>
                                  levelIndex === idx
                                    ? {
                                        ...level,
                                        approverUserIds:
                                          level.approverUserIds.filter(
                                            (_, idIndex) =>
                                              idIndex !== approverIndex,
                                          ),
                                      }
                                    : level,
                                ),
                              )
                            }
                          />
                        </Flex>
                      ))}
                      <IconActionButton
                        type="dashed"
                        icon={<PlusOutlined />}
                        label={t("workflows.addApprover")}
                        onClick={() =>
                          setSteps((current) =>
                            current.map((level, levelIndex) =>
                              levelIndex === idx
                                ? {
                                    ...level,
                                    approverUserIds: [
                                      ...level.approverUserIds,
                                      "",
                                    ],
                                  }
                                : level,
                            ),
                          )
                        }
                      />
                    </Flex>
                  ),
                }))}
              />

              <Flex justify="space-between" wrap="wrap" gap="small">
                <IconActionButton
                  type="dashed"
                  icon={<PlusOutlined />}
                  label={t("workflows.addStep")}
                  onClick={() =>
                    setSteps((s) => [
                      ...s,
                      {
                        stepIndex: s.length + 1,
                        approverUserIds: [""],
                      },
                    ])
                  }
                />
                <Space>
                  <Button htmlType="button" disabled={busy} onClick={closeForm}>
                    {t("common.cancel")}
                  </Button>
                  <Button
                    type="primary"
                    htmlType="submit"
                    disabled={busy}
                    loading={busy}
                  >
                    {editingId
                      ? t("common.save")
                      : t("workflows.createAndActivate")}
                  </Button>
                </Space>
              </Flex>
            </Form>
          </form>
        </Drawer>

        <Divider />
        <SectionTitle>{t("workflows.matchTester")}</SectionTitle>
        <form onSubmit={(e) => void runMatch(e)}>
          <Form layout="vertical" component={false}>
            <Flex gap="middle" align="flex-end" wrap="wrap">
              <Form.Item label={t("master.field.amount")}>
                <Input
                  value={matchAmount}
                  onChange={(e) => setMatchAmount(e.target.value)}
                  style={{ width: 180 }}
                />
              </Form.Item>
              <Form.Item label={t("employees.department")}>
                <Select
                  value={matchOrgUnitId}
                  onChange={setMatchOrgUnitId}
                  allowClear
                  placeholder={t("workflows.scopeGlobal")}
                  style={{ width: 220 }}
                  options={orgUnits.map((u) => ({
                    value: u.id,
                    label: `${u.code} · ${u.name}`,
                  }))}
                />
              </Form.Item>
              <Form.Item label={t("nav.costCenters")}>
                <Select
                  value={matchCostCenterId}
                  onChange={setMatchCostCenterId}
                  allowClear
                  placeholder={t("workflows.scopeGlobal")}
                  style={{ width: 220 }}
                  options={costCenters.map((c) => ({
                    value: c.id,
                    label: `${c.code} · ${c.name}`,
                  }))}
                />
              </Form.Item>
              <Form.Item label=" ">
                <Button
                  type="primary"
                  htmlType="submit"
                  disabled={busy}
                  loading={busy}
                >
                  {t("workflows.runMatch")}
                </Button>
              </Form.Item>
            </Flex>
          </Form>
        </form>
        {matchResult ? (
          <Alert
            style={{ marginTop: 16 }}
            showIcon
            type={matchResult.matched ? "success" : "info"}
            message={
              matchResult.matched
                ? `${t("workflows.matchResult")}: ${matchResult.text}`
                : matchResult.text
            }
          />
        ) : null}

        <Drawer
          title={
            detail
              ? `${t("workflows.stepsFor")} · ${detail.name} v${detail.version}`
              : t("workflows.stepsFor")
          }
          open={detailId != null && detail != null}
          onClose={() => {
            setDetailId(null);
            setDetail(null);
          }}
          width={440}
        >
          {detail ? (
            <>
              <Descriptions
                column={1}
                size="small"
                bordered
                style={{ marginBottom: 20 }}
              >
                <Descriptions.Item label={t("workflows.documentType")}>
                  {docLabel(detail.documentType)}
                </Descriptions.Item>
                <Descriptions.Item label={t("workflows.scope")}>
                  {detail.orgUnitId
                    ? (() => {
                        const unit = orgUnits.find(
                          (u) => u.id === detail.orgUnitId,
                        );
                        return unit
                          ? `${unit.code} · ${unit.name}`
                          : t("workflows.scope");
                      })()
                    : t("workflows.scopeGlobal")}
                  {detail.costCenterId
                    ? (() => {
                        const center = costCenters.find(
                          (c) => c.id === detail.costCenterId,
                        );
                        return center
                          ? ` · ${t("nav.costCenters")}: ${center.code} · ${center.name}`
                          : "";
                      })()
                    : ""}
                </Descriptions.Item>
                {detail.minAmount || detail.maxAmount ? (
                  <Descriptions.Item
                    label={`${t("workflows.minAmount")} – ${t("workflows.maxAmount")}`}
                  >
                    {detail.minAmount
                      ? formatMoney(detail.minAmount, "VND", locale)
                      : "—"}{" "}
                    –{" "}
                    {detail.maxAmount
                      ? formatMoney(detail.maxAmount, "VND", locale)
                      : "∞"}
                  </Descriptions.Item>
                ) : null}
                <Descriptions.Item label={t("common.status")}>
                  <Badge status={detail.status} />
                </Descriptions.Item>
              </Descriptions>

              <Typography.Title
                level={5}
                style={{ marginTop: 0, marginBottom: 12 }}
              >
                {t("workflows.stepsFor")}
              </Typography.Title>
              {sortedDetailSteps.length === 0 ? (
                <Typography.Text type="secondary">
                  {t("common.empty")}
                </Typography.Text>
              ) : (
                <ApprovalStepsTree levels={toTreeLevels(sortedDetailSteps)} />
              )}
            </>
          ) : null}
        </Drawer>
      </MasterPanel>
    </>
  );
}
