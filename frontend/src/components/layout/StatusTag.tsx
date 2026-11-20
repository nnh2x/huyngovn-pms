import { Tag } from 'antd';

const COLOR_BY_STATUS: Record<string, string> = {
  draft: 'default',
  pending_approval: 'processing',
  pending: 'processing',
  approved: 'success',
  submitted: 'blue',
  accepted: 'success',
  acknowledged: 'success',
  open: 'cyan',
  invited: 'processing',
  closed: 'default',
  withdrawn: 'warning',
  declined: 'error',
  rejected: 'error',
  cancelled: 'error',
  none: 'default',
  partial: 'warning',
  full: 'success',
  returned: 'warning',
  change_requested: 'warning',
  issued: 'success',
};

export function StatusTag({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  const text = label ?? status.replaceAll('_', ' ');
  return <Tag color={COLOR_BY_STATUS[status] ?? 'default'}>{text}</Tag>;
}