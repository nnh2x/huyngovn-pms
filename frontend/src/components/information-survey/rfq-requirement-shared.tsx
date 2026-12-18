import { Tag } from "antd";
import { useI18n } from "../../i18n/LocaleProvider";
import type { MessageKey } from "../../i18n/messages";
import type {
  PrLineRequirement,
  RfqRequirementLevel,
} from "../../types/information-survey";

export function RequirementLevelTag({
  level,
}: {
  level?: RfqRequirementLevel | string | null;
}) {
  const { t } = useI18n();
  if (level === "required")
    return <Tag color="error">{t("infoSurvey.rfq.requiredLevel")}</Tag>;
  if (level === "optional")
    return <Tag color="blue">{t("infoSurvey.rfq.optionalLevel")}</Tag>;
  return <Tag>{t("infoSurvey.rfq.notConfigured")}</Tag>;
}

export function CompletionTag({ status }: { status?: string | null }) {
  const { t } = useI18n();
  const map: Record<string, { color: string; key: MessageKey }> = {
    not_started: { color: "default", key: "infoSurvey.rfq.notStarted" },
    in_progress: { color: "gold", key: "infoSurvey.rfq.inProgress" },
    completed: { color: "green", key: "infoSurvey.rfq.completed" },
    invalid: { color: "red", key: "infoSurvey.rfq.invalid" },
  };
  const item = status ? map[status] : undefined;
  return item ? (
    <Tag color={item.color}>{t(item.key)}</Tag>
  ) : (
    <Tag>{status ?? "—"}</Tag>
  );
}

/** Progress colours split by completion state: 100%/completed is
 * green (not the default bar colour shared by every other state),
 * in-progress is gold, invalid is red, not-started is neutral grey. */
export function completionProgressColor(
  status?: string | null,
  percent?: number | null,
): string {
  if (status === "completed" || (percent ?? 0) >= 100) return "#52c41a";
  if (status === "invalid") return "#ff4d4f";
  if (status === "in_progress" || (percent ?? 0) > 0) return "#faad14";
  return "#d9d9d9";
}

export function completionProgressTextType(
  status?: string | null,
  percent?: number | null,
): "success" | "warning" | "danger" | "secondary" {
  if (status === "completed" || (percent ?? 0) >= 100) return "success";
  if (status === "invalid") return "danger";
  if (status === "in_progress" || (percent ?? 0) > 0) return "warning";
  return "secondary";
}

export function DocumentReviewTag({ status }: { status?: string | null }) {
  const { t } = useI18n();
  const map: Record<string, { color: string; key: MessageKey }> = {
    not_reviewed: { color: "default", key: "infoSurvey.rfq.docNotReviewed" },
    accepted: { color: "green", key: "infoSurvey.rfq.docAccepted" },
    rejected: { color: "red", key: "infoSurvey.rfq.docRejected" },
    clarification_required: {
      color: "orange",
      key: "infoSurvey.rfq.docClarification",
    },
  };
  const item = status ? map[status] : undefined;
  return item ? (
    <Tag color={item.color}>{t(item.key)}</Tag>
  ) : (
    <Tag>{status ?? "—"}</Tag>
  );
}

/** Summary of a PR line's configured requirements for table cells. */
export function summarizePrRequirements(reqs: PrLineRequirement[] | undefined) {
  if (!reqs?.length) return { kind: "none" as const, count: 0 };
  const levels = new Set(reqs.map((r) => r.requirementLevel));
  const kind =
    levels.size > 1
      ? "mixed"
      : levels.has("required")
        ? "required"
        : "optional";
  return { kind, count: reqs.length };
}
