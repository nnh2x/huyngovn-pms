import { Tag } from "antd";
import { useI18n } from "../../../i18n/LocaleProvider";
import { en, type MessageKey } from "../../../i18n/messages";

const STATUS_COLORS: Record<string, string> = {
  draft: "default",
  published: "green",
  archived: "default",
  open: "blue",
  in_progress: "processing",
  under_review: "purple",
  completed: "green",
  closed: "default",
  cancelled: "red",
  pending: "gold",
  submitted: "blue",
  revision_required: "orange",
  accepted: "green",
  rejected: "red",
  overdue: "red",
  queued: "gold",
  processing: "processing",
  failed: "red",
};

export function InformationStatusTag({ status }: { status?: string | null }) {
  const { t } = useI18n();
  if (!status) return <Tag>—</Tag>;
  const key = `status.${status}` as MessageKey;
  const label = key in en ? t(key) : status.replaceAll("_", " ");
  return <Tag color={STATUS_COLORS[status] ?? "default"}>{label}</Tag>;
}

export const REQUEST_TYPE_LABELS: Record<string, MessageKey> = {
  information_request: "infoSurvey.type.information_request",
  demand_survey: "infoSurvey.type.demand_survey",
  market_survey: "infoSurvey.type.market_survey",
  supplier_assessment: "infoSurvey.type.supplier_assessment",
  general_survey: "infoSurvey.type.general_survey",
  rfq_pr_item_requirement: "infoSurvey.type.rfq_pr_item_requirement",
};

export function requestTypeLabel(
  t: (key: MessageKey) => string,
  type?: string | null,
): string {
  if (!type) return "—";
  const key = REQUEST_TYPE_LABELS[type];
  return key ? t(key) : type;
}

export function prettyStatus(status?: string | null): string {
  return (status ?? "—").replaceAll("_", " ");
}
