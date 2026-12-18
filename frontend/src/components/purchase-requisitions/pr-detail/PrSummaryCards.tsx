import { Card, Col, Progress, Row, Statistic, Typography } from "antd";
import { useI18n } from "../../../i18n/LocaleProvider";
import type { PrWorkspaceSummary } from "../../../types/purchase-requisition";
import { formatMoney } from "../../../utils/format";

/**
 * Compact financial strip for the PR workspace header. Original amount
 * is preserved for audit; cancelled/active are shown alongside, and
 * budget reserved/released come from the backend summary (released is
 * ledger-derived, never substituted with cancelled amount).
 */
export function PrSummaryCards({ summary }: { summary: PrWorkspaceSummary }) {
  const { t, locale } = useI18n();
  const currency = summary.currency;
  const money = (v: string) => formatMoney(v, currency, locale);

  const cards: Array<{ label: string; value: string; danger?: boolean }> = [
    {
      label: t("pr.ws.card.originalAmount"),
      value: money(summary.originalAmount),
    },
    {
      label: t("pr.ws.card.cancelledAmount"),
      value: money(summary.cancelledAmount),
      danger: Number(summary.cancelledAmount) > 0,
    },
    { label: t("pr.ws.card.activeAmount"), value: money(summary.activeAmount) },
    {
      label: t("pr.ws.card.reservedBudget"),
      value: money(summary.reservedBudget),
    },
    {
      label: t("pr.ws.card.committedBudget"),
      value: money(summary.committedBudget),
    },
    {
      label: t("pr.ws.card.releasedBudget"),
      value: money(summary.releasedBudget),
    },
  ];

  return (
    <Row gutter={[12, 12]}>
      {cards.map((card) => (
        <Col key={card.label} xs={12} sm={8} lg={4}>
          <Card size="small" variant="borderless">
            <Statistic
              title={card.label}
              value={card.value}
              valueStyle={
                card.danger
                  ? { color: "var(--status-warning-fg)", fontSize: 16 }
                  : { fontSize: 16 }
              }
            />
          </Card>
        </Col>
      ))}
      <Col xs={24} lg={24}>
        <Card size="small" variant="borderless">
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {t("pr.ws.card.procurementProgress")}
          </Typography.Text>
          <Progress
            percent={summary.procurementProgressPercent}
            size="small"
            status={
              summary.procurementProgressPercent >= 100 ? "success" : "active"
            }
            style={{ marginTop: 4, marginBottom: 0 }}
          />
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {t("pr.ws.card.orderedVsActive")}: {money(summary.orderedAmount)} ·{" "}
            {t("pr.ws.card.allocatedVsActive")}:{" "}
            {money(summary.allocatedAmount)} (
            {summary.allocationProgressPercent}%)
          </Typography.Text>
        </Card>
      </Col>
    </Row>
  );
}
