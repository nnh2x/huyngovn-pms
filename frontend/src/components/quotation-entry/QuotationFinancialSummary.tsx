import { Progress, Typography } from "antd";
import { useI18n } from "../../i18n/LocaleProvider";
import { formatMoney, type LocaleCode } from "../../utils/format";
import type { QuotationSummary } from "./calculations";
import "./quotation-entry.css";

/**
 * Operational progress + financial totals for the quotation being
 * entered. Pure presentation over the shared calculation result, so
 * both portals and both views always show identical numbers.
 */
export function QuotationFinancialSummary({
  summary,
  currency,
}: {
  summary: QuotationSummary;
  currency: string;
}) {
  const { t, locale } = useI18n();
  const percent = summary.totalItems
    ? Math.round((summary.completedItems / summary.totalItems) * 100)
    : 0;
  const stats: Array<{ label: string; value: string; strong?: boolean }> = [
    {
      label: t("sourcing.suppliers.priceSummaryItems"),
      value: String(summary.totalItems),
    },
    {
      label: t("sourcing.suppliers.summaryCompleted"),
      value: String(summary.completedItems),
    },
    {
      label: t("sourcing.suppliers.summaryRemaining"),
      value: String(summary.remainingItems),
    },
    {
      label: t("sourcing.suppliers.priceLocations"),
      value: String(summary.totalLocations),
    },
    {
      label: t("sourcing.suppliers.summaryItemAmount"),
      value: formatMoney(
        (summary.itemAmountCents / 100).toFixed(2),
        currency,
        locale as LocaleCode,
      ),
    },
    {
      label: t("sourcing.suppliers.priceTotalFees"),
      value: formatMoney(
        (summary.shippingCents / 100).toFixed(2),
        currency,
        locale as LocaleCode,
      ),
    },
    {
      label: t("sourcing.suppliers.reviewGrandTotal"),
      value: formatMoney(
        (summary.totalCents / 100).toFixed(2),
        currency,
        locale as LocaleCode,
      ),
      strong: true,
    },
  ];

  return (
    <section className="qfinancial" aria-label={t("qentry.financialSummary")}>
      <div className="qfinancial-group">
        <Typography.Text strong>
          {t("qentry.operationalProgress")}
        </Typography.Text>
        <div className="qfinancial-stats">
          {stats.slice(0, 4).map((stat) => (
            <span key={stat.label} className="qfinancial-stat">
              <Typography.Text type="secondary">{stat.label}</Typography.Text>
              <span>{stat.value}</span>
            </span>
          ))}
          <span className="qfinancial-stat qfinancial-stat--progress">
            <Typography.Text type="secondary">
              {t("qentry.completionPercent")}
            </Typography.Text>
            <Progress percent={percent} size="small" style={{ width: 120 }} />
          </span>
        </div>
      </div>
      <div className="qfinancial-divider" aria-hidden="true" />
      <div className="qfinancial-group">
        <Typography.Text strong>{t("qentry.financialSummary")}</Typography.Text>
        <div className="qfinancial-stats">
          {stats.slice(4).map((stat) => (
            <span key={stat.label} className="qfinancial-stat">
              <Typography.Text type="secondary">{stat.label}</Typography.Text>
              {stat.strong ? (
                <strong>{stat.value}</strong>
              ) : (
                <span>{stat.value}</span>
              )}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
