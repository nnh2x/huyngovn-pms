import { useEffect, useMemo, useRef, useState } from "react";
import {
  Badge,
  Button,
  List,
  Popover,
  Progress,
  Space,
  Tag,
  Typography,
} from "antd";
import { UnorderedListOutlined } from "@ant-design/icons";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  useListMasterDataImportJobsQuery,
  type ImportJob,
} from "../../api/master-data-imports";
import { ImportJobDetailDrawer } from "../master-data/ImportJobDetailDrawer";

const ACTIVE = new Set([
  "QUEUED",
  "VALIDATING",
  "PROCESSING",
  "GENERATING_RESULT",
  "RETRYING",
]);

export function ImportJobCenter() {
  const { session } = useAuth();
  const [interval, setIntervalMs] = useState(0);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [completedJobId, setCompletedJobId] = useState<string | null>(null);
  const previous = useRef(new Map<string, string>());
  const { data, isFetching, isError } = useListMasterDataImportJobsQuery(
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
  const content = (
    <div className="master-data-job-center">
      <div className="master-data-job-center__head">
        <strong>Import jobs</strong>
        <Link to="/buyer/master/import-history">History</Link>
      </div>
      <List
        size="small"
        loading={isFetching && !jobs.length}
        dataSource={jobs}
        locale={{ emptyText: "No import jobs" }}
        renderItem={(job: ImportJob) => (
          <List.Item
            actions={[
              <Button
                key="details"
                type="link"
                onClick={() => {
                  setSelected(job.id);
                  setOpen(true);
                }}
              >
                Details
              </Button>,
            ]}
          >
            <List.Item.Meta
              title={
                <Space>
                  <Typography.Text ellipsis style={{ maxWidth: 190 }}>
                    {job.fileName}
                  </Typography.Text>
                  <Tag
                    color={
                      ACTIVE.has(job.status)
                        ? "processing"
                        : job.status === "COMPLETED"
                          ? "success"
                          : job.status === "FAILED"
                            ? "error"
                            : "default"
                    }
                  >
                    {job.status}
                  </Tag>
                </Space>
              }
              description={
                <>
                  <Typography.Text type="secondary">
                    {job.entityType} · {job.processedRows}/{job.totalRows} rows
                  </Typography.Text>
                  {ACTIVE.has(job.status) ? (
                    <Progress size="small" percent={job.progress} showInfo />
                  ) : null}
                  {job.status === "AWAITING_CONFIRMATION" ? (
                    <Button
                      type="link"
                      size="small"
                      onClick={() => {
                        setSelected(job.id);
                        setOpen(true);
                      }}
                    >
                      Preview and confirm
                    </Button>
                  ) : null}
                </>
              }
            />
          </List.Item>
        )}
      />
    </div>
  );
  return (
    <>
      <Popover
        content={content}
        trigger="click"
        placement="bottomRight"
        open={open && selected === null}
        onOpenChange={setOpen}
        title={null}
      >
        <Badge count={active.length} size="small">
          <Button
            type="text"
            size="large"
            aria-label="Import Job Center"
            icon={<UnorderedListOutlined />}
          />
        </Badge>
      </Popover>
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
                    {job.entityType} · {job.status}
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
                            setOpen(true);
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
                            setOpen(true);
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
                      setOpen(true);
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
      <ImportJobDetailDrawer
        jobId={selected}
        open={Boolean(selected)}
        onClose={() => {
          setSelected(null);
          setOpen(false);
        }}
      />
    </>
  );
}
