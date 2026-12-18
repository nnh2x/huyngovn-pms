import { useCallback, useEffect, useState } from "react";
import { Card, Tag } from "antd";
import { DownOutlined, RightOutlined } from "@ant-design/icons";
import { useApprovalInstancesApi } from "../api/approval-instances";
import { useEmployeesApi } from "../api/employees";
import { useAuth } from "../context/AuthContext";
import { useI18n } from "../i18n/LocaleProvider";
import type { ApprovalInstance } from "../types/approval";
import { StatusTag } from "./layout/StatusTag";
import { ErrorState } from "./ui/ErrorState";
import { ApprovalStepsTree } from "./approval/ApprovalStepsTree";

export function ApprovalProgress({
  documentType,
  documentId,
  defaultCollapsed = false,
  reloadKey = 0,
}: {
  documentType: string;
  documentId: string;
  /** Start with the progress tree folded (dropdown-style). */
  defaultCollapsed?: boolean;
  /** Bump to reload after a submit or decision on this document. */
  reloadKey?: number;
}) {
  const { listApprovalInstancesForDocument, getApprovalInstance } =
    useApprovalInstancesApi();
  const { listEmployeeDirectoryUsers } = useEmployeesApi();
  const { session } = useAuth();
  const { t } = useI18n();
  const [detail, setDetail] = useState<ApprovalInstance | null>(null);
  const [approverEmails, setApproverEmails] = useState<Map<string, string>>(
    new Map(),
  );
  const [error, setError] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  const load = useCallback(async () => {
    if (!session?.token) return;
    try {
      const [instances, users] = await Promise.all([
        listApprovalInstancesForDocument(documentType, documentId, true),
        listEmployeeDirectoryUsers(),
      ]);
      setApproverEmails(new Map(users.map((user) => [user.id, user.email])));
      setDetail(
        instances[0] ? await getApprovalInstance(instances[0].id, true) : null,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load approval progress",
      );
    }
  }, [
    session?.token,
    documentType,
    documentId,
    listApprovalInstancesForDocument,
    listEmployeeDirectoryUsers,
    getApprovalInstance,
    reloadKey,
  ]);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!detail) return null;

  const levels = [...new Set(detail.tasks.map((task) => task.stepIndex))].sort(
    (a, b) => a - b,
  );
  return (
    <Card
      title={
        <span
          role="button"
          tabIndex={0}
          style={{
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
          }}
          onClick={() => setCollapsed((v) => !v)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setCollapsed((v) => !v);
            }
          }}
        >
          {collapsed ? (
            <RightOutlined style={{ fontSize: 10 }} />
          ) : (
            <DownOutlined style={{ fontSize: 10 }} />
          )}
          {t("approvals.progressTitle")}
        </span>
      }
      variant="borderless"
    >
      {!collapsed ? (
        <ApprovalStepsTree
          levels={levels.map((level) => ({
            level,
            status:
              detail.status === "approved" || level < detail.currentStepIndex
                ? ("finish" as const)
                : level === detail.currentStepIndex &&
                    detail.status === "in_progress"
                  ? ("process" as const)
                  : ("wait" as const),
            extra:
              level === detail.currentStepIndex &&
              detail.status === "in_progress" ? (
                <Tag color="processing">{t("approvals.currentLevel")}</Tag>
              ) : undefined,
            approvers: detail.tasks
              .filter((task) => task.stepIndex === level)
              .map((task) => ({
                key: task.id,
                label:
                  approverEmails.get(task.approverUserId ?? "") ??
                  task.approverRole,
                extra: <StatusTag status={task.status} />,
              })),
          }))}
        />
      ) : null}
    </Card>
  );
}
