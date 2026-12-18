import { useCallback, useMemo, useState } from "react";
import {
  Button,
  DatePicker,
  Input,
  Popover,
  Progress,
  Select,
  Space,
  Tag,
  Typography,
} from "antd";
import type { TableColumnsType } from "antd";
import dayjs from "dayjs";
import { useSearchParams } from "react-router-dom";
import {
  useListMasterDataImportJobsQuery,
  useCancelMasterDataImportMutation,
  useRetryMasterDataImportMutation,
  useGetMasterDataImportFilesQuery,
  type ImportJob,
} from "../../api/master-data-imports";
import { downloadMasterDataImportFile } from "../../api/master-data-imports";
import {
  CollapsibleSearchPanel,
  FilterField,
  SearchFilterForm,
} from "../../components/ui/CollapsibleSearchPanel";
import { EnterpriseTable } from "../../components/ui/EnterpriseTable";
import {
  MasterPanel,
  MasterToolbar,
} from "../../components/master-data/shared";
import { useI18n } from "../../i18n/LocaleProvider";
import { ImportJobDetailModal } from "../../components/master-data/ImportJobDetailModal";
import {
  formatDateTime,
  formatRelativeTime,
  jobStatusMeta,
} from "../../utils/import-job-display";

export function BuyerMasterDataImportHistoryPage() {
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const [draft, setDraft] = useState({
    search: "",
    status: "",
    mode: "",
    userId: "",
    dates: null as [string, string] | null,
  });
  const [filters, setFilters] = useState(draft);
  const [page, setPage] = useState(1);
  const detail = searchParams.get("jobId");
  const entityParam = searchParams.get("entityType") ?? "";
  const entityType = [
    "items",
    "locations",
    "uom",
    "currencies",
    "cost-centers",
  ].includes(entityParam)
    ? entityParam
    : "items";
  const openDetail = useCallback(
    (jobId: string) =>
      setSearchParams((current) => {
        const next = new URLSearchParams(current);
        next.set("jobId", jobId);
        return next;
      }),
    [setSearchParams],
  );
  const params = {
    page,
    limit: 20,
    search: filters.search || undefined,
    entityType,
    status: filters.status || undefined,
    importMode: filters.mode || undefined,
    userId: filters.userId || undefined,
    from: filters.dates?.[0],
    to: filters.dates?.[1],
  };
  const { data, isFetching, refetch } = useListMasterDataImportJobsQuery(
    params,
    {
      pollingInterval: 0,
    },
  );
  const [cancel] = useCancelMasterDataImportMutation();
  const [retry] = useRetryMasterDataImportMutation();
  const rows = data?.data ?? [];
  const columns = useMemo<TableColumnsType<ImportJob>>(
    () => [
      {
        title: "Job ID",
        dataIndex: "id",
        key: "id",
        width: 220,
        ellipsis: true,
      },
      {
        title: t("importHistory.entity"),
        dataIndex: "entityType",
        key: "entityType",
        width: 130,
      },
      {
        title: t("importHistory.file"),
        dataIndex: "fileName",
        key: "fileName",
        ellipsis: true,
      },
      {
        title: t("importHistory.mode"),
        dataIndex: "importMode",
        key: "importMode",
        width: 100,
      },
      {
        title: t("common.status"),
        dataIndex: "status",
        key: "status",
        width: 170,
        render: (status: string) => (
          <Tag color={jobStatusMeta(status).color}>
            {jobStatusMeta(status).label}
          </Tag>
        ),
      },
      {
        title: t("importHistory.progress"),
        key: "progress",
        width: 150,
        render: (_, job) => (
          <Space direction="vertical" size={0} style={{ width: "100%" }}>
            <Progress
              size="small"
              percent={job.progress}
              showInfo={false}
              status={
                job.status === "FAILED"
                  ? "exception"
                  : job.status === "COMPLETED"
                    ? "success"
                    : undefined
              }
            />
            <Typography.Text type="secondary">
              {job.progress}% · {job.processedRows}/{job.totalRows}
            </Typography.Text>
          </Space>
        ),
      },
      {
        title: t("importHistory.inserted"),
        dataIndex: "insertedRows",
        key: "insertedRows",
        width: 90,
      },
      {
        title: t("importHistory.updated"),
        dataIndex: "updatedRows",
        key: "updatedRows",
        width: 90,
      },
      {
        title: t("importHistory.skipped"),
        dataIndex: "skippedRows",
        key: "skippedRows",
        width: 90,
      },
      {
        title: t("importHistory.errors"),
        dataIndex: "failedRows",
        key: "failedRows",
        width: 80,
      },
      {
        title: t("importHistory.createdBy"),
        dataIndex: "createdByName",
        key: "createdBy",
        width: 180,
        ellipsis: true,
        render: (_, job) => job.createdByName ?? job.createdBy,
      },
      {
        title: t("common.created"),
        dataIndex: "createdAt",
        key: "createdAt",
        width: 210,
        ellipsis: true,
        render: (date: string) =>
          `${formatDateTime(date)} (${formatRelativeTime(date)})`,
      },
      {
        title: t("importHistory.completed"),
        dataIndex: "completedAt",
        key: "completedAt",
        width: 210,
        ellipsis: true,
        render: (date: string | null) =>
          date ? `${formatDateTime(date)} (${formatRelativeTime(date)})` : "—",
      },
      {
        title: t("common.actions"),
        key: "actions",
        fixed: "right",
        width: 300,
        render: (_, job) => (
          <Space wrap size={4}>
            <Button type="link" size="small" onClick={() => openDetail(job.id)}>
              {t("importHistory.detail")}
            </Button>
            {["QUEUED", "VALIDATING", "AWAITING_CONFIRMATION"].includes(
              job.status,
            ) ? (
              <Button
                type="link"
                danger
                size="small"
                onClick={() => void cancel(job.id)}
              >
                Cancel
              </Button>
            ) : null}
            {job.status === "FAILED" &&
            job.errorCode !== "VALIDATION_FAILED" ? (
              <Button
                type="link"
                size="small"
                onClick={() => void retry(job.id)}
              >
                Retry
              </Button>
            ) : null}
            <ImportFilesAction job={job} />
          </Space>
        ),
      },
    ],
    [cancel, retry, openDetail, t],
  );
  function search() {
    setPage(1);
    setFilters({ ...draft, dates: draft.dates });
  }
  function reset() {
    setDraft({ search: "", status: "", mode: "", userId: "", dates: null });
    setFilters({ search: "", status: "", mode: "", userId: "", dates: null });
    setPage(1);
  }
  return (
    <div className="ws-list ws-list--fill">
      <CollapsibleSearchPanel
        onSearch={search}
        onReset={reset}
        loading={isFetching}
      >
        <SearchFilterForm>
          <FilterField label={t("importHistory.fileOrJobId")}>
            <Input
              allowClear
              value={draft.search}
              onChange={(e) => setDraft({ ...draft, search: e.target.value })}
            />
          </FilterField>
          <FilterField label={t("importHistory.entityType")}>
            <Select
              value={entityType}
              options={[
                { value: "items", label: "Items" },
                { value: "locations", label: "Locations" },
                { value: "uom", label: "Units of measure" },
                { value: "currencies", label: "Currencies" },
                { value: "cost-centers", label: "Cost centers" },
              ]}
              onChange={(value) => {
                setPage(1);
                setSearchParams((current) => {
                  const next = new URLSearchParams(current);
                  next.set("entityType", value);
                  return next;
                });
              }}
            />
          </FilterField>
          <FilterField label={t("common.status")}>
            <Select
              allowClear
              value={draft.status || undefined}
              onChange={(status) =>
                setDraft({ ...draft, status: status ?? "" })
              }
              options={[
                "QUEUED",
                "VALIDATING",
                "AWAITING_CONFIRMATION",
                "PROCESSING",
                "GENERATING_RESULT",
                "COMPLETED",
                "PARTIALLY_COMPLETED",
                "FAILED",
                "RETRYING",
                "CANCELLED",
                "EXPIRED",
              ].map((value) => ({ value, label: value }))}
            />
          </FilterField>
          <FilterField label={t("importHistory.mode")}>
            <Select
              allowClear
              value={draft.mode || undefined}
              onChange={(mode) => setDraft({ ...draft, mode: mode ?? "" })}
              options={[{ value: "UPSERT", label: "Upsert" }]}
            />
          </FilterField>
          <FilterField label={t("importHistory.createdByUserId")}>
            <Input
              allowClear
              value={draft.userId}
              onChange={(e) => setDraft({ ...draft, userId: e.target.value })}
            />
          </FilterField>
          <FilterField label={t("importHistory.dateRange")}>
            <DatePicker.RangePicker
              placeholder={[
                t("importHistory.startDate"),
                t("importHistory.endDate"),
              ]}
              value={
                draft.dates
                  ? [dayjs(draft.dates[0]), dayjs(draft.dates[1])]
                  : null
              }
              onChange={(value) =>
                setDraft({
                  ...draft,
                  dates:
                    value?.[0] && value[1]
                      ? [
                          value[0].format("YYYY-MM-DD"),
                          value[1].format("YYYY-MM-DD"),
                        ]
                      : null,
                })
              }
            />
          </FilterField>
        </SearchFilterForm>
      </CollapsibleSearchPanel>
      <MasterPanel title={t("nav.importHistory")} error={null}>
        <MasterToolbar
          count={data?.total ?? 0}
          onRefresh={() => void refetch()}
          refreshLoading={isFetching}
        />
        <EnterpriseTable<ImportJob>
          rowKey="id"
          columns={columns}
          dataSource={rows}
          loading={isFetching}
          scroll={{ x: 1900, y: "calc(100vh - 390px)" }}
          pagination={{
            current: page,
            pageSize: 20,
            total: data?.total ?? 0,
            showSizeChanger: false,
            onChange: setPage,
          }}
        />
      </MasterPanel>
      <ImportJobDetailModal
        jobId={detail}
        open={Boolean(detail)}
        onClose={() => {
          setSearchParams(
            (current) => {
              const next = new URLSearchParams(current);
              next.delete("jobId");
              return next;
            },
            { replace: true },
          );
        }}
      />
    </div>
  );
}

function ImportFilesAction({ job }: { job: ImportJob }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const { data = [] } = useGetMasterDataImportFilesQuery(job.id, {
    skip: !open,
  });
  const content = (
    <Space direction="vertical">
      {data.map((file) => (
        <Button
          key={file.id}
          type="link"
          size="small"
          onClick={() =>
            void downloadMasterDataImportFile(
              job.id,
              file.id,
              file.originalFileName,
            )
          }
        >
          {file.fileType}: {file.originalFileName}
        </Button>
      ))}
    </Space>
  );
  return (
    <Popover
      trigger="click"
      open={open}
      onOpenChange={setOpen}
      content={content}
    >
      <Button type="link" size="small">
        {t("importHistory.files")}
      </Button>
    </Popover>
  );
}
