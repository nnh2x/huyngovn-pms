import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  App as AntApp,
  Button,
  Card,
  Flex,
  Input,
  InputNumber,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
} from "antd";
import type { TableColumnsType } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useSourcingEventsApi } from "../../api/sourcing-events";
import { useI18n } from "../../i18n/LocaleProvider";
import { en, type MessageKey } from "../../i18n/messages";
import type {
  AwardRecommendations,
  QuotationComparison,
  SourcingCriterionKey,
  SourcingEvaluationCriterion,
  SourcingEvaluationResult,
  SourcingEventDetail,
} from "../../types/sourcing";
import { formatMoney } from "../../utils/format";

const ALL_CRITERION_KEYS: SourcingCriterionKey[] = [
  "price",
  "technical_compliance",
  "lead_time",
  "reliability",
  "technical_rfp",
];
const TECHNICAL_KEYS = new Set(["technical_compliance", "technical_rfp"]);

type CriterionRow = {
  criterionKey: string;
  label: string;
  weight: number | null;
};

type ScoreCell = { score: number | null; compliant: boolean };

type Props = {
  event: SourcingEventDetail;
  comparison: QuotationComparison | null;
  results: SourcingEvaluationResult[];
  getSupplierLabel: (supplierTenantId?: string | null) => string;
  onChanged: () => void;
  onError: (message: string) => void;
  onGoAward?: () => void;
  lineLabels?: Record<string, string>;
};

export function SourcingEvaluationPanel({
  event,
  comparison,
  results,
  getSupplierLabel,
  onChanged,
  onError,
  onGoAward,
  lineLabels,
}: Props) {
  const {
    getEvaluationCriteria,
    setEvaluationCriteria,
    upsertQuotationScores,
    getAwardRecommendations,
  } = useSourcingEventsApi();
  const { message } = AntApp.useApp();
  const { t, locale } = useI18n();

  const [criteria, setCriteria] = useState<SourcingEvaluationCriterion[]>([]);
  const [rows, setRows] = useState<CriterionRow[]>([]);
  const [scores, setScores] = useState<
    Record<string, Record<string, ScoreCell>>
  >({});
  const [busyCriteria, setBusyCriteria] = useState(false);
  const [busyQuoteId, setBusyQuoteId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [recommendations, setRecommendations] =
    useState<AwardRecommendations | null>(null);

  const frozen = event.status === "closed" || event.status === "cancelled";
  // Criteria remain editable after the event is sent until scoring
  // starts (backend-locked once scores exist or the award is approved).
  const canEditCriteria = !frozen && results.length === 0;

  const keyLabel = (key: string): string => {
    const k = `evalPanel.key.${key}` as MessageKey;
    return k in en ? t(k) : key.replaceAll("_", " ");
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [crit, recs] = await Promise.all([
        getEvaluationCriteria(event.id).catch(
          () => [] as SourcingEvaluationCriterion[],
        ),
        getAwardRecommendations(event.id).catch(() => null),
      ]);
      if (cancelled) return;
      setCriteria(crit);
      setRecommendations(recs);
      setLoaded(true);
      const suggestionByQuote = new Map(
        (recs?.priceScoreSuggestions ?? []).map((s) => [
          s.quotationId,
          s.suggestedPriceScore,
        ]),
      );
      // Editing rows: saved criteria, or a preset while still draft.
      if (crit.length > 0) {
        setRows(
          crit.map((c) => ({
            criterionKey: c.criterionKey,
            label: c.label,
            weight: Number(c.weightPercent),
          })),
        );
      } else if (event.status === "draft" || event.status === "sent") {
        const preset: Array<[SourcingCriterionKey, number]> =
          event.eventType === "rfp"
            ? [
                ["price", 40],
                ["technical_compliance", 25],
                ["lead_time", 20],
                ["reliability", 15],
              ]
            : [["price", 100]];
        setRows(
          preset.map(([criterionKey, weight]) => ({
            criterionKey,
            label: keyLabel(criterionKey),
            weight,
          })),
        );
      }
      // Score cells: saved scores win; the price criterion is prefilled
      // with the backend's automatic suggestion (editable, §9).
      setScores((prev) => {
        if (Object.keys(prev).length > 0) return prev;
        const byQuote: Record<string, Record<string, ScoreCell>> = {};
        for (const r of results) {
          byQuote[r.quotationId] = {};
          for (const s of r.scores ?? []) {
            byQuote[r.quotationId][s.criterionKey] = {
              score: Number(s.score),
              compliant: s.isCompliant !== false,
            };
          }
        }
        for (const [qid, suggested] of suggestionByQuote) {
          if (suggested == null) continue;
          byQuote[qid] = byQuote[qid] ?? {};
          byQuote[qid]["price"] = byQuote[qid]["price"] ?? {
            score: Number(suggested),
            compliant: true,
          };
        }
        return byQuote;
      });
      void suggestionByQuote;
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event.id]);

  // Results may arrive after mount (tab extras load async): fill any
  // still-empty score cells from the saved scores without overwriting
  // values the buyer already typed.
  useEffect(() => {
    if (results.length === 0) return;
    setScores((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const r of results) {
        for (const s of r.scores ?? []) {
          if (next[r.quotationId]?.[s.criterionKey] != null) continue;
          next[r.quotationId] = {
            ...(next[r.quotationId] ?? {}),
            [s.criterionKey]: {
              score: Number(s.score),
              compliant: s.isCompliant !== false,
            },
          };
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [results]);

  const weightTotal = useMemo(
    () => rows.reduce((sum, r) => sum + (r.weight ?? 0), 0),
    [rows],
  );
  const weightValid = Math.abs(weightTotal - 100) <= 0.009 && rows.length > 0;

  const quotes = useMemo(() => {
    if (comparison?.quotations?.length) {
      return comparison.quotations.map((q) => ({
        quotationId: q.quotationId,
        documentNumber: q.documentNumber,
        supplierTenantId: q.supplierTenantId,
        totalAmount: q.totalAmount,
        shippingTotalAmount: q.shippingTotalAmount ?? "0.00",
        currency: q.currency,
      }));
    }
    return results.map((r) => ({
      quotationId: r.quotationId,
      documentNumber: r.documentNumber,
      supplierTenantId: r.supplierTenantId,
      totalAmount: r.totalAmount,
      shippingTotalAmount: "0.00",
      currency: "VND",
    }));
  }, [comparison, results]);

  async function saveCriteria() {
    if (!weightValid) {
      onError(t("evalPanel.scoreRequired"));
      return;
    }
    const keys = rows.map((r) => r.criterionKey);
    if (
      new Set(keys).size !== keys.length ||
      rows.some((r) => !r.label.trim())
    ) {
      onError(t("evalPanel.scoreRequired"));
      return;
    }
    setBusyCriteria(true);
    try {
      const saved = await setEvaluationCriteria(
        event.id,
        rows.map((r) => ({
          criterionKey: r.criterionKey,
          label: r.label.trim(),
          weightPercent: (r.weight ?? 0).toFixed(2),
        })),
      );
      setCriteria(saved);
      if (saved.length > 0) {
        void getAwardRecommendations(event.id)
          .then((r) => setRecommendations(r))
          .catch(() => undefined);
      }
      message.success(t("evalPanel.criteriaSaved"));
      onChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Save criteria failed");
    } finally {
      setBusyCriteria(false);
    }
  }

  async function saveScores(quotationId: string) {
    const payload = criteria.map((c) => {
      const cell = scores[quotationId]?.[c.criterionKey];
      return {
        criterionKey: c.criterionKey,
        score: cell?.score != null ? String(cell.score) : "",
        ...(TECHNICAL_KEYS.has(c.criterionKey)
          ? { isCompliant: cell?.compliant ?? true }
          : {}),
      };
    });
    if (
      payload.some(
        (p) => p.score === "" || Number(p.score) < 0 || Number(p.score) > 100,
      )
    ) {
      onError(t("evalPanel.scoreRequired"));
      return;
    }
    setBusyQuoteId(quotationId);
    try {
      await upsertQuotationScores(event.id, quotationId, payload);
      message.success(t("evalPanel.scoresSaved"));
      onChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : "Save scores failed");
    } finally {
      setBusyQuoteId(null);
    }
  }

  function setCell(quoteId: string, key: string, patch: Partial<ScoreCell>) {
    setScores((prev) => ({
      ...prev,
      [quoteId]: {
        ...(prev[quoteId] ?? {}),
        [key]: {
          score: prev[quoteId]?.[key]?.score ?? null,
          compliant: prev[quoteId]?.[key]?.compliant ?? true,
          ...patch,
        },
      },
    }));
  }

  const availableKeys = ALL_CRITERION_KEYS.filter(
    (k) => !rows.some((r) => r.criterionKey === k),
  );

  const scoreColumns: TableColumnsType<(typeof quotes)[number]> = useMemo(
    () => [
      {
        title: t("sourcingDetail.col.supplier"),
        key: "supplier",
        fixed: "left",
        width: 240,
        render: (_, q) => (
          <Space direction="vertical" size={0}>
            <Typography.Text strong>
              {getSupplierLabel(q.supplierTenantId)}
            </Typography.Text>
            <Typography.Text type="secondary">
              {q.documentNumber} ·{" "}
              {formatMoney(q.totalAmount, q.currency, locale)}
              {Number(q.shippingTotalAmount) > 0 ? (
                <>
                  {" "}
                  · {t("awardWs.shipping")}:{" "}
                  {formatMoney(q.shippingTotalAmount, q.currency, locale)}
                </>
              ) : null}
            </Typography.Text>
          </Space>
        ),
      },
      ...criteria.map((c) => ({
        title: `${c.label} (${c.weightPercent}%)`,
        key: c.criterionKey,
        width: 150,
        render: (_: unknown, q: (typeof quotes)[number]) => {
          const cell = scores[q.quotationId]?.[c.criterionKey];
          const isSuggested =
            !results.some((r) => r.quotationId === q.quotationId) &&
            c.criterionKey === "price" &&
            cell != null;
          return (
            <Space direction="vertical" size={4}>
              <InputNumber
                min={0}
                max={100}
                value={cell?.score ?? null}
                placeholder={t("evalPanel.scorePh")}
                disabled={frozen}
                onChange={(v) =>
                  setCell(q.quotationId, c.criterionKey, { score: v })
                }
              />
              {isSuggested ? (
                <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                  {t("evalPanel.suggested")}
                </Typography.Text>
              ) : null}
              {TECHNICAL_KEYS.has(c.criterionKey) ? (
                <Space size={4}>
                  <Switch
                    size="small"
                    checked={cell?.compliant ?? true}
                    disabled={frozen}
                    onChange={(v) =>
                      setCell(q.quotationId, c.criterionKey, { compliant: v })
                    }
                  />
                  <Typography.Text style={{ fontSize: 12 }}>
                    {t("evalPanel.compliant")}
                  </Typography.Text>
                  {cell?.compliant === false ? <Tag color="red">0</Tag> : null}
                </Space>
              ) : null}
            </Space>
          );
        },
      })),
      {
        title: t("sourcingDetail.col.score"),
        key: "weighted",
        width: 120,
        align: "right" as const,
        render: (_, q) => {
          const r = results.find((x) => x.quotationId === q.quotationId);
          return r ? <Tag color="blue">{r.weightedTotal}</Tag> : "—";
        },
      },
      {
        title: "",
        key: "actions",
        width: 130,
        render: (_, q) =>
          criteria.length > 0 && !frozen ? (
            <Button
              size="small"
              type="primary"
              loading={busyQuoteId === q.quotationId}
              disabled={busyQuoteId != null}
              onClick={() => void saveScores(q.quotationId)}
            >
              {t("evalPanel.saveScores")}
            </Button>
          ) : null,
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [criteria, scores, results, frozen, t, locale, busyQuoteId],
  );

  return (
    <Space direction="vertical" size="middle" style={{ width: "100%" }}>
      {!comparison?.quotationsOpenedAt && loaded ? (
        <Alert
          type="info"
          showIcon
          message={t("sourcingDetail.quotesNotOpened")}
        />
      ) : null}

      {loaded && criteria.length === 0 && !frozen ? (
        event.eventType === "rfp" ? (
          <Alert
            type="error"
            showIcon
            message={
              <Flex justify="space-between" align="center" wrap gap="small">
                <span>{t("evalPanel.rfpMissing")}</span>
                {canEditCriteria ? (
                  <Button
                    size="small"
                    type="primary"
                    onClick={() =>
                      document
                        .getElementById("eval-criteria-card")
                        ?.scrollIntoView({ behavior: "smooth", block: "start" })
                    }
                  >
                    {t("evalPanel.configureCriteria")}
                  </Button>
                ) : null}
              </Flex>
            }
          />
        ) : canEditCriteria ? (
          <Alert
            type="info"
            showIcon
            message={
              <Flex justify="space-between" align="center" wrap gap="small">
                <span>{t("evalPanel.priceFallbackEditable")}</span>
                <Space wrap>
                  <Button
                    size="small"
                    onClick={() =>
                      document
                        .getElementById("eval-criteria-card")
                        ?.scrollIntoView({ behavior: "smooth", block: "start" })
                    }
                  >
                    {t("evalPanel.configureCriteria")}
                  </Button>
                  {onGoAward ? (
                    <Button size="small" type="primary" onClick={onGoAward}>
                      {t("sourcingDetail.next.ctaAward")}
                    </Button>
                  ) : null}
                </Space>
              </Flex>
            }
          />
        ) : (
          <Alert
            type="warning"
            showIcon
            message={t("evalPanel.priceFallback")}
          />
        )
      ) : null}

      {loaded &&
      criteria.length > 0 &&
      !frozen &&
      quotes.length > 0 &&
      results.length < quotes.length ? (
        <Alert
          type="warning"
          showIcon
          message={`${t("evalPanel.incomplete")} ${results.length}/${quotes.length} ${t("evalPanel.incompleteSuffix")}`}
        />
      ) : null}

      <Card
        id="eval-criteria-card"
        title={t("evalPanel.criteria")}
        variant="borderless"
        style={{ scrollMarginTop: 140 }}
      >
        {canEditCriteria ? (
          <Space direction="vertical" size="small" style={{ width: "100%" }}>
            {rows.map((row, idx) => (
              <Flex key={`${row.criterionKey}-${idx}`} gap="small" wrap>
                <Select
                  style={{ width: 220 }}
                  value={row.criterionKey}
                  options={[
                    {
                      value: row.criterionKey,
                      label: keyLabel(row.criterionKey),
                    },
                    ...availableKeys.map((k) => ({
                      value: k,
                      label: keyLabel(k),
                    })),
                  ]}
                  onChange={(v) =>
                    setRows((prev) =>
                      prev.map((r, i) =>
                        i === idx
                          ? { ...r, criterionKey: v, label: keyLabel(v) }
                          : r,
                      ),
                    )
                  }
                />
                <Input
                  style={{ width: 220 }}
                  placeholder={t("evalPanel.labelPh")}
                  value={row.label}
                  onChange={(e) =>
                    setRows((prev) =>
                      prev.map((r, i) =>
                        i === idx ? { ...r, label: e.target.value } : r,
                      ),
                    )
                  }
                />
                <InputNumber
                  min={0}
                  max={100}
                  value={row.weight}
                  placeholder={t("evalPanel.weightPh")}
                  onChange={(v) =>
                    setRows((prev) =>
                      prev.map((r, i) => (i === idx ? { ...r, weight: v } : r)),
                    )
                  }
                />
              </Flex>
            ))}
            <Flex gap="small" align="center" wrap>
              <Button
                icon={<PlusOutlined />}
                disabled={availableKeys.length === 0}
                onClick={() =>
                  setRows((prev) => [
                    ...prev,
                    {
                      criterionKey: availableKeys[0],
                      label: keyLabel(availableKeys[0]),
                      weight: 0,
                    },
                  ])
                }
              >
                {t("evalPanel.addCriterion")}
              </Button>
              <Typography.Text>
                {t("evalPanel.weightTotal")}:{" "}
                <Typography.Text
                  strong
                  type={weightValid ? undefined : "danger"}
                >
                  {weightTotal.toFixed(2)}%
                </Typography.Text>
              </Typography.Text>
              <Button
                type="primary"
                loading={busyCriteria}
                disabled={!weightValid}
                onClick={() => void saveCriteria()}
              >
                {t("evalPanel.saveCriteria")}
              </Button>
            </Flex>
          </Space>
        ) : criteria.length > 0 ? (
          <Space wrap>
            {criteria.map((c) => (
              <Tag key={c.id}>
                {c.label} · {c.weightPercent}%
              </Tag>
            ))}
            {!frozen ? (
              <Typography.Text type="secondary">
                {t("evalPanel.criteriaLocked")}
              </Typography.Text>
            ) : null}
          </Space>
        ) : loaded ? (
          <Space wrap align="center">
            <Tag color="orange">{t("evalPanel.methodFallback")}</Tag>
            <Typography.Text type="secondary">
              {t("evalPanel.noCriteriaSent")}
            </Typography.Text>
            {onGoAward ? (
              <Button size="small" type="primary" onClick={onGoAward}>
                {t("sourcingDetail.next.ctaAward")}
              </Button>
            ) : null}
          </Space>
        ) : null}
      </Card>

      {results.length > 0 ? (
        <Card title={t("evalPanel.results")} variant="borderless">
          <Table
            rowKey="quotationId"
            size="small"
            pagination={false}
            scroll={{ x: "max-content" }}
            columns={[
              {
                title: t("sourcingDetail.col.rank"),
                key: "rank",
                width: 64,
                render: (_, __, i) => i + 1,
              },
              {
                title: t("sourcingDetail.col.supplier"),
                key: "supplier",
                render: (_, r) => getSupplierLabel(r.supplierTenantId),
              },
              {
                title: t("sourcingDetail.col.quote"),
                dataIndex: "documentNumber",
              },
              {
                title: t("evalPanel.breakdown"),
                key: "breakdown",
                render: (_, r) =>
                  (r.scores ?? [])
                    .map((s) => `${keyLabel(s.criterionKey)}: ${s.score}`)
                    .join(" · ") || "—",
              },
              {
                title: t("sourcingDetail.col.score"),
                dataIndex: "weightedTotal",
                align: "right" as const,
                width: 140,
              },
            ]}
            dataSource={results}
          />
        </Card>
      ) : null}

      <Card
        title={
          criteria.length === 0 && loaded
            ? t("evalPanel.priceRanking")
            : t("evalPanel.scores")
        }
        variant="borderless"
        extra={
          criteria.length === 0 && loaded && onGoAward ? (
            <Button size="small" type="primary" onClick={onGoAward}>
              {t("sourcingDetail.next.ctaAward")}
            </Button>
          ) : undefined
        }
      >
        {quotes.length === 0 ? (
          <Typography.Text type="secondary">
            {t("evalPanel.noQuotes")}
          </Typography.Text>
        ) : criteria.length === 0 ? (
          recommendations ? (
            <Space direction="vertical" size="middle" style={{ width: "100%" }}>
              <Table
                rowKey="quotationId"
                size="small"
                pagination={false}
                scroll={{ x: "max-content" }}
                dataSource={recommendations.singleSupplier.ranked}
                columns={[
                  {
                    title: t("sourcingDetail.col.rank"),
                    key: "rank",
                    width: 64,
                    render: (_, r) => r.priceRank ?? "—",
                  },
                  {
                    title: t("sourcingDetail.col.supplier"),
                    key: "supplier",
                    render: (_, r) => getSupplierLabel(r.supplierTenantId),
                  },
                  {
                    title: t("sourcingDetail.col.quote"),
                    dataIndex: "documentNumber",
                  },
                  {
                    title: t("awardWs.goodsAmount"),
                    key: "goods",
                    align: "right",
                    render: (_, r) =>
                      formatMoney(
                        (
                          Number(r.totalEvaluatedCost) -
                          Number(r.shippingTotalAmount)
                        ).toFixed(2),
                        comparison?.quotations.find(
                          (q) => q.quotationId === r.quotationId,
                        )?.currency ?? "VND",
                        locale,
                      ),
                  },
                  {
                    title: t("awardWs.shippingTotal"),
                    key: "shipping",
                    align: "right",
                    render: (_, r) =>
                      formatMoney(
                        r.shippingTotalAmount,
                        comparison?.quotations.find(
                          (q) => q.quotationId === r.quotationId,
                        )?.currency ?? "VND",
                        locale,
                      ),
                  },
                  {
                    title: t("awardWs.totalAwardValue"),
                    key: "total",
                    align: "right",
                    render: (_, r) => (
                      <Typography.Text strong>
                        {formatMoney(
                          r.totalEvaluatedCost,
                          comparison?.quotations.find(
                            (q) => q.quotationId === r.quotationId,
                          )?.currency ?? "VND",
                          locale,
                        )}
                      </Typography.Text>
                    ),
                  },
                  {
                    title: t("evalPanel.priceScore"),
                    key: "priceScore",
                    align: "right",
                    width: 150,
                    render: (_, r) =>
                      recommendations.priceScoreSuggestions.find(
                        (s) => s.quotationId === r.quotationId,
                      )?.suggestedPriceScore ?? "—",
                  },
                  {
                    title: t("terms.field.leadTime"),
                    key: "lead",
                    width: 110,
                    render: (_, r) =>
                      r.leadTimeDays != null ? `${r.leadTimeDays}d` : "—",
                  },
                  {
                    title: t("awardWs.scenarioEligible"),
                    key: "eligible",
                    width: 140,
                    render: (_, r) =>
                      r.eligible && r.fullCoverage ? (
                        <Tag color="green">{t("awardWs.scenarioEligible")}</Tag>
                      ) : (
                        <Tag color="red">
                          {r.blockingReasons.join(", ") ||
                            t("awardWs.missingCoverage")}
                        </Tag>
                      ),
                  },
                ]}
              />
              <div>
                <Typography.Text strong>
                  {t("evalPanel.perItemRec")}
                </Typography.Text>
                <Space direction="vertical" size={2} style={{ marginTop: 6 }}>
                  {recommendations.perItem.map((p, idx) => {
                    const line = event.lines[idx];
                    const alt = p.alternatives.find(
                      (a) => a.quotationId === p.recommendedQuotationId,
                    );
                    return (
                      <Typography.Text key={p.sourcingEventLineId}>
                        {lineLabels?.[p.sourcingEventLineId] ??
                          `#${idx + 1}${line?.description ? ` ${line.description}` : ""}`}{" "}
                        —{" "}
                        {p.recommendedQuotationId ? (
                          <>
                            {getSupplierLabel(alt?.supplierTenantId)}
                            {alt
                              ? ` · ${formatMoney(alt.evaluatedTotalCost, "VND", locale)}`
                              : ""}
                            {Number(alt?.shippingCost ?? 0) > 0
                              ? ` (${t("awardWs.shipping")}: ${formatMoney(alt?.shippingCost ?? "0", "VND", locale)})`
                              : ""}
                          </>
                        ) : p.tiedQuotationIds.length > 0 ? (
                          <Tag color="warning">
                            {t("awardWs.tied")} ({p.tiedQuotationIds.length})
                          </Tag>
                        ) : (
                          `—${p.blockingReasons.length ? ` (${p.blockingReasons.join(", ")})` : ""}`
                        )}
                      </Typography.Text>
                    );
                  })}
                </Space>
              </div>
            </Space>
          ) : (
            <Typography.Text type="secondary">—</Typography.Text>
          )
        ) : (
          <Table
            rowKey="quotationId"
            size="small"
            pagination={false}
            scroll={{ x: "max-content" }}
            columns={scoreColumns}
            dataSource={quotes}
          />
        )}
      </Card>
    </Space>
  );
}
