import { Tag } from 'antd';
import { useI18n } from '../../i18n/LocaleProvider';
import { en, type MessageKey } from '../../i18n/messages';

type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

const TONE_BY_STATUS: Record<string, Tone> = {
  draft: 'neutral',
  sent: 'info',
  pending_approval: 'warning',
  pending: 'warning',
  approved: 'success',
  submitted: 'info',
  negotiating: 'warning',
  negotiated: 'success',
  accepted: 'success',
  acknowledged: 'success',
  open: 'info',
  invited: 'info',
  suspended: 'warning',
  blacklisted: 'danger',
  active: 'success',
  closed: 'neutral',
  withdrawn: 'warning',
  declined: 'danger',
  rejected: 'danger',
  cancelled: 'neutral',
  none: 'neutral',
  partial: 'warning',
  full: 'success',
  returned: 'warning',
  change_requested: 'warning',
  issued: 'success',
  in_progress: 'info',
  processing: 'info',
  scheduled: 'info',
  completed: 'success',
  confirmed: 'success',
  failed: 'danger',
  error: 'danger',
  expired: 'danger',
};

export function StatusTag({
  status,
  label,
}: {
  status?: string | null;
  label?: string;
}) {
  const { t } = useI18n();
  // Tolerate missing status (partial API payloads) instead of crashing
  // the whole page — render a neutral placeholder.
  if (!status) {
    return (
      <Tag bordered={false} className="status-pill status-pill--neutral">
        {label ?? '—'}
      </Tag>
    );
  }
  const key = `status.${status}`;
  const text =
    label ??
    (key in en ? t(key as MessageKey) : status.replaceAll('_', ' '));
  const tone = TONE_BY_STATUS[status] ?? 'neutral';
  return (
    <Tag bordered={false} className={`status-pill status-pill--${tone}`}>
      <span className="status-pill__dot" aria-hidden="true" />
      {text}
    </Tag>
  );
}
