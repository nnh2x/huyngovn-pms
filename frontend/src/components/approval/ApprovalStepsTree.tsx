import { Avatar, Flex, Steps, Typography } from "antd";
import { DownOutlined, RightOutlined, UserOutlined } from "@ant-design/icons";
import { useState } from "react";
import type { ReactNode } from "react";
import { useI18n } from "../../i18n/LocaleProvider";

export type ApprovalTreeApprover = {
  key: string;
  label: string;
  sublabel?: string | null;
  /** Optional right-aligned node (e.g. a status tag). */
  extra?: ReactNode;
};

export type ApprovalTreeLevel = {
  level: number;
  approvers: ApprovalTreeApprover[];
  /** Antd step status; defaults to 'process'. */
  status?: "wait" | "process" | "finish" | "error";
  /** Optional node shown after the level title (e.g. "current" tag). */
  extra?: ReactNode;
};

/**
 * Approval steps rendered as a vertical tree: one node per level
 * (giai đoạn), with that level's approvers as leaf rows underneath.
 */
export function ApprovalStepsTree({ levels }: { levels: ApprovalTreeLevel[] }) {
  const { t } = useI18n();
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set());
  const toggle = (level: number) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(level)) next.delete(level);
      else next.add(level);
      return next;
    });
  const sorted = [...levels].sort((a, b) => a.level - b.level);
  return (
    <Steps
      direction="vertical"
      size="small"
      items={sorted.map((level) => ({
        status: level.status ?? ("process" as const),
        title: (
          <Flex align="center" gap="small" wrap="wrap">
            <span
              role="button"
              tabIndex={0}
              style={{
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
              }}
              onClick={() => toggle(level.level)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  toggle(level.level);
                }
              }}
            >
              {collapsed.has(level.level) ? (
                <RightOutlined style={{ fontSize: 10 }} />
              ) : (
                <DownOutlined style={{ fontSize: 10 }} />
              )}
              {`${t("workflows.level")} ${level.level}`}{" "}
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                ({level.approvers.length} {t("workflows.approvers")})
              </Typography.Text>
            </span>
            {level.extra}
          </Flex>
        ),
        description: collapsed.has(level.level) ? undefined : (
          <Flex vertical gap="small" style={{ marginTop: 6 }}>
            {level.approvers.map((approver) => (
              <Flex
                key={approver.key}
                align="center"
                gap="small"
                justify="space-between"
                wrap="wrap"
              >
                <Flex align="center" gap="small">
                  <Avatar
                    size="small"
                    icon={<UserOutlined />}
                    style={{ background: "var(--color-primary)", flex: "none" }}
                  >
                    {approver.label.slice(0, 1).toUpperCase()}
                  </Avatar>
                  <Flex vertical gap={0}>
                    <Typography.Text strong style={{ fontSize: 13 }}>
                      {approver.label}
                    </Typography.Text>
                    {approver.sublabel ? (
                      <Typography.Text
                        type="secondary"
                        style={{ fontSize: 12 }}
                      >
                        {approver.sublabel}
                      </Typography.Text>
                    ) : null}
                  </Flex>
                </Flex>
                {approver.extra}
              </Flex>
            ))}
          </Flex>
        ),
      }))}
    />
  );
}
