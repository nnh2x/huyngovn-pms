import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Button,
  Empty,
  Modal,
  Segmented,
  Select,
  Space,
  Typography,
} from "antd";
import { FullscreenOutlined } from "@ant-design/icons";
import { useI18n } from "../../../i18n/LocaleProvider";
import type { PriceTrend } from "../../../types/sourcing";
import {
  buildCompareRows,
  buildSupplierModels,
  supplierColor,
  topQuotationIdsByTotal,
  unionRounds,
  type PriceMetric,
} from "../../../utils/negotiationTrend";
import { NegotiationSummaryCards } from "./NegotiationSummaryCards";
import { NegotiationTrendChart } from "./NegotiationTrendChart";
import { SupplierComparisonTable } from "./SupplierComparisonTable";
import { SupplierHeatmap } from "./SupplierHeatmap";
import { SupplierMultiplesGrid } from "./SupplierMultiplesGrid";
import { SupplierRankings } from "./SupplierRankings";

type ViewMode = "compare" | "multiples" | "heatmap" | "ranking";
type TopMode = "top3" | "top5" | "top10" | "custom";
type Scale = "linear" | "log";

type Props = {
  trend: PriceTrend | null;
  qty: number | null;
  itemLabel: string;
  statusByQuote: Record<string, string>;
  getSupplierLabel: (supplierTenantId?: string | null) => string;
  onOpenSupplier: (quotationId: string, focusRound?: number | null) => void;
  /** Reports current comparison filters so page-level tools (AI
   * assistant) can reuse the exact screen context. */
  onContextChange?: (ctx: {
    view: string;
    metric: string;
    selectedQuotationIds: string[];
  }) => void;
  /** Item selector (owned by the page because it drives the fetch). */
  itemSelect: ReactNode;
};

const TOP_N: Record<Exclude<TopMode, "custom">, number> = {
  top3: 3,
  top5: 5,
  top10: 10,
};

/**
 * Quotation Comparison tab workspace (compare / by-supplier /
 * heatmap / rankings). Comparison chart defaults to the Top 5
 * suppliers by lowest valid total cost on a shared backend round
 * axis — never every supplier at once. KPI cards and the ranking
 * table always cover all suppliers of the selected item.
 */
export function QuotationComparisonWorkspace({
  trend,
  qty,
  itemLabel,
  statusByQuote,
  getSupplierLabel,
  onOpenSupplier,
  onContextChange,
  itemSelect,
}: Props) {
  const { t } = useI18n();
  const [view, setView] = useState<ViewMode>("compare");
  const [metric, setMetric] = useState<PriceMetric>("split");
  const [scale, setScale] = useState<Scale>("linear");
  const [topMode, setTopMode] = useState<TopMode>("top5");
  const [customIds, setCustomIds] = useState<string[]>([]);
  const [fullscreen, setFullscreen] = useState(false);

  const models = useMemo(
    () => buildSupplierModels(trend?.series ?? []),
    [trend],
  );
  const rowsAll = useMemo(
    () => buildCompareRows(trend, undefined, "all"),
    [trend],
  );
  const rounds = useMemo(() => unionRounds(models), [models]);

  const selectedIds = useMemo<string[]>(() => {
    if (topMode === "custom") return customIds;
    return topQuotationIdsByTotal(rowsAll, TOP_N[topMode]);
  }, [topMode, customIds, rowsAll]);

  const selectedModels = useMemo(
    () => models.filter((m) => selectedIds.includes(m.quotationId)),
    [models, selectedIds],
  );

  const effectiveMetric: Exclude<PriceMetric, "split"> =
    metric === "split" ? "unit" : metric;

  const lastReportedRef = useRef("");
  useEffect(() => {
    if (!onContextChange) return;
    const signature = `${view}|${metric}|${selectedIds.join(",")}`;
    if (lastReportedRef.current === signature) return;
    lastReportedRef.current = signature;
    onContextChange({
      view,
      metric,
      selectedQuotationIds: selectedIds,
    });
  }, [view, metric, selectedIds, onContextChange]);

  const resetFilters = () => {
    setMetric("split");
    setScale("linear");
    setTopMode("top5");
    setCustomIds([]);
  };

  const metricOptionsCompare = [
    { label: t("sourcingDetail.trend.modeSplit"), value: "split" },
    { label: t("sourcingDetail.trend.modeUnit"), value: "unit" },
    {
      label: t("sourcingDetail.supplierQuotes.deliveryFeePrice"),
      value: "shipping",
    },
    { label: t("sourcingDetail.trend.modeTotal"), value: "total" },
    { label: t("sourcingDetail.trend.metricAmount"), value: "amount" },
    { label: t("sourcingDetail.trend.metricEffective"), value: "effective" },
  ];
  const metricOptionsPlain = metricOptionsCompare.filter(
    (o) => o.value !== "split",
  );

  const openSupplier = (quotationId: string, focusRound?: number | null) =>
    onOpenSupplier(quotationId, focusRound ?? null);

  const emptyState = (
    <Empty description={t("sourcingDetail.trend.noRoundData")} />
  );

  return (
    <Space direction="vertical" size="middle" style={{ width: "100%" }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          alignItems: "center",
        }}
      >
        {itemSelect}
        <Segmented<ViewMode>
          size="small"
          value={view}
          onChange={setView}
          options={[
            { label: t("sourcingDetail.trend.viewCompare"), value: "compare" },
            {
              label: t("sourcingDetail.trend.viewMultiples"),
              value: "multiples",
            },
            { label: t("sourcingDetail.trend.viewHeatmap"), value: "heatmap" },
            { label: t("sourcingDetail.trend.viewRanking"), value: "ranking" },
          ]}
        />
        {view === "compare" ? (
          <>
            <Select<PriceMetric>
              size="small"
              value={metric}
              onChange={setMetric}
              options={metricOptionsCompare}
              style={{ width: 170 }}
            />
            <Select<Scale>
              size="small"
              value={scale}
              onChange={setScale}
              options={[
                {
                  label: t("sourcingDetail.trend.scaleLinear"),
                  value: "linear",
                },
                { label: t("sourcingDetail.trend.scaleLog"), value: "log" },
              ]}
              style={{ width: 100 }}
            />
            <Segmented<TopMode>
              size="small"
              value={topMode}
              onChange={setTopMode}
              options={[
                { label: "Top 3", value: "top3" },
                { label: "Top 5", value: "top5" },
                { label: "Top 10", value: "top10" },
                { label: t("sourcingDetail.trend.topCustom"), value: "custom" },
              ]}
            />
            {topMode === "custom" ? (
              <Select
                mode="multiple"
                allowClear
                size="small"
                placeholder={t("sourcingDetail.col.supplier")}
                value={customIds}
                onChange={(v) => setCustomIds(v as string[])}
                options={models.map((m) => ({
                  value: m.quotationId,
                  label: `${m.series.documentNumber} · ${getSupplierLabel(m.series.supplierTenantId)}`,
                }))}
                style={{ minWidth: 260, flex: "1 1 260px" }}
                maxTagCount={3}
              />
            ) : (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {`Top ${TOP_N[topMode]} · ${t("sourcingDetail.trend.topLowestTotal")}`}
              </Typography.Text>
            )}
            <Button
              size="small"
              icon={<FullscreenOutlined />}
              onClick={() => setFullscreen(true)}
            >
              {t("sourcingDetail.trend.fullscreen")}
            </Button>
          </>
        ) : view === "ranking" ? null : (
          <Select<PriceMetric>
            size="small"
            value={effectiveMetric}
            onChange={(v) => setMetric(v)}
            options={metricOptionsPlain}
            style={{ width: 170 }}
          />
        )}
        <Button size="small" onClick={resetFilters}>
          {t("sourcingDetail.trend.reset")}
        </Button>
      </div>

      <NegotiationSummaryCards
        rows={rowsAll}
        qty={qty}
        itemLabel={itemLabel}
        getSupplierLabel={getSupplierLabel}
      />

      {trend?.totalIncludesShipping ? (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {t("sourcingDetail.trend.totalScope")}
        </Typography.Text>
      ) : null}

      {!rounds.length ? (
        emptyState
      ) : view === "compare" ? (
        <div>
          <div
            style={{
              background: "var(--color-bg-elevated, #fff)",
              border: "1px solid var(--color-border, #d9d9d9)",
              borderRadius: 8,
              padding: "8px 4px 4px",
            }}
          >
            <NegotiationTrendChart
              trend={trend}
              metric={metric}
              scale={scale}
              supplierIds={selectedIds}
              height={metric === "split" ? 480 : 400}
              getSupplierLabel={getSupplierLabel}
              onSeriesClick={(qid) => openSupplier(qid)}
            />
          </div>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "4px 16px",
              alignItems: "center",
              marginTop: 8,
              fontSize: 12,
            }}
          >
            <span>
              <span
                aria-hidden
                style={{
                  display: "inline-block",
                  width: 22,
                  borderTop: "2px dashed #fa8c16",
                  verticalAlign: "middle",
                  marginRight: 6,
                }}
              />
              {t("sourcingDetail.trend.target")}
            </span>
            <span>
              <span aria-hidden style={{ color: "#0072B2" }}>
                ●
              </span>{" "}
              {t("sourcingDetail.trend.quoted")}
            </span>
            <span>
              <span aria-hidden>◆</span> {t("sourcingDetail.trend.counter")}
            </span>
            <span>
              <span aria-hidden>⬤</span> {t("sourcingDetail.trend.accepted")}
            </span>
            <span style={{ flexBasis: "100%", height: 0 }} />
            {selectedModels.map((model, i) => (
              <Button
                key={model.quotationId}
                type="text"
                size="small"
                onClick={() => openSupplier(model.quotationId)}
                title={`${model.series.documentNumber} · ${getSupplierLabel(model.series.supplierTenantId)}`}
              >
                <span
                  aria-hidden
                  style={{
                    display: "inline-block",
                    width: 9,
                    height: 9,
                    borderRadius: "50%",
                    background: supplierColor(i),
                    marginRight: 6,
                  }}
                />
                {model.series.documentNumber}
              </Button>
            ))}
          </div>
        </div>
      ) : view === "multiples" ? (
        <SupplierMultiplesGrid
          trend={trend}
          qty={qty}
          metric={effectiveMetric}
          getSupplierLabel={getSupplierLabel}
          onOpen={(qid) => openSupplier(qid)}
        />
      ) : view === "heatmap" ? (
        <SupplierHeatmap
          trend={trend}
          qty={qty}
          metric={effectiveMetric}
          getSupplierLabel={getSupplierLabel}
          onOpen={(qid, round) => openSupplier(qid, round)}
        />
      ) : (
        <Space direction="vertical" size="middle" style={{ width: "100%" }}>
          <SupplierRankings
            rows={rowsAll}
            getSupplierLabel={getSupplierLabel}
            onOpen={(qid) => openSupplier(qid)}
          />
          <SupplierComparisonTable
            rows={rowsAll}
            statusByQuote={statusByQuote}
            getSupplierLabel={getSupplierLabel}
            onOpen={(qid) => openSupplier(qid)}
          />
        </Space>
      )}

      <Modal
        open={fullscreen}
        onCancel={() => setFullscreen(false)}
        footer={null}
        width="100vw"
        style={{ top: 0, paddingBottom: 0, maxWidth: "100vw" }}
        styles={{
          body: { height: "calc(100vh - 110px)", overflowY: "auto" },
        }}
        title={t("sourcingDetail.trend.title")}
        destroyOnHidden
      >
        <NegotiationTrendChart
          trend={trend}
          metric={metric}
          scale={scale}
          supplierIds={selectedIds}
          height={Math.max(440, window.innerHeight - 170)}
          getSupplierLabel={getSupplierLabel}
          onSeriesClick={(qid) => {
            setFullscreen(false);
            openSupplier(qid);
          }}
        />
      </Modal>
    </Space>
  );
}
