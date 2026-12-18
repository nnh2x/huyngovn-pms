import { Descriptions, Drawer, Space, Timeline, Typography } from "antd";
import { useMemo } from "react";
import { useI18n } from "../../../i18n/LocaleProvider";
import { CategoryTag, StatusTag } from "../../layout/StatusTag";
import type {
  PriceTrendSeries,
  SupplierQuotationDetail,
} from "../../../types/sourcing";
import { formatDate, formatMoney } from "../../../utils/format";
import {
  deliveryOptionsOf,
  leadTimeSummary,
  paymentOptionsOf,
  paymentScheduleSummary,
} from "../../../types/procurement-terms";
import { Tag } from "antd";
import {
  agreedPoint,
  firstQuotedPoint,
  latestActualPoint,
} from "../../../utils/negotiationTrend";
import { NegotiationTrendChart } from "./NegotiationTrendChart";
import { useSupplierLookup } from "../../../hooks/useSupplierLookup";

type Props = {
  open: boolean;
  onClose: () => void;
  quoteDetail: SupplierQuotationDetail | null;
  series?: PriceTrendSeries;
  lineId?: string | null;
  qty: number | null;
  itemLabel: string;
  /** Backend round to highlight in the history (e.g. heatmap cell). */
  focusRound?: number | null;
};

export function SupplierNegotiationDrawer({
  open,
  onClose,
  quoteDetail,
  series,
  lineId,
  qty,
  itemLabel,
  focusRound,
}: Props) {
  const { t, locale } = useI18n();
  const { getSupplierLabel } = useSupplierLookup();

  const history = useMemo(
    () =>
      (quoteDetail?.negotiationHistory ?? [])
        .filter((h) => !lineId || h.sourcingEventLineId === lineId)
        .sort(
          (a, b) =>
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
        ),
    [quoteDetail, lineId],
  );

  const initialUnit = series ? firstQuotedPoint(series) : null;
  const latestUnit = series ? latestActualPoint(series, "all") : null;
  const agreed = series ? agreedPoint(series) : null;
  const initialTotal =
    initialUnit?.totalCost != null ? Number(initialUnit.totalCost) : null;
  const latestTotal =
    latestUnit?.totalCost != null ? Number(latestUnit.totalCost) : null;
  const saving =
    initialTotal != null && latestTotal != null
      ? initialTotal - latestTotal
      : null;

  const money = (v: number | string | null | undefined) =>
    v == null ? "—" : formatMoney(v, quoteDetail?.currency ?? "VND", locale);

  const singleSeriesTrend = useMemo(
    () =>
      series
        ? {
            sourcingEventId: series.quotationId,
            sourcingEventLineId: lineId ?? null,
            quotationsOpenedAt: "x",
            series: [series],
          }
        : null,
    [series, lineId],
  );

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={760}
      title={
        quoteDetail
          ? `${quoteDetail.documentNumber} · ${getSupplierLabel(quoteDetail.supplierTenantId)}`
          : undefined
      }
      destroyOnHidden
    >
      {quoteDetail ? (
        <Space direction="vertical" size="middle" style={{ width: "100%" }}>
          <Descriptions size="small" column={2} bordered>
            <Descriptions.Item label={t("sourcingDetail.col.supplier")}>
              {getSupplierLabel(quoteDetail.supplierTenantId)}
            </Descriptions.Item>
            <Descriptions.Item label={t("common.status")}>
              <StatusTag
                status={
                  quoteDetail.negotiationStatus === "negotiating"
                    ? "negotiating"
                    : quoteDetail.negotiationStatus === "negotiated"
                      ? "negotiated"
                      : quoteDetail.status
                }
              />
            </Descriptions.Item>
            <Descriptions.Item label={t("sourcingDetail.trend.selectedItem")}>
              {itemLabel}
            </Descriptions.Item>
            <Descriptions.Item label={t("pr.field.quantity")}>
              {qty != null ? Math.trunc(qty) : "—"}
            </Descriptions.Item>
            <Descriptions.Item label={t("supplier.quote.priceBefore")}>
              {initialUnit ? money(initialUnit.unitPrice) : "—"}
            </Descriptions.Item>
            <Descriptions.Item label={t("sourcingDetail.col.unitPrice")}>
              {latestUnit ? money(latestUnit.unitPrice) : "—"}
            </Descriptions.Item>
            <Descriptions.Item label={t("sourcingDetail.trend.agreedUnit")}>
              {agreed ? money(agreed.unitPrice) : "—"}
            </Descriptions.Item>
            <Descriptions.Item label={t("sourcingDetail.trend.savingAmount")}>
              {saving != null ? (
                <Typography.Text
                  strong
                  style={{ color: saving >= 0 ? "#389e0d" : "#cf1322" }}
                >
                  {money(saving)}
                  {initialTotal
                    ? ` (${(((initialTotal - (latestTotal ?? 0)) / initialTotal) * 100).toFixed(1)}%)`
                    : ""}
                </Typography.Text>
              ) : (
                "—"
              )}
            </Descriptions.Item>
          </Descriptions>

          {quoteDetail.paymentTerms || quoteDetail.deliveryTerms ? (
            <Descriptions
              size="small"
              column={2}
              bordered
              title={t("terms.rfqSection")}
            >
              {quoteDetail.paymentTerms ? (
                <Descriptions.Item label={t("terms.paymentTerm")} span={2}>
                  {paymentOptionsOf(quoteDetail.paymentTerms)
                    .map((o) => `${o.code} — ${o.name}`)
                    .join(", ")}{" "}
                  ·{" "}
                  {paymentScheduleSummary(
                    paymentOptionsOf(quoteDetail.paymentTerms)[0]?.schedules,
                  )}
                  {quoteDetail.paymentTermsResponse ? (
                    <>
                      {" · "}
                      <Tag>
                        {t(
                          `terms.status.${quoteDetail.paymentTermsResponse.status}` as never,
                        )}
                      </Tag>
                    </>
                  ) : null}
                </Descriptions.Item>
              ) : null}
              {quoteDetail.deliveryTerms ? (
                <Descriptions.Item label={t("terms.deliveryTerm")} span={2}>
                  {deliveryOptionsOf(quoteDetail.deliveryTerms)
                    .map((o) => `${o.code} — ${o.name}`)
                    .join(", ")}{" "}
                  ·{" "}
                  {leadTimeSummary(
                    deliveryOptionsOf(quoteDetail.deliveryTerms)[0] ?? {},
                  )}{" "}
                  ·{" "}
                  {quoteDetail.deliveryTermsResponse
                    ? t(
                        `terms.status.${quoteDetail.deliveryTermsResponse.status}` as never,
                      )
                    : "—"}
                </Descriptions.Item>
              ) : null}
            </Descriptions>
          ) : null}

          {quoteDetail.termRevisions?.length ? (
            <div>
              <Typography.Text strong>
                {t("terms.negotiationSection")}
              </Typography.Text>
              <Timeline
                style={{ marginTop: 12 }}
                items={quoteDetail.termRevisions.map((rev) => ({
                  key: rev.id,
                  children: (
                    <div>
                      <CategoryTag>{rev.termType}</CategoryTag>{" "}
                      <Typography.Text strong>{rev.fieldKey}</Typography.Text>{" "}
                      <StatusTag
                        domain="negotiation"
                        status={rev.status}
                        size="compact"
                      />
                      <div>
                        {t("terms.buyerProposed")}:{" "}
                        {rev.buyerProposedValue != null
                          ? typeof rev.buyerProposedValue === "object"
                            ? ((rev.buyerProposedValue as { code?: string })
                                .code ?? JSON.stringify(rev.buyerProposedValue))
                            : String(rev.buyerProposedValue)
                          : "—"}
                        {rev.agreedValue != null ? (
                          <>
                            {" · "}
                            {t("terms.agreedValue")}:{" "}
                            {typeof rev.agreedValue === "object"
                              ? ((rev.agreedValue as { code?: string }).code ??
                                JSON.stringify(rev.agreedValue))
                              : String(rev.agreedValue)}
                          </>
                        ) : null}
                      </div>
                    </div>
                  ),
                }))}
              />
            </div>
          ) : null}

          {singleSeriesTrend ? (
            <>
              <div>
                <Typography.Text strong>
                  {t("sourcingDetail.trend.miniUnitChart")}
                </Typography.Text>
                <NegotiationTrendChart
                  trend={singleSeriesTrend}
                  metric="unit"
                  scale="linear"
                  height={190}
                  compact
                  getSupplierLabel={getSupplierLabel}
                />
              </div>
              <div>
                <Typography.Text strong>
                  {t("sourcingDetail.trend.miniShippingChart")}
                </Typography.Text>
                <NegotiationTrendChart
                  trend={singleSeriesTrend}
                  metric="shipping"
                  scale="linear"
                  height={190}
                  compact
                  getSupplierLabel={getSupplierLabel}
                />
              </div>
            </>
          ) : null}

          <div>
            <Typography.Text strong>
              {t("sourcingDetail.negotiationHistory")}
            </Typography.Text>
            <Timeline
              style={{ marginTop: 12 }}
              items={history.map((h) => {
                const isFocused =
                  focusRound != null && h.roundNumber === focusRound;
                return {
                  key: h.id,
                  children: (
                    <div
                      style={
                        isFocused
                          ? {
                              background:
                                "var(--color-primary-bg, rgba(22, 119, 255, 0.08))",
                              borderRadius: 6,
                              padding: "6px 8px",
                            }
                          : undefined
                      }
                    >
                      <Typography.Text strong style={{ fontSize: 12 }}>
                        {h.roundNumber != null
                          ? `${t("sourcingDetail.trend.roundAxis")} ${h.roundNumber} · `
                          : ""}
                      </Typography.Text>
                      <Typography.Text type="secondary">
                        {formatDate(h.createdAt, locale, true)}
                      </Typography.Text>
                      <div>
                        {t("sourcingDetail.supplierQuotes.targetUnitPrice")}:{" "}
                        <strong>{money(h.targetUnitPrice)}</strong>
                        {h.deliveryFeeTargets.map((f) => (
                          <span key={f.deliveryLocationId}>
                            {" · "}
                            {t(
                              "sourcingDetail.supplierQuotes.targetDeliveryFee",
                            )}{" "}
                            {[f.code, f.name].filter(Boolean).join(" · ")}:{" "}
                            {money(f.targetFeeAmount)}
                          </span>
                        ))}
                        {h.note ? ` · ${h.note}` : ""}
                      </div>
                      {h.supplierResponse ? (
                        <div>
                          <Typography.Text type="secondary">
                            {formatDate(
                              h.supplierResponse.createdAt,
                              locale,
                              true,
                            )}
                          </Typography.Text>{" "}
                          — {t("sourcingDetail.negotiationResponded")}:{" "}
                          {h.supplierResponse.acceptedTarget ? (
                            <span>
                              {t("sourcingDetail.negotiationAcceptedTarget")}
                              {h.targetUnitPrice != null
                                ? `: ${money(h.targetUnitPrice)}`
                                : ""}
                            </span>
                          ) : (
                            <span>
                              {t("sourcingDetail.negotiationCountered")}
                              {h.supplierResponse.counterUnitPrice != null
                                ? `: ${money(h.supplierResponse.counterUnitPrice)}`
                                : ""}
                            </span>
                          )}
                          {h.supplierResponse.deliveryFeeTargets.map((f) => (
                            <span key={f.deliveryLocationId}>
                              {" · "}
                              {[f.code, f.name]
                                .filter(Boolean)
                                .join(" · ")}:{" "}
                              {money(f.counterFeeAmount ?? f.targetFeeAmount)}
                            </span>
                          ))}
                          {h.supplierResponse.note
                            ? ` · ${h.supplierResponse.note}`
                            : ""}
                        </div>
                      ) : (
                        <Typography.Text type="secondary">
                          {t("sourcingDetail.negotiationPending")}
                        </Typography.Text>
                      )}
                    </div>
                  ),
                };
              })}
            />
          </div>
        </Space>
      ) : null}
    </Drawer>
  );
}
