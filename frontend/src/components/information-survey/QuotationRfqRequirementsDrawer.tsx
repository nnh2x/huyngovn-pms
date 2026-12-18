import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  App as AntApp,
  Button,
  Drawer,
  Empty,
  Progress,
  Select,
  Skeleton,
  Space,
  Typography,
} from "antd";
import {
  uploadQuotationRequirementAttachment,
  useInformationSurveyApi,
} from "../../api/information-survey";
import { useI18n } from "../../i18n/LocaleProvider";
import type {
  InformationAttachment,
  QuotationRequirementEntry,
  QuotationRequirementsContext,
} from "../../types/information-survey";
import { computeProgressClient } from "../../utils/dynamic-form";
import { DynamicFormRenderer } from "./DynamicFormRenderer";
import {
  CompletionTag,
  completionProgressColor,
  completionProgressTextType,
  DocumentReviewTag,
  RequirementLevelTag,
} from "./rfq-requirement-shared";

type FlatEntry = QuotationRequirementEntry & {
  sourcingEventLineId: string;
  lineLabel: string;
};

export function QuotationRfqRequirementsDrawer({
  open,
  onClose,
  quotationId,
  mode,
  editable = false,
  initialRequirementId,
  lineLabels,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  quotationId: string | null;
  mode: "supplier" | "buyer";
  /** Supplier may edit only while the quotation is a draft. */
  editable?: boolean;
  initialRequirementId?: string | null;
  lineLabels?: Record<string, string>;
  onChanged?: () => void;
}) {
  const { t } = useI18n();
  const api = useInformationSurveyApi();
  const { message } = AntApp.useApp();

  const [loading, setLoading] = useState(false);
  const [ctx, setCtx] = useState<QuotationRequirementsContext | null>(null);
  const [selectedReqId, setSelectedReqId] = useState<string | null>(null);
  const [answersByReq, setAnswersByReq] = useState<
    Record<string, Record<string, unknown>>
  >({});
  const [attachmentsByReq, setAttachmentsByReq] = useState<
    Record<string, Record<string, InformationAttachment[]>>
  >({});
  const [rowVersionByReq, setRowVersionByReq] = useState<
    Record<string, number | undefined>
  >({});
  const [busy, setBusy] = useState(false);

  const flat = useMemo<FlatEntry[]>(() => {
    if (!ctx) return [];
    return ctx.lines.flatMap((line) =>
      line.requirements.map((req) => ({
        ...req,
        sourcingEventLineId: line.sourcingEventLineId,
        lineLabel:
          lineLabels?.[line.sourcingEventLineId] ??
          line.sourcingEventLineId.slice(0, 8),
      })),
    );
  }, [ctx, lineLabels]);

  const loadCtx = useCallback(async () => {
    if (!quotationId) return;
    setLoading(true);
    try {
      const data = await api.getQuotationRequirements(quotationId);
      setCtx(data);
      setAnswersByReq((prev) => {
        const next = { ...prev };
        for (const line of data.lines) {
          for (const req of line.requirements) {
            if (!(req.rfqLineRequirementId in next))
              next[req.rfqLineRequirementId] = req.answers ?? {};
          }
        }
        return next;
      });
      setAttachmentsByReq((prev) => {
        const next = { ...prev };
        for (const line of data.lines) {
          for (const req of line.requirements) {
            if (req.rfqLineRequirementId in next) continue;
            const byField: Record<string, InformationAttachment[]> = {};
            for (const a of req.attachments ?? []) {
              if (a.fieldKey)
                byField[a.fieldKey] = [...(byField[a.fieldKey] ?? []), a];
            }
            next[req.rfqLineRequirementId] = byField;
          }
        }
        return next;
      });
      setRowVersionByReq((prev) => {
        const next = { ...prev };
        for (const line of data.lines) {
          for (const req of line.requirements) {
            next[req.rfqLineRequirementId] = req.rowVersion;
          }
        }
        return next;
      });
      return data;
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Load failed");
      return null;
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quotationId]);

  useEffect(() => {
    if (!open || !quotationId) return;
    setCtx(null);
    setSelectedReqId(null);
    setAnswersByReq({});
    setAttachmentsByReq({});
    setRowVersionByReq({});
    void (async () => {
      const data = await loadCtx();
      if (!data) return;
      const entries = data.lines.flatMap((l) => l.requirements);
      const pick =
        entries.find((e) => e.rfqLineRequirementId === initialRequirementId) ??
        entries.find(
          (e) =>
            e.requirementLevel === "required" &&
            e.completionStatus !== "completed",
        ) ??
        entries[0];
      setSelectedReqId(pick?.rfqLineRequirementId ?? null);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, quotationId]);

  const current =
    flat.find((e) => e.rfqLineRequirementId === selectedReqId) ?? null;
  const answers = current
    ? (answersByReq[current.rfqLineRequirementId] ?? current.answers ?? {})
    : {};
  const attachmentsByField = current
    ? (attachmentsByReq[current.rfqLineRequirementId] ?? {})
    : {};
  const attachmentCounts: Record<string, number> = {};
  for (const [k, v] of Object.entries(attachmentsByField))
    attachmentCounts[k] = v.length;

  const progress = current
    ? mode === "supplier" && editable
      ? computeProgressClient(current.schema, answers, attachmentCounts)
      : current.progress
    : 0;

  // No-op saves are blocked: re-saving unchanged answers/attachments
  // would only create a duplicate draft revision on the backend.
  const savedAttachmentIds = (current?.attachments ?? [])
    .map((a) => a.id)
    .sort();
  const localAttachmentIds = Object.values(attachmentsByField)
    .reduce<InformationAttachment[]>((acc, list) => [...acc, ...list], [])
    .map((a) => a.id)
    .sort();
  const requirementDirty =
    !!current &&
    (JSON.stringify(answers) !== JSON.stringify(current.answers ?? {}) ||
      JSON.stringify(savedAttachmentIds) !==
        JSON.stringify(localAttachmentIds));

  const patchCtxEntry = (
    reqId: string,
    patch: Partial<QuotationRequirementEntry>,
  ) => {
    setCtx((prev) =>
      prev
        ? {
            ...prev,
            lines: prev.lines.map((line) => ({
              ...line,
              requirements: line.requirements.map((req) =>
                req.rfqLineRequirementId === reqId ? { ...req, ...patch } : req,
              ),
            })),
          }
        : prev,
    );
  };

  const saveDraft = async () => {
    if (!quotationId || !current || !requirementDirty) return;
    setBusy(true);
    try {
      const res = await api.saveQuotationRequirementDraft({
        quotationId,
        reqId: current.rfqLineRequirementId,
        answers,
        expectedRowVersion: rowVersionByReq[current.rfqLineRequirementId],
      });
      setRowVersionByReq((prev) => ({
        ...prev,
        [current.rfqLineRequirementId]: res.rowVersion,
      }));
      patchCtxEntry(current.rfqLineRequirementId, {
        completionStatus:
          res.completionStatus as QuotationRequirementEntry["completionStatus"],
        progress: res.progress,
        answers,
        attachments: Object.values(
          attachmentsByReq[current.rfqLineRequirementId] ?? {},
        ).reduce<InformationAttachment[]>((acc, list) => [...acc, ...list], []),
      });
      message.success(t("infoSurvey.rfq.saveRequirementDraft"));
      onChanged?.();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  };

  const setDocumentReview = async (status: string) => {
    if (!quotationId || !current) return;
    setBusy(true);
    try {
      await api.setRequirementDocumentReview({
        quotationId,
        reqId: current.rfqLineRequirementId,
        status,
      });
      patchCtxEntry(current.rfqLineRequirementId, {
        documentReviewStatus:
          status as QuotationRequirementEntry["documentReviewStatus"],
      });
      message.success(t("common.saved"));
      onChanged?.();
    } catch (err) {
      message.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  };

  // An already-declared (completed) requirement is view-only: it
  // must not be re-declared/re-saved — the supplier only proceeds to
  // pricing from here. Incomplete entries stay editable.
  const isSupplierEditable =
    mode === "supplier" &&
    editable &&
    current?.completionStatus !== "completed";

  return (
    <Drawer
      title={t("infoSurvey.rfq.drawerTitle")}
      open={open}
      onClose={onClose}
      width={920}
      destroyOnHidden
      footer={
        <Space style={{ float: "right" }} wrap>
          <Button onClick={onClose}>{t("common.cancel")}</Button>
          {isSupplierEditable && current ? (
            <Button
              type="primary"
              loading={busy}
              disabled={!requirementDirty}
              onClick={() => void saveDraft()}
            >
              {t("infoSurvey.rfq.saveRequirementDraft")}
            </Button>
          ) : null}
        </Space>
      }
    >
      {loading && !ctx ? (
        <Skeleton active paragraph={{ rows: 8 }} />
      ) : !current ? (
        <Empty description={t("infoSurvey.rfq.noRequirement")} />
      ) : (
        <Space direction="vertical" size="middle" style={{ width: "100%" }}>
          <div>
            <Typography.Text strong>
              {t("infoSurvey.rfq.switchRequirement")}
            </Typography.Text>
            <Select
              style={{ width: "100%", marginTop: 6 }}
              value={current.rfqLineRequirementId}
              options={flat.map((e) => ({
                value: e.rfqLineRequirementId,
                label: `${e.lineLabel} · ${e.templateName ?? e.templateId.slice(0, 8)} (${e.requirementLevel})`,
              }))}
              onChange={setSelectedReqId}
            />
          </div>

          <Space wrap>
            <Typography.Text strong>{current.lineLabel}</Typography.Text>
            <Typography.Text>{current.templateName ?? ""}</Typography.Text>
            <RequirementLevelTag level={current.requirementLevel} />
            <CompletionTag status={current.completionStatus} />
            <DocumentReviewTag status={current.documentReviewStatus} />
            {current.responseVersionId ? (
              <Typography.Text type="secondary">
                {t("infoSurvey.rfq.responseHistory")}
              </Typography.Text>
            ) : null}
          </Space>

          <div>
            <Typography.Text
              type={completionProgressTextType(
                current.completionStatus,
                progress,
              )}
              strong={progress >= 100}
            >
              {t("infoSurvey.rfq.completion")} {progress}%
            </Typography.Text>
            <Progress
              percent={progress}
              showInfo={false}
              strokeColor={completionProgressColor(
                current.completionStatus,
                progress,
              )}
            />
          </div>

          {current.buyerInstructions ? (
            <Alert type="info" showIcon message={current.buyerInstructions} />
          ) : null}

          {mode === "buyer" ? (
            <div>
              <Typography.Text strong>
                {t("infoSurvey.rfq.documentReview")}
              </Typography.Text>
              <Select
                style={{ width: 260, marginLeft: 12 }}
                value={current.documentReviewStatus}
                options={[
                  {
                    value: "not_reviewed",
                    label: t("infoSurvey.rfq.docNotReviewed"),
                  },
                  { value: "accepted", label: t("infoSurvey.rfq.docAccepted") },
                  { value: "rejected", label: t("infoSurvey.rfq.docRejected") },
                  {
                    value: "clarification_required",
                    label: t("infoSurvey.rfq.docClarification"),
                  },
                ]}
                onChange={(v) => void setDocumentReview(v)}
                disabled={busy}
              />
            </div>
          ) : null}

          <DynamicFormRenderer
            schema={current.schema}
            answers={answers}
            onChange={
              isSupplierEditable
                ? (next) =>
                    setAnswersByReq((prev) => ({
                      ...prev,
                      [current.rfqLineRequirementId]: next,
                    }))
                : undefined
            }
            mode={isSupplierEditable ? "edit" : "readonly"}
            disabled={!isSupplierEditable}
            // Supplier uploads go straight to the quotation endpoint (S3).
            onUploadAttachment={
              isSupplierEditable && quotationId
                ? (fieldKey, file) =>
                    uploadQuotationRequirementAttachment(
                      quotationId,
                      current.rfqLineRequirementId,
                      fieldKey,
                      file,
                    )
                : undefined
            }
            attachmentsByField={attachmentsByField}
            onAttachmentsChanged={
              isSupplierEditable
                ? (fieldKey, next) =>
                    setAttachmentsByReq((prev) => ({
                      ...prev,
                      [current.rfqLineRequirementId]: {
                        ...(prev[current.rfqLineRequirementId] ?? {}),
                        [fieldKey]: next,
                      },
                    }))
                : undefined
            }
            onRemoveAttachment={
              isSupplierEditable && quotationId
                ? async (a) => {
                    try {
                      await api.removeQuotationRequirementAttachment({
                        quotationId,
                        reqId: current.rfqLineRequirementId,
                        attachmentId: a.id,
                      });
                      setAttachmentsByReq((prev) => ({
                        ...prev,
                        [current.rfqLineRequirementId]: {
                          ...(prev[current.rfqLineRequirementId] ?? {}),
                          [a.fieldKey ?? ""]: (
                            prev[current.rfqLineRequirementId]?.[
                              a.fieldKey ?? ""
                            ] ?? []
                          ).filter((x) => x.id !== a.id),
                        },
                      }));
                    } catch (err) {
                      message.error(
                        err instanceof Error ? err.message : "Remove failed",
                      );
                    }
                  }
                : undefined
            }
            guideQuotationContext={
              quotationId
                ? {
                    quotationId,
                    rfqLineRequirementId: current.rfqLineRequirementId,
                  }
                : undefined
            }
          />
        </Space>
      )}
    </Drawer>
  );
}
