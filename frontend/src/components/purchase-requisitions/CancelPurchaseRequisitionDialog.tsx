import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Descriptions,
  Input,
  InputNumber,
  Modal,
  Radio,
  Select,
  Space,
  Spin,
  Table,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { usePurchaseRequisitionsApi } from "../../api/purchase-requisitions";
import { useI18n } from "../../i18n/LocaleProvider";
import { en, type MessageKey } from "../../i18n/messages";
import type {
  CancelPurchaseRequisitionResult,
  PrCancellationImpact,
  PurchaseRequisitionDetail,
} from "../../types/purchase-requisition";
import { formatMoney } from "../../utils/format";
import { StatusTag } from "../layout/StatusTag";

const REASON_CODES = [
  "demand_cancelled",
  "purchasing_plan_changed",
  "duplicate_request",
  "incorrect_information",
  "budget_adjustment",
  "scope_changed",
  "other",
] as const;

type Props = {
  open: boolean;
  pr: PurchaseRequisitionDetail;
  requesterLabel?: string;
  departmentLabel?: string;
  /** Open in partial scope with one line preselected (per-item cancel). */
  initialScope?: "full" | "partial";
  initialLineId?: string;
  onClose: () => void;
  onSuccess: (result: CancelPurchaseRequisitionResult) => void;
};

type Selection = { checked: boolean; quantity: string };

/**
 * Enterprise PR cancellation dialog: backend impact preview (items,
 * related RFQs/POs, budget, approval requirement), full vs partial
 * scope selection, cancellation information, and confirmation.
 * The server re-validates the exact selection on submit.
 */
export function CancelPurchaseRequisitionDialog({
  open,
  pr,
  requesterLabel,
  departmentLabel,
  initialScope,
  initialLineId,
  onClose,
  onSuccess,
}: Props) {
  const { t, locale } = useI18n();
  const { getPrCancellationImpact, cancelPurchaseRequisition } =
    usePurchaseRequisitionsApi();
  const [impact, setImpact] = useState<PrCancellationImpact | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [scope, setScope] = useState<"full" | "partial">("full");
  const [selections, setSelections] = useState<Record<string, Selection>>({});
  const [reasonCode, setReasonCode] = useState<string | undefined>(undefined);
  const [remark, setRemark] = useState("");
  const [supplierMessage, setSupplierMessage] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setImpact(null);
    setLoadError(null);
    setScope(initialScope ?? "full");
    setSelections({});
    setReasonCode(undefined);
    setRemark("");
    setSupplierMessage("");
    setConfirmed(false);
    setSubmitError(null);
    setSubmitting(false);
    setLoading(true);
    getPrCancellationImpact(pr.id)
      .then((data) => {
        if (cancelled) return;
        setImpact(data);
        if (initialLineId) {
          const target = data.items.find((i) => i.lineId === initialLineId);
          if (target) {
            setSelections({
              [initialLineId]: {
                checked: true,
                quantity:
                  target.unallocatedQuantity ||
                  target.cancellableQuantity ||
                  "",
              },
            });
          }
        }
      })
      .catch(() => {
        if (!cancelled) setLoadError(t("prCancel.loadError"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pr.id, initialLineId, initialScope]);

  const codeText = (key: string): string =>
    key in en ? t(key as MessageKey) : key.replaceAll("_", " ");

  const selectedItems = useMemo(
    () =>
      (impact?.items ?? []).filter((item) => selections[item.lineId]?.checked),
    [impact, selections],
  );

  const estimatedRelease = useMemo(() => {
    if (!impact) return "0.00";
    if (scope === "full") return impact.budget.budgetToReleaseAmount;
    const total = selectedItems.reduce((acc, item) => {
      const release = Number(item.releaseAmount);
      const maxQty = item.unallocatedQuantity
        ? Number(item.unallocatedQuantity)
        : item.cancellableQuantity
          ? Number(item.cancellableQuantity)
          : 0;
      const inputQty = Number(selections[item.lineId]?.quantity ?? 0);
      if (!Number.isFinite(release) || !maxQty) return acc + release;
      const fraction = Math.min(1, inputQty / maxQty);
      return acc + release * fraction;
    }, 0);
    return total.toFixed(2);
  }, [impact, scope, selectedItems, selections]);

  const canSubmit =
    Boolean(reasonCode) &&
    confirmed &&
    !submitting &&
    !loading &&
    (scope === "full" ? Boolean(impact?.eligible) : selectedItems.length > 0);

  const handleSubmit = async () => {
    if (!reasonCode) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await cancelPurchaseRequisition(pr.id, {
        reasonCode,
        remark: remark.trim() || undefined,
        supplierMessage: supplierMessage.trim() || undefined,
        scope,
        items:
          scope === "partial"
            ? selectedItems.map((item) => {
                const qty = selections[item.lineId]?.quantity;
                return qty && item.requestedQuantity
                  ? { lineId: item.lineId, quantity: qty }
                  : { lineId: item.lineId };
              })
            : undefined,
        idempotencyKey: `pr-cancel-${pr.id}-${Date.now()}`,
      });
      onSuccess(result);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : t("prCancel.loadError"),
      );
      setSubmitting(false);
    }
  };

  const setSelection = (lineId: string, patch: Partial<Selection>) => {
    setSelections((prev) => {
      const current = prev[lineId] ?? { checked: false, quantity: "" };
      return { ...prev, [lineId]: { ...current, ...patch } };
    });
  };

  const toggleLine = (item: PrCancellationImpact["items"][number]) => {
    const current = selections[item.lineId];
    const nextChecked = !current?.checked;
    setSelection(item.lineId, {
      checked: nextChecked,
      quantity:
        current?.quantity ||
        item.unallocatedQuantity ||
        item.cancellableQuantity ||
        "",
    });
  };

  const itemColumns: ColumnsType<PrCancellationImpact["items"][number]> = [
    ...(scope === "partial"
      ? [
          {
            title: "",
            key: "select",
            width: 44,
            render: (
              _v: unknown,
              row: PrCancellationImpact["items"][number],
            ) => (
              <Checkbox
                checked={Boolean(selections[row.lineId]?.checked)}
                onChange={() => toggleLine(row)}
                disabled={
                  !row.cancellableQuantity && row.requestedQuantity != null
                }
              />
            ),
          } satisfies ColumnsType<
            PrCancellationImpact["items"][number]
          >[number],
        ]
      : []),
    {
      title: t("prCancel.colItem"),
      key: "item",
      render: (_v, row) => (
        <Space direction="vertical" size={0}>
          <Typography.Text>{row.itemName ?? "—"}</Typography.Text>
          <Typography.Text type="secondary">
            {row.itemCode ?? ""} · #{row.lineNumber}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: t("prCancel.colRequested"),
      key: "requestedQuantity",
      align: "right",
      render: (_v, row) => row.requestedQuantity ?? row.amount,
    },
    {
      title: t("prCancel.colAllocated"),
      key: "allocatedQuantity",
      align: "right",
      render: (_v, row) => row.allocatedQuantity ?? "—",
    },
    {
      title: t("prCancel.colOrdered"),
      key: "orderedQuantity",
      align: "right",
      render: (_v, row) => row.orderedQuantity,
    },
    {
      title: t("prCancel.colCancelled"),
      key: "alreadyCancelledQuantity",
      align: "right",
      render: (_v, row) => row.alreadyCancelledQuantity,
    },
    {
      title: t("prCancel.colToCancel"),
      key: "quantityToCancel",
      align: "right",
      width: 150,
      render: (_v, row) => {
        if (scope === "full") {
          return (
            row.quantityToCancel ??
            formatMoney(row.cancelAmount, pr.currency, locale)
          );
        }
        if (!selections[row.lineId]?.checked) return "—";
        if (row.requestedQuantity == null) return t("prCancel.scope.full");
        const maxQty = row.unallocatedQuantity
          ? Number(row.unallocatedQuantity)
          : row.cancellableQuantity
            ? Number(row.cancellableQuantity)
            : undefined;
        return (
          <InputNumber
            min={0}
            max={maxQty}
            step={1}
            value={
              selections[row.lineId]?.quantity === ""
                ? undefined
                : Number(selections[row.lineId]?.quantity)
            }
            onChange={(v) =>
              setSelection(row.lineId, {
                quantity: v == null ? "" : String(v),
              })
            }
            style={{ width: 110 }}
          />
        );
      },
    },
    {
      title: t("prCancel.colRemaining"),
      key: "remainingQuantityAfter",
      align: "right",
      render: (_v, row) => {
        if (scope === "full") return row.remainingQuantityAfter ?? "—";
        if (!selections[row.lineId]?.checked || row.requestedQuantity == null) {
          return row.requestedQuantity ?? "—";
        }
        const remaining =
          Number(row.requestedQuantity) -
          Number(row.alreadyCancelledQuantity) -
          Number(selections[row.lineId]?.quantity || 0);
        return Number.isFinite(remaining)
          ? parseFloat(remaining.toFixed(6)).toString()
          : "—";
      },
    },
    {
      title: t("prCancel.colRelease"),
      key: "releaseAmount",
      align: "right",
      render: (_v, row) =>
        formatMoney(
          row.releaseAmount,
          impact?.budget.currency ?? pr.currency,
          locale,
        ),
    },
  ];

  return (
    <Modal
      open={open}
      title={t("prCancel.dialogTitle")}
      width="90vw"
      style={{ top: "5vh" }}
      styles={{
        content: {
          height: "90vh",
          display: "flex",
          flexDirection: "column",
        },
        body: { flex: 1, minHeight: 0, overflowY: "auto" },
      }}
      onCancel={submitting ? undefined : onClose}
      maskClosable={!submitting}
      footer={
        <Space>
          <Button onClick={onClose} disabled={submitting}>
            {t("common.cancel")}
          </Button>
          <Button
            type="primary"
            danger
            loading={submitting}
            disabled={!canSubmit}
            onClick={() => void handleSubmit()}
          >
            {impact?.approvalRequirement.required
              ? t("prCancel.requestApproval")
              : t("prCancel.submitDirect")}
          </Button>
        </Space>
      }
    >
      <Space direction="vertical" size={16} style={{ width: "100%" }}>
        <div>
          <Typography.Title level={5} style={{ marginTop: 0 }}>
            {t("prCancel.sectionPr")}
          </Typography.Title>
          <Descriptions bordered size="small" column={4}>
            <Descriptions.Item label={t("sourcingDetail.documentNumber")}>
              {pr.documentNumber}
            </Descriptions.Item>
            <Descriptions.Item label={t("infoSurvey.builder.sectionTitle")}>
              {pr.title ?? "—"}
            </Descriptions.Item>
            <Descriptions.Item label={t("pr.field.requester")}>
              {requesterLabel ?? "—"}
            </Descriptions.Item>
            <Descriptions.Item label={t("pr.detail.department")}>
              {departmentLabel ?? "—"}
            </Descriptions.Item>
            <Descriptions.Item label={t("common.status")}>
              <StatusTag status={pr.status} />
            </Descriptions.Item>
          </Descriptions>
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: "32px 0" }}>
            <Spin />
          </div>
        ) : loadError ? (
          <Alert type="error" message={loadError} showIcon />
        ) : impact ? (
          <>
            {impact.blockingReasons.length > 0 ? (
              <Alert
                type="error"
                showIcon
                message={t("prCancel.blockingTitle")}
                description={
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {impact.blockingReasons.map((code) => (
                      <li key={code}>{codeText(`prCancel.block.${code}`)}</li>
                    ))}
                  </ul>
                }
              />
            ) : null}

            {impact.warnings.length > 0 ? (
              <Alert
                type="warning"
                showIcon
                message={t("prCancel.warningsTitle")}
                description={
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {impact.warnings.map((code) => (
                      <li key={code}>{codeText(`prCancel.warn.${code}`)}</li>
                    ))}
                  </ul>
                }
              />
            ) : null}

            <div>
              <Typography.Title level={5} style={{ marginTop: 0 }}>
                {t("prCancel.sectionScope")}
              </Typography.Title>
              <Radio.Group
                value={scope}
                onChange={(e) => setScope(e.target.value)}
              >
                <Radio value="full">{t("prCancel.scopeFull")}</Radio>
                <Radio value="partial">{t("prCancel.scopePartial")}</Radio>
              </Radio.Group>
              <Typography.Paragraph type="secondary" style={{ marginTop: 6 }}>
                {scope === "full"
                  ? t("prCancel.scopeFullHint")
                  : t("prCancel.scopePartialHint")}
              </Typography.Paragraph>
            </div>

            <div>
              <Typography.Title level={5} style={{ marginTop: 0 }}>
                {t("prCancel.sectionItems")}
              </Typography.Title>
              <Table
                size="small"
                bordered
                pagination={false}
                rowKey="lineId"
                dataSource={impact.items}
                columns={itemColumns}
              />
              {scope === "partial" && selectedItems.length === 0 ? (
                <Alert
                  type="info"
                  showIcon
                  style={{ marginTop: 8 }}
                  message={t("prCancel.noItemsSelected")}
                />
              ) : null}
            </div>

            {(impact.relatedRfqs.length > 0 ||
              impact.relatedPOs.length > 0) && (
              <div>
                <Typography.Title level={5} style={{ marginTop: 0 }}>
                  {t("prCancel.sectionRelated")}
                </Typography.Title>
                {impact.relatedRfqs.length > 0 ? (
                  <Table
                    size="small"
                    bordered
                    pagination={false}
                    rowKey="id"
                    dataSource={impact.relatedRfqs}
                    columns={[
                      {
                        title: t("prCancel.colRfq"),
                        dataIndex: "documentNumber",
                        key: "documentNumber",
                      },
                      {
                        title: t("prCancel.colStatus"),
                        key: "status",
                        render: (_v, row) => <StatusTag status={row.status} />,
                      },
                      {
                        title: t("prCancel.colHandling"),
                        key: "handling",
                        render: (_v, row) =>
                          codeText(`prCancel.handling.${row.handling}`),
                      },
                    ]}
                  />
                ) : null}
                {impact.relatedPOs.length > 0 ? (
                  <Table
                    size="small"
                    bordered
                    pagination={false}
                    rowKey="id"
                    style={{ marginTop: impact.relatedRfqs.length ? 12 : 0 }}
                    dataSource={impact.relatedPOs}
                    columns={[
                      {
                        title: t("prCancel.colPo"),
                        dataIndex: "documentNumber",
                        key: "documentNumber",
                      },
                      {
                        title: t("prCancel.colStatus"),
                        key: "status",
                        render: (_v, row) => <StatusTag status={row.status} />,
                      },
                      {
                        title: t("prCancel.colRelease"),
                        key: "totalAmount",
                        align: "right",
                        render: (_v, row) =>
                          formatMoney(row.totalAmount, pr.currency, locale),
                      },
                    ]}
                  />
                ) : null}
                {impact.requiredActions.length > 0 ? (
                  <Alert
                    type="warning"
                    showIcon
                    style={{ marginTop: 12 }}
                    message={
                      <ul style={{ margin: 0, paddingLeft: 18 }}>
                        {impact.requiredActions.map((action, idx) => (
                          <li key={idx}>
                            {codeText(
                              `prCancel.action.${String(action.type ?? "")}`,
                            )}
                            {action.documentNumber
                              ? `: ${String(action.documentNumber)}`
                              : ""}
                          </li>
                        ))}
                      </ul>
                    }
                  />
                ) : null}
              </div>
            )}

            <div>
              <Typography.Title level={5} style={{ marginTop: 0 }}>
                {t("prCancel.sectionBudget")}
              </Typography.Title>
              <Descriptions bordered size="small" column={3}>
                <Descriptions.Item label={t("prCancel.budgetCurrentReserved")}>
                  {formatMoney(
                    impact.budget.currentReservedAmount,
                    impact.budget.currency,
                    locale,
                  )}
                </Descriptions.Item>
                <Descriptions.Item label={t("prCancel.budgetToRelease")}>
                  {formatMoney(
                    estimatedRelease,
                    impact.budget.currency,
                    locale,
                  )}
                </Descriptions.Item>
                <Descriptions.Item label={t("prCancel.budgetRemaining")}>
                  {formatMoney(
                    Math.max(
                      0,
                      Number(impact.budget.releasableAmount) -
                        Number(estimatedRelease),
                    ).toFixed(2),
                    impact.budget.currency,
                    locale,
                  )}
                </Descriptions.Item>
              </Descriptions>
              <Typography.Text type="secondary">
                {t("prCancel.budgetNote")}
              </Typography.Text>
            </div>
          </>
        ) : null}

        {impact?.approvalRequirement.required ? (
          <Alert
            type="info"
            showIcon
            message={t("prCancel.approvalRequiredNote")}
          />
        ) : null}

        <div>
          <Typography.Title level={5} style={{ marginTop: 0 }}>
            {t("prCancel.sectionInfo")}
          </Typography.Title>
          <Space direction="vertical" size={12} style={{ width: "100%" }}>
            <div>
              <Typography.Text strong>
                {t("prCancel.reasonLabel")} *
              </Typography.Text>
              <Select
                style={{ width: "100%", marginTop: 6 }}
                placeholder={t("prCancel.reasonPlaceholder")}
                value={reasonCode}
                onChange={(v) => setReasonCode(v)}
                options={REASON_CODES.map((code) => ({
                  value: code,
                  label: codeText(`prCancel.reason.${code}`),
                }))}
              />
            </div>
            <div>
              <Typography.Text strong>{t("prCancel.remark")}</Typography.Text>
              <Input.TextArea
                style={{ marginTop: 6 }}
                rows={2}
                maxLength={1000}
                value={remark}
                onChange={(e) => setRemark(e.target.value)}
                placeholder={t("prCancel.remarkPlaceholder")}
              />
            </div>
            <div>
              <Typography.Text strong>
                {t("prCancel.supplierMessage")}
              </Typography.Text>
              <Input.TextArea
                style={{ marginTop: 6 }}
                rows={2}
                maxLength={1000}
                value={supplierMessage}
                onChange={(e) => setSupplierMessage(e.target.value)}
                placeholder={t("prCancel.supplierMessagePlaceholder")}
              />
            </div>
          </Space>
        </div>

        {submitError ? (
          <Alert type="error" message={submitError} showIcon />
        ) : null}

        <Checkbox
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
        >
          {t("prCancel.confirmCheck")}
        </Checkbox>
      </Space>
    </Modal>
  );
}
