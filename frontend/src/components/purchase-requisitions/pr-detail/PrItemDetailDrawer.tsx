import { useEffect, useState } from "react";
import {
  Descriptions,
  Drawer,
  Empty,
  Space,
  Spin,
  Table,
  Typography,
} from "antd";
import { Link } from "react-router-dom";
import { usePurchaseRequisitionsApi } from "../../../api/purchase-requisitions";
import { useI18n } from "../../../i18n/LocaleProvider";
import { StatusTag } from "../../layout/StatusTag";
import { ErrorState } from "../../ui/ErrorState";
import type {
  PrLineDetail,
  PrWorkspaceLine,
} from "../../../types/purchase-requisition";
import { formatDate, formatMoney, formatQuantity } from "../../../utils/format";

/**
 * Item detail drawer. Detail data (requirements, reservations, related
 * RFQs/POs, cancellation records) is fetched only when the drawer
 * opens — never on page load or tab switches.
 */
export function PrItemDetailDrawer({
  prId,
  line,
  currency,
  onClose,
}: {
  prId: string;
  line: PrWorkspaceLine | null;
  currency: string;
  onClose: () => void;
}) {
  const { getPrLineDetail } = usePurchaseRequisitionsApi();
  const { t, locale } = useI18n();
  const [detail, setDetail] = useState<PrLineDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!line) {
      setDetail(null);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    getPrLineDetail(prId, line.id)
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Load failed");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [prId, line, getPrLineDetail]);

  const item = detail?.item ?? line;
  const qty = (v: string | null | undefined) => formatQuantity(v, locale);
  const money = (v: string | null | undefined) =>
    formatMoney(v, currency, locale);

  return (
    <Drawer
      title={t("pr.ws.drawer.title")}
      width={680}
      open={line != null}
      onClose={onClose}
      destroyOnHidden
    >
      {error ? <ErrorState message={error} /> : null}
      {loading && !detail ? (
        <Spin style={{ display: "block", marginTop: 48 }} />
      ) : item ? (
        <Space direction="vertical" size={20} style={{ width: "100%" }}>
          <section>
            <Typography.Title level={5} style={{ marginTop: 0 }}>
              {t("pr.ws.drawer.itemInfo")}
            </Typography.Title>
            <Descriptions column={1} size="small">
              <Descriptions.Item label={t("pr.col.item")}>
                {[item.itemCode, item.itemName].filter(Boolean).join(" — ") ||
                  detail?.itemMaster?.name ||
                  item.description ||
                  "—"}
              </Descriptions.Item>
              {item.uomCode ? (
                <Descriptions.Item label={t("pr.ws.col.uom")}>
                  {item.uomCode}
                </Descriptions.Item>
              ) : null}
              {item.neededByDate ? (
                <Descriptions.Item label={t("sourcingDetail.col.neededBy")}>
                  {formatDate(item.neededByDate, locale)}
                </Descriptions.Item>
              ) : null}
              <Descriptions.Item label={t("pr.ws.col.lifecycle")}>
                <StatusTag
                  status={item.lifecycleStatus}
                  domain="pr"
                  size="compact"
                />
              </Descriptions.Item>
              <Descriptions.Item label={t("pr.ws.col.procurement")}>
                <StatusTag
                  status={item.procurementStatus}
                  domain="pr"
                  size="compact"
                />
              </Descriptions.Item>
            </Descriptions>
          </section>

          <section>
            <Typography.Title level={5}>
              {t("pr.ws.drawer.quantityBreakdown")}
            </Typography.Title>
            <Descriptions column={2} size="small">
              <Descriptions.Item label={t("pr.ws.col.originalQty")}>
                {qty(item.originalQuantity ?? item.quantity)}
              </Descriptions.Item>
              <Descriptions.Item label={t("pr.ws.col.cancelledQty")}>
                {qty(item.cancelledQuantityValue ?? item.cancelledQuantity)}
              </Descriptions.Item>
              <Descriptions.Item label={t("pr.ws.col.activeQty")}>
                {qty(item.activeQuantity)}
              </Descriptions.Item>
              <Descriptions.Item label={t("pr.ws.col.allocatedQty")}>
                {qty(item.allocatedQuantity)}
              </Descriptions.Item>
              <Descriptions.Item label={t("pr.ws.col.orderedQty")}>
                {qty(item.orderedQuantity)}
              </Descriptions.Item>
              <Descriptions.Item label={t("pr.ws.col.receivedQty")}>
                {qty(item.receivedQuantity)}
              </Descriptions.Item>
              <Descriptions.Item label={t("pr.ws.col.availableQty")}>
                {qty(item.availableQuantity)}
              </Descriptions.Item>
              <Descriptions.Item label={t("pr.col.unitPrice")}>
                {item.unitPrice ? money(String(item.unitPrice)) : "—"}
              </Descriptions.Item>
              <Descriptions.Item label={t("pr.ws.col.originalAmount")}>
                {money(item.originalAmount ?? item.amount)}
              </Descriptions.Item>
              <Descriptions.Item label={t("pr.ws.col.cancelledAmount")}>
                {money(item.cancelledAmount)}
              </Descriptions.Item>
              <Descriptions.Item label={t("pr.ws.col.activeAmount")}>
                {money(item.activeAmount)}
              </Descriptions.Item>
            </Descriptions>
          </section>

          {item.deliveryAllocations?.length ? (
            <section>
              <Typography.Title level={5}>
                {t("pr.ws.drawer.deliveryRequirements")}
              </Typography.Title>
              <Table
                size="small"
                pagination={false}
                rowKey="deliveryLocationId"
                dataSource={item.deliveryAllocations}
                columns={[
                  {
                    title: t("pr.field.deliveryPoint"),
                    key: "point",
                    render: (_, a) =>
                      [a.deliveryLocationCode, a.deliveryLocationName]
                        .filter(Boolean)
                        .join(" · ") || a.deliveryLocationId.slice(0, 8),
                  },
                  {
                    title: t("pr.col.qty"),
                    key: "quantity",
                    align: "right",
                    render: (_, a) => qty(a.quantity),
                  },
                ]}
              />
            </section>
          ) : null}

          {detail && detail.requirements.length > 0 ? (
            <section>
              <Typography.Title level={5}>
                {t("pr.ws.drawer.itemRequirements")}
              </Typography.Title>
              <Table
                size="small"
                pagination={false}
                rowKey="id"
                dataSource={detail.requirements}
                columns={[
                  {
                    title: t("pr.ws.drawer.requirementLevel"),
                    dataIndex: "requirementLevel",
                    key: "requirementLevel",
                    render: (v: string) => (
                      <StatusTag status={v} size="compact" />
                    ),
                  },
                  {
                    title: t("pr.ws.drawer.buyerInstructions"),
                    key: "instructions",
                    render: (_, r) => r.buyerInstructions ?? "—",
                  },
                ]}
              />
            </section>
          ) : null}

          {detail && detail.reservations.length > 0 ? (
            <section>
              <Typography.Title level={5}>
                {t("pr.ws.drawer.budgetAllocation")}
              </Typography.Title>
              <Table
                size="small"
                pagination={false}
                rowKey="id"
                dataSource={detail.reservations}
                columns={[
                  {
                    title: t("pr.ws.budget.col.reservationAmount"),
                    key: "amount",
                    align: "right",
                    render: (_, r) => money(r.amount),
                  },
                  {
                    title: t("pr.ws.budget.col.committed"),
                    key: "committed",
                    align: "right",
                    render: (_, r) => money(r.committedAmount),
                  },
                  {
                    title: t("common.status"),
                    key: "status",
                    render: (_, r) => (
                      <StatusTag
                        status={r.status}
                        domain="budget"
                        size="compact"
                      />
                    ),
                  },
                ]}
              />
            </section>
          ) : null}

          {detail && detail.relatedRfqs.length > 0 ? (
            <section>
              <Typography.Title level={5}>
                {t("pr.ws.drawer.relatedRfqs")}
              </Typography.Title>
              <Table
                size="small"
                pagination={false}
                rowKey="id"
                dataSource={detail.relatedRfqs}
                columns={[
                  {
                    title: t("pr.ws.related.col.document"),
                    key: "doc",
                    render: (_, r) => (
                      <Link to={r.href}>{r.documentNumber}</Link>
                    ),
                  },
                  {
                    title: t("common.status"),
                    key: "status",
                    render: (_, r) => (
                      <StatusTag status={r.status} size="compact" />
                    ),
                  },
                  {
                    title: t("pr.ws.related.col.allocatedQty"),
                    key: "qty",
                    align: "right",
                    render: (_, r) => qty(r.allocatedQuantity),
                  },
                  {
                    title: t("pr.ws.related.col.amount"),
                    key: "amount",
                    align: "right",
                    render: (_, r) => money(r.allocatedAmount),
                  },
                ]}
              />
            </section>
          ) : null}

          {detail && detail.relatedPos.length > 0 ? (
            <section>
              <Typography.Title level={5}>
                {t("pr.ws.drawer.relatedPos")}
              </Typography.Title>
              <Table
                size="small"
                pagination={false}
                rowKey="id"
                dataSource={detail.relatedPos}
                columns={[
                  {
                    title: t("pr.ws.related.col.document"),
                    key: "doc",
                    render: (_, r) => (
                      <Link to={r.href}>
                        {r.documentNumber ?? r.id.slice(0, 8)}
                      </Link>
                    ),
                  },
                  {
                    title: t("common.status"),
                    key: "status",
                    render: (_, r) => (
                      <StatusTag status={r.status} size="compact" />
                    ),
                  },
                  {
                    title: t("pr.ws.col.orderedQty"),
                    key: "qty",
                    align: "right",
                    render: (_, r) => qty(r.quantity),
                  },
                  {
                    title: t("pr.ws.related.col.amount"),
                    key: "amount",
                    align: "right",
                    render: (_, r) => money(r.amount),
                  },
                ]}
              />
            </section>
          ) : null}

          {detail && detail.cancellationRecords.length > 0 ? (
            <section>
              <Typography.Title level={5}>
                {t("pr.ws.drawer.cancellationRecords")}
              </Typography.Title>
              <Table
                size="small"
                pagination={false}
                rowKey="id"
                dataSource={detail.cancellationRecords}
                columns={[
                  {
                    title: t("pr.ws.activity.eventType"),
                    key: "action",
                    render: (_, r) =>
                      r.action.replace("purchase_requisition.", ""),
                  },
                  {
                    title: t("pr.ws.activity.eventTime"),
                    key: "time",
                    render: (_, r) => formatDate(r.createdAt, locale, true),
                  },
                ]}
              />
            </section>
          ) : null}

          {!loading && !detail ? (
            <Empty description={t("common.empty")} />
          ) : null}
        </Space>
      ) : null}
    </Drawer>
  );
}
