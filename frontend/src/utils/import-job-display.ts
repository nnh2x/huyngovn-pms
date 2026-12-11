/** Shared display helpers for import job status, stage and log timestamps. */

export type JobStatusMeta = { label: string; color: string };

const JOB_STATUS_META: Record<string, JobStatusMeta> = {
  QUEUED: { label: "Queued", color: "processing" },
  VALIDATING: { label: "Validating", color: "processing" },
  PROCESSING: { label: "Processing", color: "processing" },
  GENERATING_RESULT: { label: "Generating result", color: "processing" },
  AWAITING_CONFIRMATION: { label: "Awaiting confirmation", color: "warning" },
  RETRYING: { label: "Retrying", color: "warning" },
  COMPLETED: { label: "Completed", color: "success" },
  PARTIALLY_COMPLETED: { label: "Partially completed", color: "warning" },
  FAILED: { label: "Failed", color: "error" },
  CANCELLED: { label: "Cancelled", color: "default" },
  EXPIRED: { label: "Expired", color: "default" },
};

export function jobStatusMeta(status: string): JobStatusMeta {
  return (
    JOB_STATUS_META[status] ?? {
      label: status.replace(/_/g, " ").toLowerCase(),
      color: "default",
    }
  );
}

const STAGE_LABELS: Record<string, string> = {
  upload_received: "Upload received",
  parsing: "Parsing file",
  validating_rows: "Validating rows",
  preview_ready: "Validation complete",
  execution_queued: "Execution queued",
  upserting: "Writing changes",
  generating_result: "Generating result file",
  retrying: "Retrying",
  worker_recovery: "Recovered after interruption",
  validation_failed: "Validation failed",
  failed: "Failed",
  completed: "Completed",
  cancelled: "Cancelled",
  expired: "Expired",
};

export function jobStageLabel(stage: string): string {
  const key = stage.toLowerCase();
  const known = STAGE_LABELS[key];
  if (known) return known;
  const words = key.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Timeline dot color per job status. */
export function jobStatusDotColor(status: string): string {
  switch (status) {
    case "COMPLETED":
      return "#52c41a";
    case "FAILED":
      return "#ff4d4f";
    case "AWAITING_CONFIRMATION":
    case "RETRYING":
    case "PARTIALLY_COMPLETED":
      return "#faad14";
    case "CANCELLED":
    case "EXPIRED":
      return "#8c8c8c";
    default:
      return "#1677ff";
  }
}

/** Compact relative time, e.g. "just now", "3m ago", "2h ago", "5d ago". */
export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 0) return "";
  const seconds = Math.floor(diffMs / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString();
}
