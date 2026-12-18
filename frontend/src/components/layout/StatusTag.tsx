import type { ReactNode, Ref } from "react";
import { Badge, Tag, Tooltip } from "antd";
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  MinusOutlined,
} from "@ant-design/icons";
import { useI18n } from "../../i18n/LocaleProvider";
import { en, type MessageKey } from "../../i18n/messages";
import { formatMoney } from "../../utils/format";

/**
 * Enterprise label/tag design system.
 *
 * One visual language for every status-like indicator: semantic
 * tones driven by --status-* tokens (fg/bg/border per tone), three
 * sizes (compact for dense tables, default, large for document
 * headers) and soft (default) / outline / solid / text / dot
 * variants. Business meanings live in the domain mappings below —
 * the same raw status string may mean different things per domain,
 * so tone resolution is domain-aware and never color-only (a dot
 * and/or icon accompanies the text label).
 */

export type StatusTone =
  "success" | "processing" | "warning" | "danger" | "neutral" | "negotiation";

export type StatusSize = "compact" | "default" | "large";

export type StatusVariant = "soft" | "outline" | "solid" | "text" | "dot";

export type StatusDomain =
  | "generic"
  | "pr"
  | "rfq"
  | "quotation"
  | "negotiation"
  | "approval"
  | "purchaseOrder"
  | "award"
  | "budget"
  | "supplier"
  | "job";

const GENERIC_TONES: Record<string, StatusTone> = {
  draft: "neutral",
  sent: "processing",
  pending_approval: "processing",
  pending: "processing",
  approved: "success",
  submitted: "processing",
  negotiating: "negotiation",
  negotiated: "success",
  accepted: "success",
  acknowledged: "success",
  open: "processing",
  invited: "processing",
  suspended: "warning",
  blacklisted: "danger",
  active: "success",
  closed: "neutral",
  withdrawn: "warning",
  declined: "danger",
  rejected: "danger",
  cancelled: "neutral",
  none: "neutral",
  partial: "warning",
  full: "success",
  returned: "warning",
  change_requested: "warning",
  countered: "negotiation",
  counter: "negotiation",
  issued: "processing",
  in_progress: "processing",
  processing: "processing",
  running: "processing",
  queued: "neutral",
  scheduled: "processing",
  completed: "success",
  confirmed: "success",
  failed: "danger",
  error: "danger",
  expired: "warning",
  reserved: "processing",
  released: "neutral",
  accepted_target: "success",
  final: "success",
  skipped: "neutral",
  inactive: "neutral",
};

const DOMAIN_TONES: Partial<Record<StatusDomain, Record<string, StatusTone>>> =
  {
    pr: {
      draft: "neutral",
      submitted: "processing",
      pending_approval: "processing",
      approved: "success",
      returned: "warning",
      rejected: "danger",
      recalled: "warning",
      closed: "neutral",
      cancelled: "neutral",
      none: "neutral",
      pending: "processing",
      // PR lifecycle dimension (derived backend-side; distinct from approval)
      active: "success",
      pending_cancellation: "warning",
      partially_cancelled: "warning",
      fully_cancelled: "danger",
      // PR procurement dimension (derived backend-side)
      not_allocated: "neutral",
      partially_allocated: "processing",
      fully_allocated: "success",
      partially_ordered: "processing",
      fully_ordered: "success",
      completed: "success",
    },
    rfq: {
      draft: "neutral",
      sent: "processing",
      cancelled: "neutral",
      open: "processing",
      invited: "processing",
    },
    quotation: {
      draft: "neutral",
      submitted: "processing",
      withdrawn: "warning",
      closed: "neutral",
      cancelled: "neutral",
    },
    negotiation: {
      pending: "warning",
      accepted_target: "success",
      counter: "negotiation",
      countered: "negotiation",
      final: "success",
      accepted: "success",
      rejected: "danger",
    },
    approval: {
      none: "neutral",
      pending: "processing",
      in_progress: "processing",
      approved: "success",
      rejected: "danger",
      returned: "warning",
      cancelled: "neutral",
      completed: "success",
      skipped: "neutral",
    },
    purchaseOrder: {
      draft: "neutral",
      pending_approval: "processing",
      approved: "success",
      issued: "processing",
      cancelled: "neutral",
      pending: "warning",
      acknowledged: "success",
      rejected: "danger",
      change_requested: "warning",
      none: "neutral",
    },
    award: {
      draft: "neutral",
      approved: "success",
      cancelled: "neutral",
    },
    budget: {
      none: "neutral",
      reserved: "processing",
      released: "neutral",
      active: "success",
      inactive: "neutral",
      overspent: "danger",
    },
    supplier: {
      active: "success",
      invited: "processing",
      pending_response: "warning",
      accepted: "success",
      quotation_submitted: "processing",
      declined: "danger",
      expired: "warning",
      revoked: "danger",
      suspended: "warning",
      blacklisted: "danger",
    },
    job: {
      pending: "processing",
      queued: "neutral",
      running: "processing",
      in_progress: "processing",
      completed: "success",
      failed: "danger",
      cancelled: "neutral",
    },
  };

const STATUS_ICONS: Record<string, ReactNode> = {
  approved: <CheckCircleOutlined aria-hidden="true" />,
  accepted: <CheckCircleOutlined aria-hidden="true" />,
  accepted_target: <CheckCircleOutlined aria-hidden="true" />,
  final: <CheckCircleOutlined aria-hidden="true" />,
  completed: <CheckCircleOutlined aria-hidden="true" />,
  confirmed: <CheckCircleOutlined aria-hidden="true" />,
  acknowledged: <CheckCircleOutlined aria-hidden="true" />,
  rejected: <CloseCircleOutlined aria-hidden="true" />,
  declined: <CloseCircleOutlined aria-hidden="true" />,
  failed: <CloseCircleOutlined aria-hidden="true" />,
  error: <CloseCircleOutlined aria-hidden="true" />,
  pending: <ClockCircleOutlined aria-hidden="true" />,
  pending_approval: <ClockCircleOutlined aria-hidden="true" />,
  in_progress: <ClockCircleOutlined aria-hidden="true" />,
};

function resolveTone(
  status: string,
  domain: StatusDomain,
  tone?: StatusTone,
): StatusTone {
  if (tone) return tone;
  return DOMAIN_TONES[domain]?.[status] ?? GENERIC_TONES[status] ?? "neutral";
}

type PillProps = {
  tone: StatusTone;
  size?: StatusSize;
  variant?: StatusVariant;
  icon?: ReactNode;
  showDot?: boolean;
  tooltip?: string;
  disabled?: boolean;
  onClick?: () => void;
  style?: React.CSSProperties;
  children: ReactNode;
};

function Pill({
  tone,
  size = "default",
  variant = "soft",
  icon,
  showDot = true,
  tooltip,
  disabled,
  onClick,
  style,
  children,
}: PillProps) {
  const className = [
    "status-pill",
    `status-pill--${tone}`,
    `status-pill--size-${size}`,
    `status-pill--variant-${variant}`,
    disabled ? "status-pill--disabled" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const tag = (
    <Tag
      bordered={variant === "outline"}
      className={className}
      onClick={onClick}
      style={style}
    >
      {icon}
      {showDot && variant !== "text" ? (
        <span className="status-pill__dot" aria-hidden="true" />
      ) : null}
      <span>{children}</span>
    </Tag>
  );
  return tooltip ? <Tooltip title={tooltip}>{tag}</Tooltip> : tag;
}

export function StatusTag({
  status,
  domain = "generic",
  label,
  tone,
  size = "default",
  variant = "soft",
  icon,
  tooltip,
  disabled,
}: {
  status?: string | null;
  domain?: StatusDomain;
  label?: string;
  tone?: StatusTone;
  size?: StatusSize;
  variant?: StatusVariant;
  /** Custom leading icon; pass `false` to hide the auto status icon. */
  icon?: ReactNode | false;
  tooltip?: string;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  // Tolerate missing status (partial API payloads) instead of crashing
  // the whole page — render a neutral placeholder.
  if (!status) {
    return (
      <Pill tone="neutral" size={size} variant={variant} disabled={disabled}>
        {label ?? "—"}
      </Pill>
    );
  }
  const key = `status.${status}`;
  const text =
    label ?? (key in en ? t(key as MessageKey) : status.replaceAll("_", " "));
  const resolvedIcon =
    icon === false ? undefined : (icon ?? STATUS_ICONS[status]);
  return (
    <Pill
      tone={resolveTone(status, domain, tone)}
      size={size}
      variant={variant}
      icon={resolvedIcon}
      showDot={resolvedIcon == null}
      tooltip={tooltip}
      disabled={disabled}
    >
      {text}
    </Pill>
  );
}

/** Tone-driven tag for ad-hoc labels that are not business statuses. */
export function SemanticTag({
  tone = "neutral",
  size = "default",
  variant = "soft",
  icon,
  dot = false,
  tooltip,
  disabled,
  onClick,
  style,
  children,
}: {
  tone?: StatusTone;
  size?: StatusSize;
  variant?: StatusVariant;
  icon?: ReactNode;
  dot?: boolean;
  tooltip?: string;
  disabled?: boolean;
  onClick?: () => void;
  style?: React.CSSProperties;
  children: ReactNode;
}) {
  return (
    <Pill
      tone={tone}
      size={size}
      variant={variant}
      icon={icon}
      showDot={dot}
      tooltip={tooltip}
      disabled={disabled}
      onClick={onClick}
      style={style}
    >
      {children}
    </Pill>
  );
}

/** Neutral outlined classifier (document/item types, requirement levels…). */
export function CategoryTag({
  size = "default",
  tooltip,
  onClick,
  style,
  children,
}: {
  size?: StatusSize;
  tooltip?: string;
  onClick?: () => void;
  style?: React.CSSProperties;
  children: ReactNode;
}) {
  return (
    <SemanticTag
      tone="neutral"
      variant="outline"
      size={size}
      tooltip={tooltip}
      onClick={onClick}
      style={style}
    >
      {children}
    </SemanticTag>
  );
}

const PRIORITY_TONES: Record<string, StatusTone> = {
  critical: "danger",
  high: "warning",
  medium: "processing",
  low: "neutral",
};

export function PriorityTag({ priority }: { priority?: string | null }) {
  const { t } = useI18n();
  if (!priority) return null;
  const key = `priority.${priority}`;
  const text = key in en ? t(key as MessageKey) : priority.replaceAll("_", " ");
  return (
    <SemanticTag tone={PRIORITY_TONES[priority] ?? "neutral"} size="compact">
      {text}
    </SemanticTag>
  );
}

const VALIDATION_TONES: Record<string, StatusTone> = {
  valid: "success",
  invalid: "danger",
  missing: "warning",
  incomplete: "warning",
};

export function ValidationIndicator({
  status,
  label,
  size = "compact",
}: {
  status: "valid" | "invalid" | "missing" | "incomplete";
  label?: string;
  size?: StatusSize;
}) {
  const { t } = useI18n();
  const key = `validation.${status}`;
  const text =
    label ?? (key in en ? t(key as MessageKey) : status.replaceAll("_", " "));
  return (
    <SemanticTag
      tone={VALIDATION_TONES[status] ?? "neutral"}
      size={size}
      icon={
        status === "valid"
          ? STATUS_ICONS.approved
          : status === "invalid"
            ? STATUS_ICONS.error
            : STATUS_ICONS.pending
      }
    >
      {text}
    </SemanticTag>
  );
}

export type TrendDirection = "increase" | "decrease" | "unchanged";
export type BusinessImpact = "favorable" | "unfavorable" | "neutral";

/**
 * Direction (arrow) and business impact (color) are separate axes:
 * a price decrease is favorable for a buyer but the same arrow on a
 * budget-availability metric may mean the opposite.
 */
export function TrendIndicator({
  direction,
  impact = "neutral",
  secondary,
  children,
}: {
  direction: TrendDirection;
  impact?: BusinessImpact;
  secondary?: ReactNode;
  children: ReactNode;
}) {
  const icon =
    direction === "increase" ? (
      <ArrowUpOutlined aria-hidden="true" />
    ) : direction === "decrease" ? (
      <ArrowDownOutlined aria-hidden="true" />
    ) : (
      <MinusOutlined aria-hidden="true" />
    );
  return (
    <span>
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 4,
          color:
            impact === "favorable"
              ? "var(--status-success-fg)"
              : impact === "unfavorable"
                ? "var(--status-danger-fg)"
                : undefined,
        }}
      >
        {icon}
        <span>{children}</span>
      </span>
      {secondary != null ? (
        <span style={{ display: "block", color: "var(--color-ink-muted)" }}>
          {secondary}
        </span>
      ) : null}
    </span>
  );
}

/** Money value with an optional signed change line (direction + impact). */
export function FinancialIndicator({
  value,
  currency,
  changePct,
  changeAmount,
  impact,
}: {
  value: number | string | null;
  currency?: string;
  changePct?: number | null;
  changeAmount?: number | null;
  impact?: BusinessImpact;
}) {
  const { locale } = useI18n();
  const cur = currency ?? "VND";
  const hasChange = changePct != null || changeAmount != null;
  const direction: TrendDirection =
    changePct == null
      ? "unchanged"
      : changePct > 0
        ? "increase"
        : changePct < 0
          ? "decrease"
          : "unchanged";
  const pctFormatted =
    changePct == null
      ? null
      : `${changePct > 0 ? "+" : changePct < 0 ? "−" : ""}${new Intl.NumberFormat(
          locale === "vi" ? "vi-VN" : "en-US",
          { minimumFractionDigits: 1, maximumFractionDigits: 1 },
        ).format(Math.abs(changePct))}%`;
  const parts = [pctFormatted].filter(Boolean);
  return (
    <span>
      <span>{value == null ? "—" : formatMoney(value, cur, locale)}</span>
      {hasChange ? (
        <TrendIndicator
          direction={direction}
          impact={impact}
          secondary={
            changeAmount != null
              ? `${changeAmount > 0 ? "+" : changeAmount < 0 ? "−" : ""}${formatMoney(Math.abs(changeAmount), cur, locale)}`
              : undefined
          }
        >
          {parts.join(" · ") || "—"}
        </TrendIndicator>
      ) : null}
    </span>
  );
}

/**
 * Standardized numeric badge (notification/task counters).
 * Forwards ref and HTML attributes (e.g. a Popover trigger's
 * onClick) to the underlying Badge so it can wrap triggers.
 */
export function CountBadge({
  count,
  dot = false,
  showZero = false,
  offset,
  children,
  ref,
  ...rest
}: {
  count?: number;
  dot?: boolean;
  showZero?: boolean;
  offset?: [number, number];
  ref?: Ref<HTMLSpanElement>;
  children?: ReactNode;
} & React.HTMLAttributes<HTMLSpanElement>) {
  return (
    <Badge
      ref={ref}
      count={dot ? undefined : count}
      dot={dot}
      showZero={showZero}
      overflowCount={99}
      size="small"
      offset={offset}
      {...rest}
    >
      {children}
    </Badge>
  );
}
