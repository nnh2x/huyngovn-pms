import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Descriptions,
  Drawer,
  Progress,
  Space,
  Statistic,
  Table,
  Tabs,
  Timeline,
  Typography,
  message,
} from "antd";
import type { ColumnsType } from "antd/es/table";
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

export function ImportJobDetailDrawer({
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
  const filesQuery = useGetMasterDataImportFilesQuery(id, { skip: !open || !id });
  const [confirm, { isLoading: confirming }] = useConfirmMasterDataImportMutation();
  const [cancel, { isLoading: cancelling }] = useCancelMasterDataImportMutation();
  const [retry, { isLoading: retrying }] = useRetryMasterDataImportMutation();
  const rows = previewQuery.data?.rows ?? [];
  const columns: ColumnsType<ImportJobRow> = [
    { title: "Excel row", dataIndex: "rowNumber", width: 90, fixed: "left" },
    { title: "Action", dataIndex: "action", width: 110 },
    {
      title: "Business key",
      render: (_, row) =>
        String(row.plannedData?.itemCode ?? row.sourceData.itemCode ?? ""),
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
              { key: "status", label: "Status", children: job.status },
              {
                key: "created",
                label: "Created",
                children: new Date(job.createdAt).toLocaleString(),
              },
              {
                key: "finished",
                label: "Completed",
                children: job.completedAt
                  ? new Date(job.completedAt).toLocaleString()
                  : "—",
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
          <Space wrap>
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
      label: "Processing Timeline",
      children: (
        <Timeline
          items={(eventsQuery.data ?? []).map((event) => ({
            children: (
              <>
                <strong>{event.status}</strong> · {event.stage}
                <div>{event.message}</div>
                <Typography.Text type="secondary">
                  {new Date(event.createdAt).toLocaleString()}
                </Typography.Text>
              </>
            ),
          }))}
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
          scroll={{ x: 1000, y: 440 }}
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
          scroll={{ x: 900, y: 440 }}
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
              ),
            },
          ]}
        />
      ),
    },
    {
      key: "audit",
      label: "Audit Log",
      children: (
        <Timeline
          items={(eventsQuery.data ?? []).map((event) => ({
            children: `${event.status}: ${event.message ?? event.stage} · ${new Date(event.createdAt).toLocaleString()}`,
          }))}
        />
      ),
    },
  ];
  return (
    <Drawer
      title="Master Data Import Job"
      width="min(1100px, 94vw)"
      open={open}
      onClose={onClose}
      destroyOnHidden
    >
      {jobQuery.isError ? (
        <Alert type="error" message="Could not load import job" />
      ) : (
        <Tabs items={tabs} />
      )}
    </Drawer>
  );
}
