import { Suspense, lazy, useEffect, useState } from "react";
import {
  Alert,
  Button,
  Descriptions,
  Modal,
  Progress,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Timeline,
  Typography,
  message,
} from "antd";
import {
  CheckCircleFilled,
  ClockCircleFilled,
  CloseCircleFilled,
  EyeOutlined,
  LoadingOutlined,
} from "@ant-design/icons";
const ImportFilePreviewModal = lazy(() =>
  import("./ImportFilePreviewModal").then((m) => ({
    default: m.ImportFilePreviewModal,
  })),
);
import type { ColumnsType } from "antd/es/table";
import {
  formatDateTime,
  formatRelativeTime,
  jobStageLabel,
  jobStatusDotColor,
  jobStatusMeta,
} from "../../utils/import-job-display";
import {
  downloadMasterDataImportFile,
  useCancelMasterDataImportMutation,
  useConfirmMasterDataImportMutation,
  useGetMasterDataImportEventsQuery,
  useGetMasterDataImportFilesQuery,
  useGetMasterDataImportJobQuery,
  useGetMasterDataImportPreviewQuery,
  useRetryMasterDataImportMutation,
  type ImportJobFile,
  type ImportJobRow,
} from "../../api/master-data-imports";

const ACTIVE = new Set([
  "QUEUED",
  "VALIDATING",
  "PROCESSING",
  "GENERATING_RESULT",
  "RETRYING",
]);

function eventDot(status: string) {
  const color = jobStatusDotColor(status);
  if (status === "COMPLETED")
    return <CheckCircleFilled style={{ color, fontSize: 14 }} />;
  if (status === "FAILED")
    return <CloseCircleFilled style={{ color, fontSize: 14 }} />;
  if (
    status === "AWAITING_CONFIRMATION" ||
    status === "RETRYING" ||
    status === "PARTIALLY_COMPLETED"
  )
    return <ClockCircleFilled style={{ color, fontSize: 14 }} />;
  if (ACTIVE.has(status))
    return <LoadingOutlined spin style={{ color, fontSize: 14 }} />;
  return undefined;
}

export function ImportJobDetailModal({
  jobId,
  open,
  onClose,
}: {
  jobId: string | null;
  open: boolean;
  onClose: () => void;
}) {
  const id = jobId ?? "";
  const [previewState, setPreviewState] = useState({ id: "", page: 1 });
  const [previewFile, setPreviewFile] = useState<ImportJobFile | null>(null);
  const previewPage = previewState.id === id ? previewState.page : 1;
  const setPreviewPage = (page: number) => setPreviewState({ id, page });
  const [jobPolling, setJobPolling] = useState(0);
  const jobQuery = useGetMasterDataImportJobQuery(id, {
    skip: !open || !id,
    pollingInterval: jobPolling,
  });
  const job = jobQuery.data;
  const previewQuery = useGetMasterDataImportPreviewQuery(
    { id, page: previewPage },
    { skip: !open || !id },
  );
  useEffect(() => {
    setJobPolling(open && id ? 2500 : 0);
  }, [open, id]);
  const jobStatus = jobQuery.data?.status;
  useEffect(() => {
    if (jobStatus) setJobPolling(ACTIVE.has(jobStatus) ? 2500 : 0);
  }, [jobStatus]);
  const refetchPreview = previewQuery.refetch;
  useEffect(() => {
    if (jobQuery.data?.status) void refetchPreview();
  }, [jobQuery.data?.status, refetchPreview]);
  const eventsQuery = useGetMasterDataImportEventsQuery(id, {
    skip: !open || !id,
    pollingInterval: open && job && ACTIVE.has(job.status) ? 5000 : 0,
  });
  const filesQuery = useGetMasterDataImportFilesQuery(id, {
    skip: !open || !id,
  });
  const [confirm, { isLoading: confirming }] =
    useConfirmMasterDataImportMutation();
  const [cancel, { isLoading: cancelling }] =
    useCancelMasterDataImportMutation();
  const [retry, { isLoading: retrying }] = useRetryMasterDataImportMutation();
  const rows = previewQuery.data?.rows ?? [];
  const columns: ColumnsType<ImportJobRow> = [
    { title: "Excel row", dataIndex: "rowNumber", width: 90, fixed: "left" },
    { title: "Action", dataIndex: "action", width: 110 },
    {
      title: "Business key",
      render: (_, row) =>
        String(
          row.plannedData?.itemCode ??
            row.plannedData?.code ??
            row.sourceData.itemCode ??
            row.sourceData.code ??
            "",
        ),
    },
    {
      title: "Before",
      render: (_, row) => (
        <pre className="master-data-import__json">
          {row.beforeData ? JSON.stringify(row.beforeData, null, 2) : "—"}
        </pre>
      ),
    },
    {
      title: "After",
      render: (_, row) => (
        <pre className="master-data-import__json">
          {row.plannedData ? JSON.stringify(row.plannedData, null, 2) : "—"}
        </pre>
      ),
    },
    {
      title: "Error",
      render: (_, row) =>
        row.errorMessage ? (
          <Typography.Text type="danger">{row.errorMessage}</Typography.Text>
        ) : (
          "—"
        ),
    },
  ];
  const fileRows = (filesQuery.data ?? []) as ImportJobFile[];
  const tabs = [
    {
      key: "overview",
      label: "Overview",
      children: job ? (
        <Space direction="vertical" size="large" style={{ width: "100%" }}>
          <Descriptions
            bordered
            size="small"
            column={2}
            items={[
              { key: "id", label: "Job ID", children: job.id },
              { key: "file", label: "File", children: job.fileName },
              { key: "type", label: "Master Data", children: job.entityType },
              {
                key: "status",
                label: "Status",
                children: (
                  <Tag color={jobStatusMeta(job.status).color}>
                    {jobStatusMeta(job.status).label}
                  </Tag>
                ),
              },
              {
                key: "created",
                label: "Created",
                children: (
                  <Space size={4} wrap>
                    <span>{formatDateTime(job.createdAt)}</span>
                    <Typography.Text type="secondary">
                      ({formatRelativeTime(job.createdAt)})
                    </Typography.Text>
                  </Space>
                ),
              },
              {
                key: "finished",
                label: "Completed",
                children: job.completedAt ? (
                  <Space size={4} wrap>
                    <span>{formatDateTime(job.completedAt)}</span>
                    <Typography.Text type="secondary">
                      ({formatRelativeTime(job.completedAt)})
                    </Typography.Text>
                  </Space>
                ) : (
                  "—"
                ),
              },
            ]}
          />
          <Progress
            percent={job.progress}
            status={
              job.status === "FAILED"
                ? "exception"
                : job.status === "COMPLETED"
                  ? "success"
                  : "active"
            }
          />
          <Space wrap size="large">
            <Statistic
              title="Processed"
              value={job.processedRows}
              suffix={`/ ${job.totalRows}`}
            />
            <Statistic title="Inserted" value={job.insertedRows} />
            <Statistic title="Updated" value={job.updatedRows} />
            <Statistic title="Skipped" value={job.skippedRows} />
            <Statistic title="Errors" value={job.failedRows} />
          </Space>
          {job.status === "AWAITING_CONFIRMATION" ? (
            <Alert
              type="info"
              showIcon
              message="Validation is complete. Review the preview, then confirm to write these changes."
              action={
                <Button
                  type="primary"
                  loading={confirming}
                  onClick={() =>
                    void confirm({
                      id: job.id,
                      previewVersion: job.previewVersion,
                    })
                      .unwrap()
                      .catch((e) => message.error(String(e)))
                  }
                >
                  Confirm import
                </Button>
              }
            />
          ) : null}
          {job.errorMessage ? (
            <Alert
              type="error"
              message={job.errorCode ?? "Import failed"}
              description={job.errorMessage}
            />
          ) : null}
          <Space>
            {["QUEUED", "VALIDATING", "AWAITING_CONFIRMATION"].includes(
              job.status,
            ) ? (
              <Button
                danger
                loading={cancelling}
                onClick={() =>
                  void cancel(job.id)
                    .unwrap()
                    .catch((e) => message.error(String(e)))
                }
              >
                Cancel
              </Button>
            ) : null}
            {job.status === "FAILED" &&
            job.errorCode !== "VALIDATION_FAILED" ? (
              <Button
                loading={retrying}
                onClick={() =>
                  void retry(job.id)
                    .unwrap()
                    .catch((e) => message.error(String(e)))
                }
              >
                Retry
              </Button>
            ) : null}
          </Space>
        </Space>
      ) : (
        <Typography.Text type="secondary">Loading job…</Typography.Text>
      ),
    },
    {
      key: "timeline",
      label: "Activity Log",
      children:
        eventsQuery.isLoading && !eventsQuery.data ? (
          <Typography.Text type="secondary">Loading log…</Typography.Text>
        ) : (eventsQuery.data ?? []).length === 0 ? (
          <Typography.Text type="secondary">No activity yet.</Typography.Text>
        ) : (
          <Timeline
            items={(eventsQuery.data ?? []).map((event) => {
              const stageLabel = jobStageLabel(event.stage);
              const headline = event.message || stageLabel;
              const meta = [
                headline.toLowerCase() === stageLabel.toLowerCase()
                  ? null
                  : stageLabel,
                formatRelativeTime(event.createdAt),
                formatDateTime(event.createdAt),
              ]
                .filter(Boolean)
                .join(" · ");
              return {
                color: jobStatusDotColor(event.status),
                dot: eventDot(event.status),
                children: (
                  <Space direction="vertical" size={0}>
                    <Typography.Text strong={event.status === "FAILED"}>
                      {headline}
                    </Typography.Text>
                    <Typography.Text type="secondary">{meta}</Typography.Text>
                  </Space>
                ),
              };
            })}
          />
        ),
    },
    {
      key: "changes",
      label: "Data Changes",
      children: (
        <Table<ImportJobRow>
          rowKey="rowNumber"
          size="small"
          scroll={{ x: 1000, y: "calc(90vh - 250px)" }}
          pagination={{
            current: previewPage,
            pageSize: previewQuery.data?.limit ?? 50,
            total: previewQuery.data?.total ?? 0,
            showSizeChanger: false,
            onChange: setPreviewPage,
          }}
          columns={columns}
          dataSource={rows}
          loading={previewQuery.isFetching}
        />
      ),
    },
    {
      key: "errors",
      label: `Validation Errors (${job?.failedRows ?? 0})`,
      children: (
        <Table<ImportJobRow>
          rowKey="rowNumber"
          size="small"
          scroll={{ x: 900, y: "calc(90vh - 250px)" }}
          pagination={{
            current: previewPage,
            pageSize: previewQuery.data?.limit ?? 50,
            total: previewQuery.data?.total ?? 0,
            showSizeChanger: false,
            onChange: setPreviewPage,
          }}
          columns={columns.filter(
            (col) =>
              col.title === "Excel row" ||
              col.title === "Business key" ||
              col.title === "Error",
          )}
          dataSource={rows.filter((row) => row.status === "ERROR")}
          loading={previewQuery.isFetching}
        />
      ),
    },
    {
      key: "files",
      label: "Files",
      children: (
        <Table<ImportJobFile>
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={fileRows}
          columns={[
            { title: "Type", dataIndex: "fileType" },
            { title: "File", dataIndex: "originalFileName" },
            {
              title: "Size",
              dataIndex: "fileSize",
              render: (size: number) => `${(size / 1024).toFixed(1)} KB`,
            },
            {
              title: "Created",
              dataIndex: "createdAt",
              render: (date: string) => new Date(date).toLocaleString(),
            },
            {
              title: "Action",
              render: (_, file) => (
                <Space size={0}>
                  <Button
                    type="link"
                    icon={<EyeOutlined />}
                    onClick={() => setPreviewFile(file)}
                  >
                    Preview
                  </Button>
                  <Button
                    type="link"
                    onClick={() =>
                      void downloadMasterDataImportFile(
                        id,
                        file.id,
                        file.originalFileName,
                      ).catch((e) => message.error(String(e)))
                    }
                  >
                    Download
                  </Button>
                </Space>
              ),
            },
          ]}
        />
      ),
    },
  ];
  return (
    <>
      <Modal
        title="Master Data Import Job"
        width="90vw"
        centered
        footer={null}
        open={open}
        onCancel={onClose}
        destroyOnHidden
        styles={{
          content: {
            height: "90vh",
            display: "flex",
            flexDirection: "column",
          },
          body: { flex: 1, minHeight: 0, overflowY: "auto" },
        }}
      >
        {jobQuery.isError ? (
          <Alert type="error" message="Could not load import job" />
        ) : (
          <Tabs items={tabs} />
        )}
      </Modal>
      {previewFile ? (
        <Suspense fallback={null}>
          <ImportFilePreviewModal
            jobId={id}
            file={previewFile}
            onClose={() => setPreviewFile(null)}
          />
        </Suspense>
      ) : null}
    </>
  );
}
