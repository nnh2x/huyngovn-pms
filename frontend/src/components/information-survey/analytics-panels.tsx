import { useMemo, useState } from "react";
import { Alert, Checkbox, Empty, Space, Table, Tag, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useI18n } from "../../i18n/LocaleProvider";
import type {
  ComparisonData,
  DemandConsolidation,
} from "../../types/information-survey";

export function ComparisonMatrix({ data }: { data: ComparisonData }) {
  const { t } = useI18n();
  const [selected, setSelected] = useState<string[] | null>(null);
  const columnsVisible = useMemo(() => {
    const all = data.columns;
    const chosen = selected ?? all.map((c) => c.assignmentId);
    return all.filter((c) => chosen.includes(c.assignmentId));
  }, [data, selected]);

  if (!data.columns.length) {
    return <Empty description={t("infoSurvey.panel.noAssignments")} />;
  }
  const toggle = (id: string, checked: boolean) => {
    const current = selected ?? data.columns.map((c) => c.assignmentId);
    setSelected(checked ? [...current, id] : current.filter((x) => x !== id));
  };

  type Row = {
    key: string;
    field: string;
    section: string;
    values: string[];
    fileCounts: string[];
  };
  const rows: Row[] = data.rows.map((r) => {
    const meta = data.fields.find((f) => f.fieldKey === r.fieldKey);
    const idxById = new Map(data.columns.map((c, i) => [c.assignmentId, i]));
    const values = columnsVisible.map(
      (c) => r.cells[idxById.get(c.assignmentId) ?? -1] ?? "",
    );
    const fileCounts = columnsVisible.map((c) => {
      const n = c.attachmentsByField[r.fieldKey] ?? 0;
      return n ? `${n} ${t("infoSurvey.panel.filesSuffix")}` : "";
    });
    return {
      key: r.fieldKey,
      field: meta?.label ?? r.fieldKey,
      section: meta?.sectionTitle ?? r.sectionKey,
      values,
      fileCounts,
    };
  });

  const submittedCount = data.columns.filter((c) =>
    ["submitted", "accepted", "rejected"].includes(c.status),
  ).length;
  const statusColor = (status: string) =>
    status === "accepted" || status === "submitted"
      ? "green"
      : status === "rejected" || status === "overdue"
        ? "red"
        : status === "revision_required"
          ? "orange"
          : status === "pending"
            ? "gold"
            : "default";
  const statusLabel = (status: string) => {
    const key = `status.${status}`;
    return t(key as never) === key
      ? status.replaceAll("_", " ")
      : t(key as never);
  };

  const columns: ColumnsType<Row> = [
    {
      title: t("infoSurvey.panel.criterion"),
      dataIndex: "field",
      key: "field",
      width: 260,
      fixed: "left",
    },
    ...columnsVisible.map((c, i) => ({
      title: (
        <div>
          <div>{c.label}</div>
          <Tag color={statusColor(c.status)}>{statusLabel(c.status)}</Tag>
          {c.totalScore != null ? (
            <Tag color="blue">Score {c.totalScore}</Tag>
          ) : null}
        </div>
      ),
      key: c.assignmentId,
      width: 260,
      render: (_v: unknown, row: Row) => {
        const value = row.values[i] ?? "";
        const distinct = new Set(row.values.filter(Boolean));
        const differs = distinct.size > 1 && value !== "";
        return (
          <div
            style={
              differs
                ? { background: "#fff7e6", padding: 4, borderRadius: 4 }
                : undefined
            }
          >
            <Typography.Text>{value || "—"}</Typography.Text>
            {row.fileCounts[i] ? (
              <div>
                <Tag>{row.fileCounts[i]}</Tag>
              </div>
            ) : null}
          </div>
        );
      },
    })),
  ];

  return (
    <div>
      <Space wrap size={8} style={{ marginBottom: 12 }}>
        <Tag>
          {t("infoSurvey.overview.totalAssignments")}: {data.columns.length}
        </Tag>
        <Tag color="green">
          {t("infoSurvey.overview.submittedResponses")}: {submittedCount}
        </Tag>
        <Tag color="gold">
          {t("infoSurvey.overview.pendingResponses")}:{" "}
          {data.columns.length - submittedCount}
        </Tag>
      </Space>
      {data.columns.length > 3 ? (
        <Space wrap style={{ marginBottom: 12 }}>
          <Typography.Text strong>
            {t("infoSurvey.panel.compareLabel")}
          </Typography.Text>
          {data.columns.map((c) => (
            <Checkbox
              key={c.assignmentId}
              checked={(
                selected ?? data.columns.map((x) => x.assignmentId)
              ).includes(c.assignmentId)}
              onChange={(e) => toggle(c.assignmentId, e.target.checked)}
            >
              {c.label}
            </Checkbox>
          ))}
        </Space>
      ) : null}
      <div style={{ overflowX: "auto" }}>
        <div style={{ width: 260 + columnsVisible.length * 260 }}>
          <Table<Row>
            size="small"
            pagination={false}
            rowKey="key"
            columns={columns}
            dataSource={rows}
            scroll={{ x: 260 + columnsVisible.length * 260 }}
          />
        </div>
      </div>
      <Typography.Text type="secondary">
        {t("infoSurvey.panel.highlightHint")}
      </Typography.Text>
    </div>
  );
}

export function DemandConsolidationPanel({
  data,
}: {
  data: DemandConsolidation;
}) {
  const { t } = useI18n();
  const columns: ColumnsType<DemandConsolidation["rows"][number]> = [
    {
      title: t("infoSurvey.panel.groupCol"),
      dataIndex: "label",
      key: "label",
      render: (v: string, r) => v || r.itemName || r.key,
    },
    {
      title: t("infoSurvey.panel.itemCol"),
      dataIndex: "itemName",
      key: "itemName",
      render: (v: string | null, r) =>
        v ?? (r.needsMapping ? t("infoSurvey.panel.unmappedItem") : "—"),
    },
    {
      title: t("infoSurvey.panel.categoryCol"),
      dataIndex: "category",
      key: "category",
      render: (v) => v ?? "—",
    },
    {
      title: t("infoSurvey.panel.departmentCol"),
      dataIndex: "department",
      key: "department",
      render: (v) => v ?? "—",
    },
    {
      title: t("infoSurvey.panel.quantityCol"),
      key: "quantity",
      render: (_v, r) => `${r.quantity ?? 0} ${r.uom ?? ""}`,
    },
    {
      title: t("infoSurvey.panel.amountCol"),
      key: "amount",
      render: (_v, r) =>
        r.estimatedTotalAmount != null
          ? `${r.currency ?? ""} ${r.estimatedTotalAmount.toLocaleString()}`
          : "—",
    },
    {
      title: t("infoSurvey.panel.periodCol"),
      key: "period",
      render: (_v, r) =>
        r.expectedFrom
          ? `${r.expectedFrom}${r.expectedTo && r.expectedTo !== r.expectedFrom ? ` ~ ${r.expectedTo}` : ""}`
          : "—",
    },
    {
      title: t("infoSurvey.panel.priorityCol"),
      dataIndex: "priorities",
      key: "priorities",
      render: (v: string[]) => v.join(", ") || "—",
    },
    {
      title: t("infoSurvey.panel.mappingCol"),
      key: "mapping",
      render: (_v, r) =>
        r.needsMapping ? (
          <Tag color="orange">{t("infoSurvey.panel.needsMapping")}</Tag>
        ) : (
          <Tag color="green">{t("infoSurvey.panel.mapped")}</Tag>
        ),
    },
    {
      title: t("infoSurvey.panel.linesCol"),
      dataIndex: "lineCount",
      key: "lineCount",
    },
  ];
  return (
    <div>
      {data.warnings.length ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message={t("infoSurvey.panel.mappingIncomplete")}
          description={data.warnings.join(" · ")}
        />
      ) : null}
      <Space style={{ marginBottom: 12 }}>
        <Typography.Text>
          {data.totalLines} {t("infoSurvey.panel.demandLines")} ·{" "}
          {new Set(data.lines.map((l) => l.responseId)).size}{" "}
          {t("infoSurvey.panel.fromResponses")}
        </Typography.Text>
        {data.unmappedLines ? (
          <Tag color="orange">
            {data.unmappedLines} {t("infoSurvey.panel.unmappedLines")}
          </Tag>
        ) : null}
        <Typography.Text type="secondary">
          {t("infoSurvey.panel.quantityHint")}
        </Typography.Text>
      </Space>
      <Table<DemandConsolidation["rows"][number]>
        size="small"
        pagination={false}
        rowKey="key"
        columns={columns}
        dataSource={data.rows}
        expandable={{
          expandedRowRender: (r) => (
            <Table
              size="small"
              pagination={false}
              rowKey={(l, i) => `${l.responseId}-${i}`}
              dataSource={r.lines}
              columns={[
                {
                  title: t("infoSurvey.panel.departmentCol"),
                  dataIndex: "department",
                },
                {
                  title: t("infoSurvey.panel.itemCol"),
                  dataIndex: "itemName",
                  render: (v: string | null) => v ?? "—",
                },
                {
                  title: t("infoSurvey.panel.quantityCol"),
                  render: (_x, l) => `${l.quantity ?? ""} ${l.uom ?? ""}`,
                },
                {
                  title: t("infoSurvey.panel.unitPriceCol"),
                  render: (_x, l) =>
                    l.estimatedUnitPrice != null
                      ? `${l.currency ?? ""} ${l.estimatedUnitPrice.toLocaleString()}`
                      : "—",
                },
                {
                  title: t("infoSurvey.panel.expectedCol"),
                  dataIndex: "expectedDate",
                  render: (v: string | null) => v ?? "—",
                },
              ]}
            />
          ),
        }}
        locale={{ emptyText: t("infoSurvey.panel.noDemandLines") }}
      />
    </div>
  );
}
