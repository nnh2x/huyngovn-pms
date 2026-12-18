import {
  Card,
  Collapse,
  Descriptions,
  Progress,
  Space,
  Table,
  Typography,
} from "antd";
import { useI18n } from "../../../i18n/LocaleProvider";
import { StatusTag } from "../../layout/StatusTag";
import type { PurchaseRequisitionWorkspace } from "../../../types/purchase-requisition";
import { formatDate, formatMoney, formatQuantity } from "../../../utils/format";

/**
 * Overview tab: document/requester facts with empty fields omitted,
 * procurement progress, quantity summary and the collapsible
 * exchange-rate snapshot.
 */
export function PrOverviewTab({
  pr,
  requesterLabel,
  departmentLabel,
  deliveryPointLabel,
  costCenterLabel,
}: {
  pr: PurchaseRequisitionWorkspace;
  requesterLabel?: string | null;
  departmentLabel?: string | null;
  deliveryPointLabel?: string | null;
  costCenterLabel?: string | null;
}) {
  const { t, locale } = useI18n();
  const currency = pr.currency;
  const goodsLines = pr.lines.filter((l) => l.lineType !== "delivery");
  const sumQty = (
    pick: (l: (typeof pr.lines)[number]) => string | null | undefined,
  ) => goodsLines.reduce((acc, l) => acc + Number(pick(l) ?? 0), 0);
  const hasQtyLines = goodsLines.some((l) => l.originalQuantity != null);

  const typeLabel = t(`pr.type.${pr.requisitionType}` as "pr.type.goods");

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Card title={t("pr.summary")} size="small" variant="borderless">
        <Descriptions column={{ xs: 1, md: 2 }} size="small">
          <Descriptions.Item label={t("pr.detail.status")}>
            <StatusTag status={pr.status} domain="pr" />
          </Descriptions.Item>
          <Descriptions.Item label={t("pr.ws.dimension.approval")}>
            <StatusTag status={pr.approvalStatus} domain="pr" />
          </Descriptions.Item>
          <Descriptions.Item label={t("pr.ws.dimension.lifecycle")}>
            <StatusTag status={pr.lifecycleStatus} domain="pr" />
          </Descriptions.Item>
          <Descriptions.Item label={t("pr.ws.dimension.procurement")}>
            <StatusTag status={pr.procurementStatus} domain="pr" />
          </Descriptions.Item>
          <Descriptions.Item label={t("pr.field.requisitionType")}>
            {typeLabel}
          </Descriptions.Item>
          <Descriptions.Item label={t("pr.detail.revision")}>
            Rev {pr.revisionNumber}
          </Descriptions.Item>
          {departmentLabel ? (
            <Descriptions.Item label={t("pr.detail.department")}>
              {departmentLabel}
            </Descriptions.Item>
          ) : null}
          {requesterLabel ? (
            <Descriptions.Item label={t("pr.field.requester")}>
              {requesterLabel}
            </Descriptions.Item>
          ) : null}
          {costCenterLabel ? (
            <Descriptions.Item label={t("pr.ws.overview.costCenter")}>
              {costCenterLabel}
            </Descriptions.Item>
          ) : null}
          {pr.fiscalPeriod ? (
            <>
              <Descriptions.Item label={t("pr.field.fiscalPeriod")}>
                {pr.fiscalPeriod.code}
              </Descriptions.Item>
              <Descriptions.Item label={t("pr.ws.overview.budgetPeriod")}>
                {pr.fiscalPeriod.code}
              </Descriptions.Item>
            </>
          ) : null}
          <Descriptions.Item label={t("pr.field.currency")}>
            {(pr.quotationCurrencies?.length
              ? pr.quotationCurrencies
              : [pr.currency]
            ).join(" · ")}
          </Descriptions.Item>
          {pr.neededByDate ? (
            <Descriptions.Item label={t("pr.detail.neededBy")}>
              {formatDate(pr.neededByDate, locale)}
            </Descriptions.Item>
          ) : null}
          {pr.expiresAt ? (
            <Descriptions.Item label={t("pr.field.expiresAt")}>
              {formatDate(pr.expiresAt, locale)}
            </Descriptions.Item>
          ) : null}
          {deliveryPointLabel ? (
            <Descriptions.Item label={t("pr.field.deliveryPoint")}>
              {deliveryPointLabel}
            </Descriptions.Item>
          ) : null}
          <Descriptions.Item label={t("pr.detail.lineCount")}>
            {pr.lines.length}
          </Descriptions.Item>
          {pr.notes ? (
            <Descriptions.Item label={t("pr.detail.notes")} span={2}>
              {pr.notes}
            </Descriptions.Item>
          ) : null}
        </Descriptions>
      </Card>

      <Card
        title={t("pr.ws.card.procurementProgress")}
        size="small"
        variant="borderless"
      >
        <Space direction="vertical" size={8} style={{ width: "100%" }}>
          <div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {t("pr.ws.card.allocatedVsActive")} —{" "}
              {pr.summary.allocationProgressPercent}%
            </Typography.Text>
            <Progress
              percent={pr.summary.allocationProgressPercent}
              size="small"
            />
          </div>
          <div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {t("pr.ws.card.orderedVsActive")} —{" "}
              {pr.summary.procurementProgressPercent}%
            </Typography.Text>
            <Progress
              percent={pr.summary.procurementProgressPercent}
              size="small"
              status={
                pr.summary.procurementProgressPercent >= 100
                  ? "success"
                  : "active"
              }
            />
          </div>
          {hasQtyLines ? (
            <Descriptions column={{ xs: 2, md: 4 }} size="small">
              <Descriptions.Item label={t("pr.ws.col.originalQty")}>
                {formatQuantity(
                  sumQty((l) => l.originalQuantity),
                  locale,
                )}
              </Descriptions.Item>
              <Descriptions.Item label={t("pr.ws.col.cancelledQty")}>
                {formatQuantity(
                  sumQty((l) => l.cancelledQuantityValue),
                  locale,
                )}
              </Descriptions.Item>
              <Descriptions.Item label={t("pr.ws.col.allocatedQty")}>
                {formatQuantity(
                  sumQty((l) => l.allocatedQuantity),
                  locale,
                )}
              </Descriptions.Item>
              <Descriptions.Item label={t("pr.ws.col.availableQty")}>
                {formatQuantity(
                  sumQty((l) => l.availableQuantity),
                  locale,
                )}
              </Descriptions.Item>
            </Descriptions>
          ) : null}
        </Space>
      </Card>

      {pr.quotationExchangeRates && pr.quotationExchangeRates.length > 0 ? (
        <Collapse
          defaultActiveKey={[]}
          items={[
            {
              key: "rates",
              label: t("pr.detail.quotationRates"),
              children: (
                <Table
                  rowKey="currency"
                  size="small"
                  pagination={false}
                  dataSource={pr.quotationExchangeRates}
                  columns={[
                    {
                      title: t("pr.field.currency"),
                      dataIndex: "currency",
                      key: "currency",
                    },
                    {
                      title: t("pr.field.exchangeRate"),
                      key: "rate",
                      align: "right",
                      render: (_, row) =>
                        row.rate === null
                          ? t("pr.field.noExchangeRate")
                          : `1 ${row.currency} = ${Number(row.rate).toLocaleString(locale, { maximumSignificantDigits: 10 })} ${row.baseCurrency}`,
                    },
                    {
                      title: t("pr.field.exchangeRateDate"),
                      dataIndex: "rateDate",
                      key: "rateDate",
                      render: (v: string | null) => v ?? "—",
                    },
                    {
                      title: t("pr.field.exchangeRateSource"),
                      dataIndex: "source",
                      key: "source",
                      render: (v: string | null) => v ?? "—",
                    },
                  ]}
                />
              ),
            },
          ]}
        />
      ) : null}

      <Card title={t("pr.detail.total")} size="small" variant="borderless">
        <Space size={24} wrap>
          <span>
            <Typography.Text type="secondary">
              {t("pr.ws.col.originalAmount")}:{" "}
            </Typography.Text>
            {formatMoney(pr.summary.originalAmount, currency, locale)}
          </span>
          <span>
            <Typography.Text type="secondary">
              {t("pr.ws.col.cancelledAmount")}:{" "}
            </Typography.Text>
            {formatMoney(pr.summary.cancelledAmount, currency, locale)}
          </span>
          <span>
            <Typography.Text type="secondary">
              {t("pr.ws.col.activeAmount")}:{" "}
            </Typography.Text>
            {formatMoney(pr.summary.activeAmount, currency, locale)}
          </span>
        </Space>
      </Card>
    </Space>
  );
}
