import { useState } from "react";
import { Button, Typography } from "antd";
import { useI18n } from "../../../i18n/LocaleProvider";
import { formatMoney } from "../../../utils/format";
import type { CompareRow } from "../../../utils/negotiationTrend";

type Props = {
  rows: CompareRow[];
  getSupplierLabel: (supplierTenantId?: string | null) => string;
  onOpen: (quotationId: string) => void;
};

const TOP_N = 5;

/**
 * Separate Unit / Shipping / Total rankings. Shipping gets its own
 * list instead of only appearing as a sliver of a stacked bar, so a
 * small shipping difference still ranks suppliers visibly. Lists
 * show the top 5 and can expand to the full ranking.
 */
export function SupplierRankings({ rows, getSupplierLabel, onOpen }: Props) {
  const { t, locale } = useI18n();
  const [expanded, setExpanded] = useState(false);

  const panels: {
    key: string;
    title: string;
    get: (r: CompareRow) => number | null;
  }[] = [
    {
      key: "unit",
      title: t("sourcingDetail.trend.kpiLowestUnit"),
      get: (r) => r.latestUnit,
    },
    {
      key: "shipping",
      title: t("sourcingDetail.trend.kpiLowestShipping"),
      get: (r) => r.shippingCost,
    },
    {
      key: "total",
      title: t("sourcingDetail.trend.kpiLowestTotal"),
      get: (r) => r.totalCost,
    },
  ];

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
        gap: 12,
      }}
    >
      {panels.map((panel) => {
        const ranked = rows
          .filter((r) => panel.get(r) != null)
          .sort((a, b) => (panel.get(a) ?? 0) - (panel.get(b) ?? 0));
        const best = ranked[0] ? panel.get(ranked[0]) : null;
        const shown = expanded ? ranked : ranked.slice(0, TOP_N);
        return (
          <div
            key={panel.key}
            style={{
              background: "var(--color-bg-elevated, #fff)",
              border: "1px solid var(--color-border, #d9d9d9)",
              borderRadius: 8,
              padding: "10px 12px",
              minWidth: 0,
            }}
          >
            <Typography.Text
              strong
              style={{
                fontSize: 12,
                textTransform: "uppercase",
                letterSpacing: 0.4,
                display: "block",
                marginBottom: 8,
              }}
            >
              {panel.title}
            </Typography.Text>
            {!ranked.length ? (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                —
              </Typography.Text>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {shown.map((row, i) => {
                  const v = panel.get(row);
                  const delta =
                    v != null && best != null && best !== 0 && v !== best
                      ? ((v - best) / best) * 100
                      : null;
                  return (
                    <button
                      key={row.series.quotationId}
                      type="button"
                      onClick={() => onOpen(row.series.quotationId)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        width: "100%",
                        textAlign: "left",
                        background: "transparent",
                        border: "none",
                        borderRadius: 6,
                        padding: "5px 6px",
                        cursor: "pointer",
                        color: "inherit",
                        font: "inherit",
                      }}
                    >
                      <span
                        style={{
                          width: 22,
                          textAlign: "center",
                          fontWeight: i === 0 ? 700 : 500,
                          color:
                            i === 0
                              ? "#237804"
                              : "var(--color-text-secondary, #595959)",
                          flex: "0 0 auto",
                        }}
                      >
                        {i + 1}
                      </span>
                      <span style={{ minWidth: 0, flex: 1 }}>
                        <span
                          style={{
                            display: "block",
                            fontSize: 12,
                            fontWeight: 600,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                          title={getSupplierLabel(row.series.supplierTenantId)}
                        >
                          {getSupplierLabel(row.series.supplierTenantId)}
                        </span>
                        <span
                          style={{
                            display: "block",
                            fontSize: 11,
                            color: "var(--color-text-secondary, #595959)",
                          }}
                        >
                          {row.series.documentNumber}
                          {delta != null ? ` · +${delta.toFixed(1)}%` : ""}
                        </span>
                      </span>
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {v == null
                          ? "—"
                          : formatMoney(v, row.series.currency, locale)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            {ranked.length > TOP_N ? (
              <div style={{ marginTop: 6, textAlign: "right" }}>
                <Button
                  size="small"
                  type="text"
                  onClick={() => setExpanded((v) => !v)}
                >
                  {expanded
                    ? t("sourcingDetail.trend.showLessSuppliers")
                    : `${t("sourcingDetail.trend.showAllSuppliers")} (${ranked.length})`}
                </Button>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
