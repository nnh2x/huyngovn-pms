import { Card, Statistic, Typography } from 'antd';

export function MetricCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Card className="ui-stat" variant="borderless" size="small">
      <Statistic title={label} value={value} />
      {hint ? (
        <Typography.Text type="secondary" className="ui-stat__hint">
          {hint}
        </Typography.Text>
      ) : null}
    </Card>
  );
}
