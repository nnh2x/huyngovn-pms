import { Tag } from 'antd';
import { useI18n } from '../../i18n/LocaleProvider';
import type { MessageKey } from '../../i18n/messages';
import type { PrLineRequirement, RfqRequirementLevel } from '../../types/information-survey';

export function RequirementLevelTag({ level }: { level?: RfqRequirementLevel | string | null }) {
  const { t } = useI18n();
  if (level === 'required') return <Tag color="error">{t('infoSurvey.rfq.requiredLevel')}</Tag>;
  if (level === 'optional') return <Tag color="blue">{t('infoSurvey.rfq.optionalLevel')}</Tag>;
  return <Tag>{t('infoSurvey.rfq.notConfigured')}</Tag>;
}

export function CompletionTag({ status }: { status?: string | null }) {
  const { t } = useI18n();
  const map: Record<string, { color: string; key: MessageKey }> = {
    not_started: { color: 'default', key: 'infoSurvey.rfq.notStarted' },
    in_progress: { color: 'gold', key: 'infoSurvey.rfq.inProgress' },
    completed: { color: 'green', key: 'infoSurvey.rfq.completed' },
    invalid: { color: 'red', key: 'infoSurvey.rfq.invalid' },
  };
  const item = status ? map[status] : undefined;
  return item ? <Tag color={item.color}>{t(item.key)}</Tag> : <Tag>{status ?? '—'}</Tag>;
}

export function DocumentReviewTag({ status }: { status?: string | null }) {
  const { t } = useI18n();
  const map: Record<string, { color: string; key: MessageKey }> = {
    not_reviewed: { color: 'default', key: 'infoSurvey.rfq.docNotReviewed' },
    accepted: { color: 'green', key: 'infoSurvey.rfq.docAccepted' },
    rejected: { color: 'red', key: 'infoSurvey.rfq.docRejected' },
    clarification_required: { color: 'orange', key: 'infoSurvey.rfq.docClarification' },
  };
  const item = status ? map[status] : undefined;
  return item ? <Tag color={item.color}>{t(item.key)}</Tag> : <Tag>{status ?? '—'}</Tag>;
}

/** Summary of a PR line's configured requirements for table cells. */
export function summarizePrRequirements(reqs: PrLineRequirement[] | undefined) {
  if (!reqs?.length) return { kind: 'none' as const, count: 0 };
  const levels = new Set(reqs.map((r) => r.requirementLevel));
  const kind = levels.size > 1 ? 'mixed' : levels.has('required') ? 'required' : 'optional';
  return { kind, count: reqs.length };
}
