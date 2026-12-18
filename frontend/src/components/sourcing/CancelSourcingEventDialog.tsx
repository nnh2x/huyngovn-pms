import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Descriptions,
  Input,
  Modal,
  Select,
  Space,
  Spin,
  Table,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useSourcingEventsApi } from "../../api/sourcing-events";
import { useI18n } from "../../i18n/LocaleProvider";
import { en, type MessageKey } from "../../i18n/messages";
import type {
  CancellationImpact,
  CancelSourcingEventResult,
  SourcingEventDetail,
} from "../../types/sourcing";
import { formatMoney } from "../../utils/format";
import { StatusTag } from "../layout/StatusTag";

const REASON_CODES = [
  "no_longer_needed",
  "duplicate_request",
  "incorrect_requirement",
  "supplier_market_change",
  "budget_change",
  "other",
] as const;

type Props = {
  open: boolean;
  event: SourcingEventDetail;
  onClose: () => void;
  onSuccess: (result: CancelSourcingEventResult) => void;
};

/**
 * Enterprise RFQ cancellation dialog: shows the backend impact
 * preview (PR restoration, budget, affected suppliers/quotations,
 * blocking reasons, approval requirement), collects the cancellation
 * information (reason code, internal remark, supplier-facing
 * message) and only then submits the cancellation request.
 */
export function CancelSourcingEventDialog({
  open,
  event,
  onClose,
  onSuccess,
}: Props) {
  const { t, locale } = useI18n();
  const { getCancellationImpact, cancelSourcingEvent } = useSourcingEventsApi();
  const [impact, setImpact] = useState<CancellationImpact | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reasonCode, setReasonCode] = useState<string | undefined>(undefined);
  const [internalRemark, setInternalRemark] = useState("");
  const [supplierMessage, setSupplierMessage] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setImpact(null);
    setLoadError(null);
    setReasonCode(undefined);
    setInternalRemark("");
    setSupplierMessage("");
    setConfirmed(false);
    setSubmitError(null);
    setSubmitting(false);
    setLoading(true);
    getCancellationImpact(event.id)
      .then((data) => {
        if (!cancelled) setImpact(data);
      })
      .catch(() => {
        if (!cancelled) setLoadError(t("cancel.loadError"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // t is stable enough for this reset-on-open effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, event.id]);

  const codeText = (key: string): string =>
    key in en ? t(key as MessageKey) : key;

  const blockingReasons = impact?.blockingReasons ?? [];
  const warnings = impact?.warnings ?? [];
  const eligible = Boolean(impact?.eligible);
  const approvalRequired = Boolean(impact?.approvalRequirement.required);
  const canSubmit =
    eligible && Boolean(reasonCode) && confirmed && !submitting && !loading;

  const handleSubmit = async () => {
    if (!reasonCode) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await cancelSourcingEvent(event.id, {
        reasonCode,
        internalRemark: internalRemark.trim() || undefined,
        supplierMessage: supplierMessage.trim() || undefined,
        idempotencyKey: `rfq-cancel-${event.id}-${Date.now()}`,
      });
      onSuccess(result);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : t("cancel.loadError"),
      );
      setSubmitting(false);
    }
  };

  const prColumns: ColumnsType<CancellationImpact["relatedPrItems"][number]> = [
    {
      title: t("cancel.colPr"),
      key: "pr",
      render: (_v, row) => (
        <Space direction="vertical" size={0}>
          <Typography.Text strong>
            {row.purchaseRequisitionCode ?? "—"}
          </Typography.Text>
          <Typography.Text type="secondary">
            {row.lineNumber != null ? `#${row.lineNumber}` : ""}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: t("cancel.colItem"),
      key: "item",
      render: (_v, row) => (
        <Space direction="vertical" size={0}>
          <Typography.Text>{row.itemName ?? "—"}</Typography.Text>
          <Typography.Text type="secondary">
            {row.itemCode ?? ""}
          </Typography.Text>
        </Space>
      ),
    },
    {
      title: t("cancel.colAllocated"),
      key: "allocatedQuantity",
      align: "right",
      render: (_v, row) => row.allocatedQuantity ?? "—",
    },
    {
      title: t("cancel.colRestored"),
      key: "restoredQuantity",
      align: "right",
      render: (_v, row) => row.restoredQuantity ?? "—",
    },
    {
      title: t("cancel.colAvailableAfter"),
      key: "availableQuantityAfter",
      align: "right",
      render: (_v, row) => row.availableQuantityAfter ?? "—",
    },
    {
      title: t("cancel.colRestoredAmount"),
      key: "restoredAmount",
      align: "right",
      render: (_v, row) =>
        formatMoney(row.restoredAmount, row.currency, locale),
    },
  ];

  return (
    <Modal
      open={open}
      title={t("cancel.dialogTitle")}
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
            {approvalRequired
              ? t("cancel.requestApproval")
              : t("cancel.submitDirect")}
          </Button>
        </Space>
      }
    >
      <Space direction="vertical" size={16} style={{ width: "100%" }}>
        <div>
          <Typography.Title level={5} style={{ marginTop: 0 }}>
            {t("cancel.sectionRfq")}
          </Typography.Title>
          <Descriptions bordered size="small" column={3}>
            <Descriptions.Item label={t("sourcingDetail.documentNumber")}>
              {event.documentNumber}
            </Descriptions.Item>
            <Descriptions.Item label={t("infoSurvey.builder.sectionTitle")}>
              {event.title}
            </Descriptions.Item>
            <Descriptions.Item label={t("common.status")}>
              <StatusTag status={event.status} />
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
            {blockingReasons.length > 0 ? (
              <Alert
                type="error"
                showIcon
                message={t("cancel.blockingTitle")}
                description={
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {blockingReasons.map((code) => (
                      <li key={code}>{codeText(`cancel.block.${code}`)}</li>
                    ))}
                  </ul>
                }
              />
            ) : null}

            {warnings.length > 0 ? (
              <Alert
                type="warning"
                showIcon
                message={t("cancel.warningsTitle")}
                description={
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {warnings.map((code) => (
                      <li key={code}>{codeText(`cancel.warn.${code}`)}</li>
                    ))}
                  </ul>
                }
              />
            ) : null}

            <div>
              <Typography.Title level={5} style={{ marginTop: 0 }}>
                {t("cancel.sectionImpact")}
              </Typography.Title>
              <Descriptions bordered size="small" column={4}>
                <Descriptions.Item label={t("cancel.summaryPrs")}>
                  {impact.counts.relatedPrs}
                </Descriptions.Item>
                <Descriptions.Item label={t("cancel.summaryItems")}>
                  {impact.counts.relatedPrItems}
                </Descriptions.Item>
                <Descriptions.Item label={t("cancel.summarySuppliers")}>
                  {impact.counts.affectedSuppliers}
                </Descriptions.Item>
                <Descriptions.Item label={t("cancel.summarySubmitted")}>
                  {impact.counts.submittedQuotations}
                </Descriptions.Item>
                <Descriptions.Item label={t("cancel.summaryNegotiations")}>
                  {impact.counts.negotiatingQuotations}
                </Descriptions.Item>
                <Descriptions.Item label={t("cancel.summaryAwards")}>
                  {impact.counts.relatedAwards}
                </Descriptions.Item>
                <Descriptions.Item label={t("cancel.summaryPos")}>
                  {impact.counts.activePOs}
                </Descriptions.Item>
                <Descriptions.Item label={t("cancel.summaryRestoreAmount")}>
                  {formatMoney(
                    impact.quantityToRestoreAmount,
                    impact.currency,
                    locale,
                  )}
                </Descriptions.Item>
              </Descriptions>
            </div>

            <div>
              <Typography.Title level={5} style={{ marginTop: 0 }}>
                {t("cancel.sectionPr")}
              </Typography.Title>
              <Table
                size="small"
                bordered
                pagination={false}
                rowKey="purchaseRequisitionLineId"
                dataSource={impact.relatedPrItems}
                columns={prColumns}
              />
            </div>

            <div>
              <Typography.Title level={5} style={{ marginTop: 0 }}>
                {t("cancel.sectionBudget")}
              </Typography.Title>
              <Descriptions bordered size="small" column={2}>
                <Descriptions.Item label={t("cancel.budgetCurrentReserved")}>
                  {formatMoney(
                    impact.budget.currentReservedAmount,
                    impact.budget.currency,
                    locale,
                  )}
                </Descriptions.Item>
                <Descriptions.Item label={t("cancel.budgetRemaining")}>
                  {formatMoney(
                    impact.budget.remainingReservationAmount,
                    impact.budget.currency,
                    locale,
                  )}
                </Descriptions.Item>
                <Descriptions.Item label={t("cancel.budgetReversal")}>
                  {formatMoney(
                    impact.budget.reversalAmount,
                    impact.budget.currency,
                    locale,
                  )}
                </Descriptions.Item>
                <Descriptions.Item label={t("cancel.budgetReleased")}>
                  {formatMoney(
                    impact.budget.releaseAmount,
                    impact.budget.currency,
                    locale,
                  )}
                </Descriptions.Item>
                <Descriptions.Item label={t("cancel.budgetRestoredToPr")}>
                  {formatMoney(
                    impact.budget.restoredAllocationAmount,
                    impact.budget.currency,
                    locale,
                  )}
                </Descriptions.Item>
              </Descriptions>
              <Typography.Text type="secondary">
                {t("cancel.budgetNote")}
              </Typography.Text>
            </div>
          </>
        ) : null}

        {approvalRequired ? (
          <Alert
            type="info"
            showIcon
            message={t("cancel.approvalRequiredNote")}
          />
        ) : null}

        <div>
          <Typography.Title level={5} style={{ marginTop: 0 }}>
            {t("cancel.sectionInfo")}
          </Typography.Title>
          <Space direction="vertical" size={12} style={{ width: "100%" }}>
            <div>
              <Typography.Text strong>
                {t("cancel.reasonLabel")} *
              </Typography.Text>
              <Select
                style={{ width: "100%", marginTop: 6 }}
                placeholder={t("cancel.reasonPlaceholder")}
                value={reasonCode}
                onChange={(v) => setReasonCode(v)}
                options={REASON_CODES.map((code) => ({
                  value: code,
                  label: codeText(`cancel.reason.${code}`),
                }))}
              />
            </div>
            <div>
              <Typography.Text strong>
                {t("cancel.internalRemark")}
              </Typography.Text>
              <Input.TextArea
                style={{ marginTop: 6 }}
                rows={2}
                maxLength={1000}
                value={internalRemark}
                onChange={(e) => setInternalRemark(e.target.value)}
                placeholder={t("cancel.internalRemarkPlaceholder")}
              />
            </div>
            <div>
              <Typography.Text strong>
                {t("cancel.supplierMessage")}
              </Typography.Text>
              <Input.TextArea
                style={{ marginTop: 6 }}
                rows={2}
                maxLength={1000}
                value={supplierMessage}
                onChange={(e) => setSupplierMessage(e.target.value)}
                placeholder={t("cancel.supplierMessagePlaceholder")}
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
          {t("cancel.confirmCheck")}
        </Checkbox>
      </Space>
    </Modal>
  );
}
