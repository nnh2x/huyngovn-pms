import { StatusTag } from '../layout/StatusTag';

export function Badge({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  const text = label ?? status?.replaceAll('_', ' ');
  return <StatusTag status={status} label={text} />;
}