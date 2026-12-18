import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Alert,
  App as AntApp,
  Button,
  Card,
  Checkbox,
  DatePicker,
  Divider,
  Form,
  Input,
  Select,
  Space,
  Switch,
  Tag,
  Typography,
} from "antd";
import dayjs from "dayjs";
import type { TableColumnsType } from "antd";
import { usePurchaseRequisitionsApi } from "../../api/purchase-requisitions";
import { useSourcingEventsApi } from "../../api/sourcing-events";
import { EnterpriseTable } from "../../components/ui/EnterpriseTable";
import { EnterpriseSelect } from "../../components/ui/Select";
import { ErrorState } from "../../components/ui/ErrorState";
import { formatQtyDisplay } from "../../components/ui/DeliveryPointsDropdown";
import { PageHeader } from "../../components/ui/PageHeader";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n/LocaleProvider";
import type { PurchaseRequisitionListItem } from "../../types/purchase-requisition";
import type { EligiblePrLine } from "../../types/sourcing";
import { formatDate, formatMoney } from "../../utils/format";
import { useInformationSurveyApi } from "../../api/information-survey";
import { useProcurementTermsApi } from "../../api/procurement-terms";
import type { DeliveryTerm, PaymentTerm } from "../../types/procurement-terms";
import {
  RequirementLevelTag,
  summarizePrRequirements,
} from "../../components/information-survey/rfq-requirement-shared";
import type {
  InformationTemplate,
  PrLineRequirement,
  RfqRequirementLevel,
} from "../../types/information-survey";

type DraftRfqRequirement = {
  templateId: string;
  templateVersionId: string;
  requirementLevel: RfqRequirementLevel;
};
import { PurchaseRequisitionStatus } from "../../types/enums";

type LineDraft = EligiblePrLine & {
  selected: boolean;
  amount: string;
  adHocRequirements: DraftRfqRequirement[];
};

export function BuyerCreateRfqPage({
  eventType,
}: {
  eventType: "rfq" | "rfp";
}) {
  const { listEligiblePrLines, createSourcingEvent } = useSourcingEventsApi();
  const infoApi = useInformationSurveyApi();
  const termsApi = useProcurementTermsApi();
  const { listPurchaseRequisitions } = usePurchaseRequisitionsApi();
  const { message } = AntApp.useApp();

  const { session } = useAuth();
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [approvedPrs, setApprovedPrs] = useState<PurchaseRequisitionListItem[]>(
    [],
  );
  const [loadingPrs, setLoadingPrs] = useState(false);
  const [prLoadFailed, setPrLoadFailed] = useState(false);
  const [prId, setPrId] = useState(() => searchParams.get("prId") ?? "");
  const [title, setTitle] = useState("");
  const [deadline, setDeadline] = useState("");
  const [responseStart, setResponseStart] = useState("");
  const listPath = `/buyer/${eventType}`;
  const copy =
    eventType === "rfq"
      ? {
          kicker: t("kicker.rfq"),
          title: t("rfq.newTitle"),
          desc: t("rfq.newDesc"),
          submit: t("rfq.create"),
        }
      : {
          kicker: t("kicker.rfp"),
          title: t("rfp.newTitle"),
          desc: t("rfp.newDesc"),
          submit: t("rfp.create"),
        };
  const [evaluationCriteria, setEvaluationCriteria] = useState("");
  const [lines, setLines] = useState<LineDraft[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loadingLines, setLoadingLines] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [reqByPrLine, setReqByPrLine] = useState<
    Record<string, PrLineRequirement[]>
  >({});
  const [templateNameById, setTemplateNameById] = useState<
    Record<string, string>
  >({});
  const [versionLabelById, setVersionLabelById] = useState<
    Record<string, string>
  >({});
  const [rfqTemplates, setRfqTemplates] = useState<InformationTemplate[]>([]);
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerm[]>([]);
  const [deliveryTerms, setDeliveryTerms] = useState<DeliveryTerm[]>([]);
  const [paymentTermIds, setPaymentTermIds] = useState<string[]>([]);
  const [deliveryTermIds, setDeliveryTermIds] = useState<string[]>([]);
  const [paymentRequired, setPaymentRequired] = useState(true);
  const [paymentNegotiable, setPaymentNegotiable] = useState(true);
  const [paymentAllowDeviation, setPaymentAllowDeviation] = useState(true);
  const [deliveryRequired, setDeliveryRequired] = useState(true);
  const [deliveryNegotiable, setDeliveryNegotiable] = useState(true);
  const [deliveryAllowDeviation, setDeliveryAllowDeviation] = useState(true);

  useEffect(() => {
    if (!session?.token) return;
    void Promise.allSettled([
      termsApi.listActivePaymentTerms(),
      termsApi.listActiveDeliveryTerms(),
    ]).then(([pRes, dRes]) => {
      if (pRes.status === "fulfilled") {
        setPaymentTerms(pRes.value);
        const def =
          pRes.value.find((x) => x.isDefault)?.id ?? pRes.value[0]?.id;
        if (def) setPaymentTermIds([def]);
      }
      if (dRes.status === "fulfilled") {
        setDeliveryTerms(dRes.value);
        const def =
          dRes.value.find((x) => x.isDefault)?.id ?? dRes.value[0]?.id;
        if (def) setDeliveryTermIds([def]);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.token]);

  useEffect(() => {
    if (!session?.token) return;
    void infoApi
      .listTemplates({
        templateType: "rfq_pr_item_requirement",
        page: 1,
        limit: 100,
      })
      .then((res) =>
        setRfqTemplates(
          res.data.filter(
            (tpl) =>
              (tpl.status === "published" ||
                tpl.currentVersionStatus === "published") &&
              tpl.currentVersionId,
          ),
        ),
      )
      .catch(() => setRfqTemplates([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.token]);

  const refreshInherited = useCallback(
    async (targetPrId: string) => {
      try {
        const rows = await infoApi.listPrRequirements(targetPrId);
        const map: Record<string, PrLineRequirement[]> = {};
        for (const row of rows)
          map[row.purchaseRequisitionLineId] = row.requirements;
        setReqByPrLine(map);
        const templateIds = [
          ...new Set(
            rows.flatMap((r) => r.requirements.map((q) => q.templateId)),
          ),
        ];
        const names: Record<string, string> = {};
        const labels: Record<string, string> = {};
        await Promise.all(
          templateIds.map(async (tid) => {
            try {
              const detail = await infoApi.getTemplate(tid);
              names[tid] = detail.name;
              for (const v of detail.versions ?? [])
                labels[v.id] = `v${v.versionNumber}`;
            } catch {
              /* fallback to short ids */
            }
          }),
        );
        setTemplateNameById(names);
        setVersionLabelById(labels);
      } catch {
        setReqByPrLine({});
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [infoApi],
  );

  const loadLines = useCallback(
    async (targetPrId: string): Promise<void> => {
      if (!session?.token || !targetPrId.trim()) return;
      const targetId = targetPrId.trim();
      setLoadingLines(true);
      setError(null);
      setLines([]);
      // Keep the previous PR's inherited-requirement summary from leaking
      // into this PR while the new one loads.
      setReqByPrLine({});
      try {
        // Eligible-lines API is authoritative: it only returns lines of
        // approved, unexpired PRs that still have remaining amount, and
        // rejects with a specific reason otherwise. Await the inherited
        // requirements summary too so both settle together.
        const [rows] = await Promise.all([
          listEligiblePrLines(targetId),
          refreshInherited(targetId),
        ]);
        setLines(
          rows.map((row) => ({
            ...row,
            selected: true,
            amount: row.remainingAmount,
            adHocRequirements: [],
          })),
        );
        if (rows.length === 0) {
          setError(t("rfq.noEligibleLines"));
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to load lines";
        setError(
          msg.includes("expired")
            ? t("rfq.prExpired")
            : msg.includes("approved purchase requisitions can be sourced")
              ? t("rfq.prNotApproved")
              : msg,
        );
        setLines([]);
      } finally {
        setLoadingLines(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [session?.token, listEligiblePrLines, refreshInherited, t],
  );

  const loadApprovedPrs = useCallback(async () => {
    if (!session?.token) return;
    setLoadingPrs(true);
    try {
      const [res, eligible] = await Promise.all([
        listPurchaseRequisitions({
          status: PurchaseRequisitionStatus.Approved,
          limit: 100,
        }),
        // Authoritative purchasability check: approved + unexpired PRs
        // with at least one line whose remaining amount is still > 0.
        // If this call fails, fall back to the approved list as-is.
        listEligiblePrLines("").catch(() => null),
      ]);
      const eligibleIds = eligible
        ? new Set(eligible.map((l) => l.purchaseRequisitionId))
        : null;
      setApprovedPrs(
        (res.data ?? []).filter((pr) => !eligibleIds || eligibleIds.has(pr.id)),
      );
      setPrLoadFailed(false);
      setError(null);
    } catch (err) {
      // Never swallow this silently: an empty select with no explanation
      // looks like the feature is broken. Surface it in the banner, in the
      // dropdown empty state, and offer an inline retry.
      setPrLoadFailed(true);
      setError(
        `${t("rfq.loadPrsFailed")} ${err instanceof Error ? err.message : ""}`.trim(),
      );
    } finally {
      setLoadingPrs(false);
    }
  }, [session?.token, listPurchaseRequisitions, listEligiblePrLines, t]);

  useEffect(() => {
    void loadApprovedPrs();
  }, [loadApprovedPrs]);

  useEffect(() => {
    const initialPrId = searchParams.get("prId");
    if (initialPrId && session?.token) {
      void loadLines(initialPrId);
    }
  }, [searchParams, session?.token, loadLines]);

  async function onSubmit(): Promise<void> {
    if (!session?.token) return;
    const chosen = lines.filter((l) => l.selected);
    if (chosen.length === 0) {
      setError("Select at least one line.");
      return;
    }
    if (!title.trim() || !deadline) {
      setError("Title and response deadline are required.");
      return;
    }
    if (responseStart && new Date(responseStart) >= new Date(deadline)) {
      setError("Quotation start time must be before the response deadline.");
      return;
    }
    if (eventType === "rfp" && !evaluationCriteria.trim()) {
      setError("Evaluation criteria is required for RFP.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const event = await createSourcingEvent({
        eventType,
        title: title.trim(),
        responseDeadline: new Date(deadline).toISOString(),
        responseStartAt: responseStart
          ? new Date(responseStart).toISOString()
          : undefined,
        paymentTermIds: paymentTermIds.length ? paymentTermIds : undefined,
        paymentTermRequired: paymentTermIds.length
          ? paymentRequired
          : undefined,
        paymentTermNegotiable: paymentTermIds.length
          ? paymentNegotiable
          : undefined,
        paymentTermAllowDeviation: paymentTermIds.length
          ? paymentAllowDeviation
          : undefined,
        deliveryTermIds: deliveryTermIds.length ? deliveryTermIds : undefined,
        deliveryTermRequired: deliveryTermIds.length
          ? deliveryRequired
          : undefined,
        deliveryTermNegotiable: deliveryTermIds.length
          ? deliveryNegotiable
          : undefined,
        deliveryTermAllowDeviation: deliveryTermIds.length
          ? deliveryAllowDeviation
          : undefined,
        idempotencyKey: crypto.randomUUID(),
        evaluationCriteria:
          eventType === "rfp" ? evaluationCriteria.trim() : undefined,
        lines: chosen.map((l) => ({
          purchaseRequisitionLineId: l.purchaseRequisitionLineId,
          amount: l.amount,
          rfqRequirements: l.adHocRequirements?.length
            ? l.adHocRequirements.map((r) => ({
                templateId: r.templateId,
                templateVersionId: r.templateVersionId,
                requirementLevel: r.requirementLevel,
              }))
            : undefined,
        })),
      });
      message.success(t("common.createdSuccess"));
      void navigate(`${listPath}/${event.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setSubmitting(false);
    }
  }

  const lineColumns: TableColumnsType<LineDraft> = useMemo(
    () => [
      {
        title: "",
        key: "selected",
        width: 40,
        render: (_, line) => (
          <Checkbox
            aria-label={`Select line ${line.lineNumber}`}
            checked={line.selected}
            onChange={(e) =>
              setLines((prev) =>
                prev.map((r) =>
                  r.purchaseRequisitionLineId === line.purchaseRequisitionLineId
                    ? { ...r, selected: e.target.checked }
                    : r,
                ),
              )
            }
          />
        ),
      },
      { title: "#", dataIndex: "lineNumber", width: 44 },
      {
        title: t("rfq.col.item"),
        key: "item",
        width: 260,
        render: (_, line) =>
          line.itemCode ? (
            <span>
              <strong>{line.itemCode}</strong>
              {line.itemName ? ` · ${line.itemName}` : ""}
            </span>
          ) : (
            (line.description ?? "—")
          ),
      },
      {
        title: t("rfq.col.qty"),
        dataIndex: "quantity",
        align: "right",
        width: 80,
        render: (v: string | null) => formatQtyDisplay(v),
      },
      {
        title: t("rfq.col.unitPrice"),
        dataIndex: "unitPrice",
        align: "right",
        width: 130,
        render: (v: string | null) => (v ? formatMoney(v, "VND", locale) : "—"),
      },
      {
        title: t("rfq.col.lineAmount"),
        dataIndex: "lineAmount",
        align: "right",
        width: 150,
        render: (v: string) => formatMoney(v, "VND", locale),
      },
      {
        title: t("infoSurvey.rfq.column"),
        key: "rfqRequirements",
        width: 300,
        render: (_, line) => {
          const reqs = reqByPrLine[line.purchaseRequisitionLineId] ?? [];
          const summary = summarizePrRequirements(reqs);
          const inheritedVersionIds = new Set(
            reqs.map((r) => r.templateVersionId),
          );
          const adHoc = line.adHocRequirements ?? [];
          const patchLine = (next: DraftRfqRequirement[]) =>
            setLines((prev) =>
              prev.map((row) =>
                row.purchaseRequisitionLineId === line.purchaseRequisitionLineId
                  ? { ...row, adHocRequirements: next }
                  : row,
              ),
            );
          return (
            <Space direction="vertical" size={4} style={{ width: "100%" }}>
              {reqs.length ? (
                <>
                  <Space wrap size={4}>
                    {summary.kind === "mixed" ? (
                      <Tag color="purple">{t("infoSurvey.rfq.mixed")}</Tag>
                    ) : (
                      <RequirementLevelTag level={summary.kind} />
                    )}
                    <Tag>
                      {t("infoSurvey.rfq.templatesCount").replace(
                        "{n}",
                        String(summary.count),
                      )}
                    </Tag>
                  </Space>
                  {reqs.map((r) => (
                    <Typography.Text
                      key={r.id}
                      type="secondary"
                      style={{ display: "block" }}
                    >
                      {templateNameById[r.templateId] ??
                        r.templateId.slice(0, 8)}{" "}
                      {versionLabelById[r.templateVersionId] ?? ""}
                    </Typography.Text>
                  ))}
                </>
              ) : null}
              {rfqTemplates.length ? (
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <Select
                    showSearch
                    allowClear
                    optionFilterProp="label"
                    aria-label={`${t("infoSurvey.rfq.column")} #${line.lineNumber}`}
                    placeholder={t("infoSurvey.rfq.createSelectTemplate")}
                    value={adHoc[0]?.templateId}
                    options={rfqTemplates.map((tpl) => ({
                      value: tpl.id,
                      label: `${tpl.name} (${tpl.code})${tpl.versionNumber != null ? ` \u00b7 v${tpl.versionNumber}` : ""}`,
                      disabled: inheritedVersionIds.has(
                        tpl.currentVersionId ?? "",
                      ),
                    }))}
                    style={{ flex: 1, minWidth: 0 }}
                    onChange={(value: string | undefined) => {
                      if (!value) {
                        patchLine([]);
                        return;
                      }
                      const tpl = rfqTemplates.find((x) => x.id === value);
                      if (!tpl?.currentVersionId) return;
                      const existing = adHoc.find(
                        (r) => r.templateId === value,
                      );
                      patchLine([
                        {
                          templateId: value,
                          templateVersionId: tpl.currentVersionId,
                          requirementLevel:
                            existing?.requirementLevel ?? "required",
                        },
                      ]);
                    }}
                  />
                  {adHoc[0] ? (
                    <Checkbox
                      checked={adHoc[0].requirementLevel === "required"}
                      aria-label={`${t("infoSurvey.rfq.requiredLevel")} #${line.lineNumber}`}
                      onChange={(e) =>
                        patchLine(
                          adHoc.map((r) => ({
                            ...r,
                            requirementLevel: (e.target.checked
                              ? "required"
                              : "optional") as RfqRequirementLevel,
                          })),
                        )
                      }
                    >
                      {t("infoSurvey.rfq.requiredLevel")}
                    </Checkbox>
                  ) : null}
                </div>
              ) : !reqs.length ? (
                <Tag>{t("infoSurvey.rfq.notConfigured")}</Tag>
              ) : null}
            </Space>
          );
        },
      },
      {
        title: t("sourcingDetail.col.neededBy"),
        dataIndex: "neededByDate",
        key: "neededByDate",
        width: 140,
        render: (v: string | null | undefined) =>
          v ? formatDate(v, locale) : "\u2014",
      },
    ],
    [
      t,
      locale,
      reqByPrLine,
      templateNameById,
      versionLabelById,
      rfqTemplates,
      deliveryTerms,
    ],
  );

  const anyInherited = lines.some(
    (l) => (reqByPrLine[l.purchaseRequisitionLineId]?.length ?? 0) > 0,
  );

  return (
    <div className="ws-form">
      <PageHeader
        kicker={copy.kicker}
        title={copy.title}
        description={copy.desc}
      />

      {error ? (
        <ErrorState message={error} style={{ marginBottom: 16 }} />
      ) : null}

      <Card variant="borderless">
        <Form layout="vertical" onFinish={() => void onSubmit()}>
          <Space align="end" wrap style={{ width: "100%" }}>
            <Form.Item
              label={t("rfq.selectPrLabel")}
              required
              style={{ flex: 1, minWidth: 300, marginBottom: 0 }}
              extra={
                prLoadFailed ? (
                  <Space wrap size={8}>
                    <Typography.Text type="danger">
                      {t("rfq.loadPrsFailed")}
                    </Typography.Text>
                    <Button
                      size="small"
                      loading={loadingPrs}
                      onClick={() => void loadApprovedPrs()}
                    >
                      {t("common.retry")}
                    </Button>
                  </Space>
                ) : !loadingPrs && approvedPrs.length === 0 && !error ? (
                  t("rfq.noEligiblePrs")
                ) : undefined
              }
            >
              <EnterpriseSelect
                showSearch
                allowClear
                loading={loadingPrs}
                value={prId || undefined}
                placeholder={t("rfq.selectPrPh")}
                optionFilterProp="label"
                style={{ width: "min(480px, 80vw)" }}
                placement="bottomLeft"
                builtinPlacements={{
                  bottomLeft: {
                    points: ["tl", "bl"],
                    offset: [0, 4],
                    overflow: { adjustX: true, adjustY: false, shiftY: true },
                    htmlRegion: "visible",
                    dynamicInset: true,
                  },
                }}
                emptyText={
                  prLoadFailed ? t("rfq.loadPrsFailed") : t("rfq.noEligiblePrs")
                }
                onChange={(value) => {
                  const next = value ?? "";
                  setPrId(next);
                  if (next) {
                    void loadLines(next);
                  } else {
                    setLines([]);
                    setReqByPrLine({});
                  }
                }}
                options={approvedPrs.map((pr) => {
                  const firstItem = pr.items?.[0];
                  const itemSummary = firstItem
                    ? `${firstItem.itemCode} ${firstItem.name}${pr.items && pr.items.length > 1 ? ` +${pr.items.length - 1}` : ""}`
                    : null;
                  return {
                    value: pr.id,
                    label: pr.documentNumber,
                    description: [
                      itemSummary,
                      formatMoney(pr.totalAmount, "VND", locale),
                      formatDate(pr.updatedAt, locale),
                    ]
                      .filter(Boolean)
                      .join(" · "),
                  };
                })}
              />
            </Form.Item>
            <Button
              loading={loadingLines}
              disabled={!prId}
              onClick={() => void loadLines(prId)}
            >
              {t("rfq.loadLines")}
            </Button>
          </Space>

          <Divider />

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: 16,
            }}
          >
            <Form.Item label={t("rfq.field.title")} required>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} />
            </Form.Item>
            <Form.Item label={t("rfq.field.responseStart")}>
              <DatePicker
                showTime={{ format: "HH:mm" }}
                format="YYYY-MM-DD HH:mm"
                placeholder={t("rfq.field.responseStart")}
                style={{ width: "100%" }}
                value={responseStart ? dayjs(responseStart) : null}
                onChange={(d) =>
                  setResponseStart(d ? d.format("YYYY-MM-DDTHH:mm") : "")
                }
              />
            </Form.Item>
            <Form.Item label={t("rfq.field.deadline")} required>
              <DatePicker
                showTime={{ format: "HH:mm" }}
                format="YYYY-MM-DD HH:mm"
                placeholder={t("rfq.field.deadline")}
                style={{ width: "100%" }}
                value={deadline ? dayjs(deadline) : null}
                onChange={(d) =>
                  setDeadline(d ? d.format("YYYY-MM-DDTHH:mm") : "")
                }
              />
            </Form.Item>
          </div>

          <Divider />
          <Typography.Title level={5} style={{ marginTop: 0 }}>
            {t("terms.rfqSection")}
          </Typography.Title>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
              gap: 16,
              marginBottom: 12,
            }}
          >
            <div
              style={{
                border: "1px solid #f0f0f0",
                borderRadius: 8,
                padding: "12px 16px",
                background: "#fafafa",
              }}
            >
              <Typography.Text strong>{t("terms.paymentTerm")}</Typography.Text>
              <Select
                mode="multiple"
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder={t("terms.noTerms")}
                value={paymentTermIds}
                onChange={(v) => setPaymentTermIds(v)}
                options={paymentTerms.map((x) => ({
                  value: x.id,
                  label: `${x.code} — ${x.name}${x.isDefault ? " ★" : ""}`,
                }))}
                style={{ width: "100%", marginTop: 8 }}
              />
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  marginTop: 12,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Typography.Text>{t("terms.isRequired")}</Typography.Text>
                  <Switch
                    size="small"
                    checked={paymentRequired}
                    onChange={setPaymentRequired}
                    disabled={!paymentTermIds.length}
                  />
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Typography.Text>{t("terms.isNegotiable")}</Typography.Text>
                  <Switch
                    size="small"
                    checked={paymentNegotiable}
                    onChange={setPaymentNegotiable}
                    disabled={!paymentTermIds.length}
                  />
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Typography.Text>{t("terms.allowDeviation")}</Typography.Text>
                  <Switch
                    size="small"
                    checked={paymentAllowDeviation}
                    onChange={setPaymentAllowDeviation}
                    disabled={!paymentTermIds.length}
                  />
                </div>
              </div>
            </div>

            <div
              style={{
                border: "1px solid #f0f0f0",
                borderRadius: 8,
                padding: "12px 16px",
                background: "#fafafa",
              }}
            >
              <Typography.Text strong>
                {t("terms.deliveryTerm")}
              </Typography.Text>
              <Select
                mode="multiple"
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder={t("terms.noTerms")}
                value={deliveryTermIds}
                onChange={(v) => setDeliveryTermIds(v)}
                options={deliveryTerms.map((x) => ({
                  value: x.id,
                  label: `${x.code} — ${x.name}${x.isDefault ? " ★" : ""}`,
                }))}
                style={{ width: "100%", marginTop: 8 }}
              />
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  marginTop: 12,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Typography.Text>{t("terms.isRequired")}</Typography.Text>
                  <Switch
                    size="small"
                    checked={deliveryRequired}
                    onChange={setDeliveryRequired}
                    disabled={!deliveryTermIds.length}
                  />
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Typography.Text>{t("terms.isNegotiable")}</Typography.Text>
                  <Switch
                    size="small"
                    checked={deliveryNegotiable}
                    onChange={setDeliveryNegotiable}
                    disabled={!deliveryTermIds.length}
                  />
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Typography.Text>{t("terms.allowDeviation")}</Typography.Text>
                  <Switch
                    size="small"
                    checked={deliveryAllowDeviation}
                    onChange={setDeliveryAllowDeviation}
                    disabled={!deliveryTermIds.length}
                  />
                </div>
              </div>
            </div>
          </div>

          {eventType === "rfp" ? (
            <Form.Item label={t("rfq.field.criteria")} required>
              <Input.TextArea
                value={evaluationCriteria}
                onChange={(e) => setEvaluationCriteria(e.target.value)}
                rows={3}
              />
            </Form.Item>
          ) : null}

          {lines.length > 0 ? (
            <>
              <Typography.Title level={5}>{t("pr.lines")}</Typography.Title>
              <EnterpriseTable<LineDraft>
                rowKey="purchaseRequisitionLineId"
                pagination={false}
                loading={loadingLines}
                columns={lineColumns}
                dataSource={lines}
              />
            </>
          ) : null}

          {anyInherited ? (
            <Alert
              type="info"
              showIcon
              style={{ marginTop: 16 }}
              message={t("infoSurvey.rfq.inheritedTitle")}
              description={t("infoSurvey.rfq.inheritedHint")}
            />
          ) : null}

          <div className="ws-form__actions">
            <Link to={listPath}>
              <Button>{t("common.cancel")}</Button>
            </Link>
            <Button
              type="primary"
              htmlType="submit"
              loading={submitting}
              disabled={lines.length === 0}
            >
              {copy.submit}
            </Button>
          </div>
        </Form>
      </Card>
    </div>
  );
}
