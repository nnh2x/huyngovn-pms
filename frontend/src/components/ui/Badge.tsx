import './ui.css';

const STATUS_CLASS: Record<string, string> = {
  draft: 'ui-badge--draft',
  pending_approval: 'ui-badge--pending',
  pending: 'ui-badge--pending',
  approved: 'ui-badge--approved',
  submitted: 'ui-badge--submitted',
  accepted: 'ui-badge--accepted',
  acknowledged: 'ui-badge--accepted',
  open: 'ui-badge--open',
  invited: 'ui-badge--pending',
  closed: 'ui-badge--closed',
  withdrawn: 'ui-badge--withdrawn',
  declined: 'ui-badge--declined',
  none: 'ui-badge--draft',
  partial: 'ui-badge--pending',
  full: 'ui-badge--approved',
  rejected: 'ui-badge--declined',
  returned: 'ui-badge--pending',
};

export function Badge({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  const tone = STATUS_CLASS[status] ?? 'ui-badge--draft';
  const text = label ?? status.replaceAll('_', ' ');
  return <span className={`ui-badge ${tone}`}>{text}</span>;
}