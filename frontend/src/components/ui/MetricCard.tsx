import type { ReactNode } from "react";
import { Card, Statistic, Typography } from "antd";

export type MetricCardTone =
  "primary" | "success" | "warning" | "danger" | "neutral";

export function MetricCard({
  label,
  value,
  hint,
  icon,
  tone = "primary",
}: {
  label: string;
  value: string;
  hint?: string;
  /** Optional Flowbite-style soft icon tile rendered before the metric. */
  icon?: ReactNode;
  tone?: MetricCardTone;
}) {
  return (
    <Card className="ui-stat" variant="borderless" size="small">
      <div className="metric-card__layout">
        {icon ? (
          <span
            className="metric-card__icon"
            data-tone={tone}
            aria-hidden="true"
          >
            {icon}
          </span>
        ) : null}
        <div className="metric-card__body">
          <Statistic title={label} value={value} />
          {hint ? (
            <Typography.Text type="secondary" className="ui-stat__hint">
              {hint}
            </Typography.Text>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
