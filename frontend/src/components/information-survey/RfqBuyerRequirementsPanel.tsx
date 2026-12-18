import { useCallback, useEffect, useMemo, useState } from "react";
import {
  App as AntApp,
  Button,
  Card,
  Empty,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { DownloadOutlined } from "@ant-design/icons";
import {
  downloadInformationFile,
  useInformationSurveyApi,
} from "../../api/information-survey";
import { useI18n } from "../../i18n/LocaleProvider";
import type {
  EventRfqRequirementLine,
  RequirementComparison,
  RequirementComparisonRow,
} from "../../types/information-survey";
import {
  formatAnswerValueClient,
  isEmptyValue,
} from "../../utils/dynamic-form";
import { QuotationRfqRequirementsDrawer } from "./QuotationRfqRequirementsDrawer";
import {
  CompletionTag,
  DocumentReviewTag,
  RequirementLevelTag,
} from "./rfq-requirement-shared";

type ComparisonSupplier = RequirementComparison["suppliers"][number];

export function RfqBuyerRequirementsPanel({
  eventId,
  lineLabels,
}: {
  eventId: string;
  /** rfqLineId -> human item label */
  lineLabels: Record<string, string>;
}) {
  const { t } = useI18n();
  const api = useInformationSurveyApi();
  const { message } = AntApp.useApp();

  const [inherited, setInherited] = useState<EventRfqRequirementLine[]>([]);
  const [templateNameById, setTemplateNameById] = useState<
    Record<string, string>
  >({});
  const [comparison, setComparison] = useState<RequirementComparison | null>(
    null,
  );
  const [supplierById, setSupplierById] = useState<
    Record<string, ComparisonSupplier>
  >({});
  const [loadingComparison, setLoadingComparison] = useState(false);

  const [itemFilter, setItemFilter] = useState<string | undefined>(undefined);
  const [supplierFilter, setSupplierFilter] = useState<string[]>([]);
  const [templateFilter, setTemplateFilter] = useState<string | undefined>(
    undefined,
  );
  const [statusFilter, setStatusFilter] = useState<string | undefined>(
    undefined,
  );

  const [reviewTarget, setReviewTarget] = useState<{
    quotationId: string;
    reqId: string;
  } | null>(null);

  const loadInherited = useCallback(async () => {
    try {
      const [lines, tplRes] = await Promise.all([
        api.listEventRfqRequirements(eventId),
        api.listTemplates({
          templateType: "rfq_pr_item_requirement",
          page: 1,
          limit: 100,
        }),
      ]);
      setInherited(lines);
      const names: Record<string, string> = {};
      for (const tpl of tplRes.data) names[tpl.id] = tpl.name;
      setTemplateNameById(names);
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Load failed");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);

  const supplierFilterKey = supplierFilter.join(",");
  const loadComparison = useCallback(async () => {
    setLoadingComparison(true);
    try {
      const data = await api.getRequirementComparison({
        eventId,
        rfqLineId: itemFilter,
        quotationIds: supplierFilterKey || undefined,
        templateId: templateFilter,
        status: statusFilter,
      });
      setComparison(data);
      setSupplierById((prev) => {
        const next = { ...prev };
        for (const s of data.suppliers) next[s.quotationId] = s;
        return next;
      });
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Load failed");
      setComparison(null);
    } finally {
      setLoadingComparison(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, itemFilter, supplierFilterKey, templateFilter, statusFilter]);

  useEffect(() => {
    void loadInherited();
  }, [loadInherited]);

  useEffect(() => {
    void loadComparison();
  }, [loadComparison]);

  const inheritedRows = useMemo(
    () =>
      inherited.flatMap((line) =>
        line.requirements.map((req) => ({ key: req.id, line, req })),
      ),
    [inherited],
  );

  const templateOptions = useMemo(() => {
    const ids = new Set<string>();
    for (const row of inheritedRows) ids.add(row.req.templateId);
    for (const row of comparison?.rows ?? []) ids.add(row.templateId);
    return [...ids].map((id) => ({
      value: id,
      label: templateNameById[id] ?? id.slice(0, 8),
    }));
  }, [inheritedRows, comparison, templateNameById]);

  const itemOptions = useMemo(() => {
    const ids = new Set<string>();
    for (const line of inherited) ids.add(line.rfqLineId);
    for (const row of comparison?.rows ?? []) ids.add(row.rfqLineId);
    return [...ids].map((id) => ({
      value: id,
      label: lineLabels[id] ?? id.slice(0, 8),
    }));
  }, [inherited, comparison, lineLabels]);

  const supplierOptions = useMemo(
    () =>
      Object.values(supplierById).map((s) => ({
        value: s.quotationId,
        label: s.supplierLabel,
      })),
    [supplierById],
  );

  const comparisonColumns = useMemo<
    ColumnsType<RequirementComparisonRow>
  >(() => {
    const suppliers = comparison?.suppliers ?? [];
    const base: ColumnsType<RequirementComparisonRow> = [
      {
        title: t("infoSurvey.rfq.item"),
        key: "item",
        width: 220,
        fixed: "left",
        render: (_, row) => (
          <span>
            <strong>{row.itemCode || "—"}</strong>
            {row.itemName ? <span> · {row.itemName}</span> : null}
          </span>
        ),
      },
      {
        title: t("infoSurvey.rfq.template"),
        key: "template",
        width: 200,
        fixed: "left",
        render: (_, row) => (
          <Space wrap size={4}>
            <span>{row.templateName ?? row.templateId.slice(0, 8)}</span>
            <RequirementLevelTag level={row.requirementLevel} />
          </Space>
        ),
      },
      {
        title: t("infoSurvey.rfq.field"),
        key: "field",
        width: 240,
        fixed: "left",
        render: (_, row) => (
          <span>
            <Typography.Text
              type="secondary"
              style={{ display: "block", fontSize: 12 }}
            >
              {row.sectionTitle}
            </Typography.Text>
            <span>{row.fieldLabel}</span>
            {row.required ? (
              <Tag color="error" style={{ marginLeft: 6 }}>
                {t("infoSurvey.rfq.requiredLevel")}
              </Tag>
            ) : null}
          </span>
        ),
      },
    ];
    const supplierCols: ColumnsType<RequirementComparisonRow> = suppliers.map(
      (s) => ({
        title: s.supplierLabel,
        key: s.quotationId,
        width: 240,
        onCell: (row) => {
          const cell = row.cells[s.quotationId];
          const missing =
            row.required &&
            cell &&
            isEmptyValue(cell.value) &&
            !(cell.attachments?.length ?? 0);
          return { style: missing ? { background: "#fff2f0" } : undefined };
        },
        render: (_, row) => {
          const cell = row.cells[s.quotationId];
          if (!cell)
            return <Typography.Text type="secondary">—</Typography.Text>;
          const missing =
            row.required &&
            isEmptyValue(cell.value) &&
            !(cell.attachments?.length ?? 0);
          return (
            <Space direction="vertical" size={4} style={{ width: "100%" }}>
              <span>
                {missing ? (
                  <Typography.Text type="danger" strong>
                    {t("infoSurvey.rfq.missing")}
                  </Typography.Text>
                ) : (
                  formatAnswerValueClient(cell.value)
                )}
              </span>
              {(cell.attachments ?? []).map((a) => (
                <div key={a.id}>
                  <Button
                    type="link"
                    size="small"
                    icon={<DownloadOutlined />}
                    style={{ paddingInline: 0 }}
                    onClick={() =>
                      void downloadInformationFile(
                        `/information-survey/attachments/${a.id}/download`,
                        a.originalName,
                      )
                    }
                  >
                    {a.originalName}
                  </Button>
                </div>
              ))}
              <Space wrap size={4}>
                <CompletionTag status={cell.completionStatus} />
                <DocumentReviewTag status={cell.documentReviewStatus} />
              </Space>
              <Button
                size="small"
                onClick={() =>
                  setReviewTarget({
                    quotationId: s.quotationId,
                    reqId: row.rfqLineRequirementId,
                  })
                }
              >
                {t("infoSurvey.rfq.reviewQuotation")}
              </Button>
            </Space>
          );
        },
      }),
    );
    return [...base, ...supplierCols];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comparison, t]);

  return (
    <Space direction="vertical" size="large" style={{ width: "100%" }}>
      <Card title={t("infoSurvey.rfq.inheritedTitle")} variant="borderless">
        {inheritedRows.length ? (
          <Table
            size="small"
            pagination={false}
            rowKey="key"
            dataSource={inheritedRows}
            scroll={{ x: "max-content" }}
            columns={[
              {
                title: t("infoSurvey.rfq.item"),
                key: "item",
                width: 240,
                render: (_, row) =>
                  lineLabels[row.line.rfqLineId] ??
                  row.line.rfqLineId.slice(0, 8),
              },
              {
                title: t("infoSurvey.rfq.template"),
                key: "template",
                width: 260,
                render: (_, row) => (
                  <span>
                    {templateNameById[row.req.templateId] ??
                      row.req.templateId.slice(0, 8)}
                  </span>
                ),
              },
              {
                title: t("infoSurvey.rfq.level"),
                key: "level",
                width: 140,
                render: (_, row) => (
                  <RequirementLevelTag level={row.req.requirementLevel} />
                ),
              },
              {
                title: t("infoSurvey.rfq.sourcePr"),
                key: "source",
                width: 300,
                render: (_, row) => (
                  <Space wrap size={4}>
                    {(row.req.sources ?? []).map((src, i) => (
                      <Tag key={`${src.sourcePrLineId}-${i}`}>
                        {t("infoSurvey.rfq.sourcePr")} ·{" "}
                        {src.sourcePrLineId.slice(0, 8)}
                        {src.requirementLevel
                          ? ` · ${src.requirementLevel}`
                          : ""}
                      </Tag>
                    ))}
                  </Space>
                ),
              },
              {
                title: t("infoSurvey.rfq.instructions"),
                key: "instructions",
                render: (_, row) =>
                  row.req.conflict ? (
                    <Space direction="vertical" size={4}>
                      <Tag color="warning">{t("infoSurvey.rfq.conflict")}</Tag>
                      <Typography.Text type="secondary">
                        {row.req.conflictReason}
                      </Typography.Text>
                      {row.req.buyerInstructions ? (
                        <span>{row.req.buyerInstructions}</span>
                      ) : null}
                    </Space>
                  ) : (
                    (row.req.buyerInstructions ?? "—")
                  ),
              },
            ]}
          />
        ) : (
          <Typography.Text type="secondary">
            {t("infoSurvey.rfq.noRequirement")}
          </Typography.Text>
        )}
      </Card>

      <Card title={t("infoSurvey.rfq.buyerTab")} variant="borderless">
        <Space wrap style={{ marginBottom: 12 }}>
          <Select
            allowClear
            style={{ width: 240 }}
            placeholder={t("infoSurvey.rfq.filterByItem")}
            value={itemFilter}
            options={itemOptions}
            onChange={(v) => setItemFilter(v)}
          />
          <Select
            allowClear
            mode="multiple"
            style={{ minWidth: 260 }}
            placeholder={t("infoSurvey.rfq.filterBySupplier")}
            value={supplierFilter}
            options={supplierOptions}
            onChange={setSupplierFilter}
          />
          <Select
            allowClear
            style={{ width: 240 }}
            placeholder={t("infoSurvey.rfq.filterByTemplate")}
            value={templateFilter}
            options={templateOptions}
            onChange={(v) => setTemplateFilter(v)}
          />
          <Select
            allowClear
            style={{ width: 220 }}
            placeholder={t("infoSurvey.rfq.filterByStatus")}
            value={statusFilter}
            options={[
              { value: "not_started", label: t("infoSurvey.rfq.notStarted") },
              { value: "in_progress", label: t("infoSurvey.rfq.inProgress") },
              { value: "completed", label: t("infoSurvey.rfq.completed") },
              { value: "invalid", label: t("infoSurvey.rfq.invalid") },
            ]}
            onChange={(v) => setStatusFilter(v)}
          />
        </Space>

        {!loadingComparison && !(comparison?.suppliers.length ?? 0) ? (
          <Empty description={t("infoSurvey.rfq.noSuppliersYet")} />
        ) : (
          <Table<RequirementComparisonRow>
            size="small"
            sticky
            loading={loadingComparison}
            pagination={{ pageSize: 20, showSizeChanger: true, size: "small" }}
            rowKey={(row) =>
              `${row.rfqLineId}-${row.rfqLineRequirementId}-${row.sectionKey}-${row.fieldKey}`
            }
            dataSource={comparison?.rows ?? []}
            columns={comparisonColumns}
            scroll={{ x: "max-content" }}
          />
        )}
      </Card>

      <QuotationRfqRequirementsDrawer
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        quotationId={reviewTarget?.quotationId ?? null}
        mode="buyer"
        initialRequirementId={reviewTarget?.reqId ?? null}
        lineLabels={lineLabels}
        onChanged={() => void loadComparison()}
      />
    </Space>
  );
}
