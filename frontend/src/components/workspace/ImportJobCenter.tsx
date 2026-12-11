import { useEffect, useMemo, useRef, useState } from "react";
import {
  Button,
  Progress,
  Space,
  Typography,
} from "antd";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useListMasterDataImportJobsQuery } from "../../api/master-data-imports";
import { ImportJobDetailModal } from "../master-data/ImportJobDetailModal";
import { jobStatusMeta } from "../../utils/import-job-display";

const ACTIVE = new Set([
  "QUEUED",
  "VALIDATING",
  "PROCESSING",
  "GENERATING_RESULT",
  "RETRYING",
]);

// Headless job tracker mounted in the header: polls import jobs, shows the
// floating attention popup, and emits completion events for other pages.
// (The header popover list was removed by design; use Import History.)
export function ImportJobCenter() {
  const { session } = useAuth();
  const [interval, setIntervalMs] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [completedJobId, setCompletedJobId] = useState<string | null>(null);
  const previous = useRef(new Map<string, string>());
  const { data, isError } = useListMasterDataImportJobsQuery(
    { page: 1, limit: 12 },
    {
      skip: session?.portal !== "buyer",
      pollingInterval: interval,
      skipPollingIfUnfocused: true,
      refetchOnMountOrArgChange: true,
    },
  );
  const jobs = useMemo(() => data?.data ?? [], [data?.data]);
  const active = useMemo(
    () => jobs.filter((job) => ACTIVE.has(job.status)),
    [jobs],
  );
  const attention = useMemo(
    () =>
      jobs.filter(
        (job) =>
          ACTIVE.has(job.status) ||
          job.status === "AWAITING_CONFIRMATION" ||
          job.id === completedJobId,
      ),
    [jobs, completedJobId],
  );
  const attentionIds = attention.map((job) => job.id).join(",");
  const [hiddenAttention, setHiddenAttention] = useState("");
  const popupHidden = hiddenAttention === attentionIds;
  const [popupMinimized, setPopupMinimized] = useState(false);

  useEffect(() => {
    setIntervalMs(active.length ? (isError ? 10000 : 2500) : 0);
  }, [active.length, isError]);
  useEffect(() => {
    for (const job of jobs) {
      const old = previous.current.get(job.id);
      if (
        old &&
        ACTIVE.has(old) &&
        ["COMPLETED", "PARTIALLY_COMPLETED", "FAILED"].includes(job.status)
      ) {
        setCompletedJobId(job.id);
        window.dispatchEvent(
          new CustomEvent("master-data-import-refresh-notifications"),
        );
        window.dispatchEvent(
          new CustomEvent("master-data-import-complete", {
            detail: {
              entityType: job.entityType,
              jobId: job.id,
              status: job.status,
            },
          }),
        );
      }
      if (old && ACTIVE.has(old) && job.status === "AWAITING_CONFIRMATION")
        window.dispatchEvent(
          new CustomEvent("master-data-import-refresh-notifications"),
        );
      previous.current.set(job.id, job.status);
    }
  }, [jobs]);

  if (session?.portal !== "buyer") return null;
  return (
    <>
      {attention.length && !popupHidden ? (
        <section
          className={`master-data-job-popup${popupMinimized ? " master-data-job-popup--minimized" : ""}`}
          aria-label="Master Data import processing"
        >
          <header>
            <strong>
              {popupMinimized
                ? `${attention.length} import job${attention.length === 1 ? "" : "s"}`
                : "Master Data imports"}
            </strong>
            <Space size={0}>
              <Button
                type="text"
                size="small"
                aria-label={
                  popupMinimized
                    ? "Expand import popup"
                    : "Minimize import popup"
                }
                onClick={() => setPopupMinimized((value) => !value)}
              >
                {popupMinimized ? "□" : "−"}
              </Button>
              <Button
                type="text"
                size="small"
                aria-label="Hide import popup"
                onClick={() => setHiddenAttention(attentionIds)}
              >
                ×
              </Button>
            </Space>
          </header>
          {!popupMinimized ? (
            <div className="master-data-job-popup__body">
              {attention.slice(0, 3).map((job) => (
                <div key={job.id} className="master-data-job-popup__job">
                  <Typography.Text ellipsis title={job.fileName}>
                    {job.fileName}
                  </Typography.Text>
                  <Typography.Text type="secondary">
                    {job.entityType} · {jobStatusMeta(job.status).label}
                  </Typography.Text>
                  {ACTIVE.has(job.status) ? (
                    <Progress
                      size="small"
                      percent={job.progress}
                      format={() =>
                        `${job.processedRows}/${job.totalRows} rows`
                      }
                    />
                  ) : (
                    <>
                      {job.status === "AWAITING_CONFIRMATION" ? (
                        <Button
                          type="link"
                          size="small"
                          onClick={() => {
                            setSelected(job.id);
                          }}
                        >
                          Review and confirm
                        </Button>
                      ) : (
                        <Typography.Text type="secondary">
                          {job.insertedRows} inserted · {job.updatedRows}{" "}
                          updated · {job.skippedRows} skipped · {job.failedRows}{" "}
                          errors
                        </Typography.Text>
                      )}
                      {job.status !== "AWAITING_CONFIRMATION" ? (
                        <Button
                          type="link"
                          size="small"
                          onClick={() => {
                            setSelected(job.id);
                          }}
                        >
                          View summary
                        </Button>
                      ) : null}
                    </>
                  )}
                  <Button
                    type="link"
                    size="small"
                    onClick={() => {
                      setSelected(job.id);
                    }}
                  >
                    View details
                  </Button>
                </div>
              ))}
              {attention.length > 3 ? (
                <Link to="/buyer/master/import-history">
                  View all {attention.length} jobs
                </Link>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}
      <ImportJobDetailModal
        jobId={selected}
        open={Boolean(selected)}
        onClose={() => {
          setSelected(null);
        }}
      />
    </>
  );
}
