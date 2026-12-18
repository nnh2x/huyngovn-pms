import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  App as AntApp,
  Button,
  Card,
  Collapse,
  Descriptions,
  Form,
  Input,
  Modal,
  Result,
  Select,
  Space,
  Table,
  Timeline,
  Typography,
} from "antd";
import type { TableColumnsType } from "antd";
import { useDeliveryLocationsApi } from "../../api/delivery-locations";
import { usePurchaseOrdersApi } from "../../api/purchase-orders";
import { StatusTag } from "../../components/layout/StatusTag";
import { ApprovalProgress } from "../../components/ApprovalProgress";
import { EnterpriseTable } from "../../components/ui/EnterpriseTable";
import { ErrorState } from "../../components/ui/ErrorState";
import { LoadingSkeleton } from "../../components/ui/LoadingSkeleton";
import { PageHeader } from "../../components/ui/PageHeader";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n/LocaleProvider";
import type {
  DeliveryShipment,
  GoodsReceipt,
  PoChangeHistory,
  PoConfirmationEvent,
  PurchaseOrderDetail,
} from "../../types/purchase-order";
import type {
  PurchaseOrderDeliverySchedule,
  PurchaseOrderSourceDocument,
} from "../../api/purchase-orders";
import { formatDate, formatMoney, formatQuantity } from "../../utils/format";
import { leadTimeSummary } from "../../types/procurement-terms";

export function BuyerPurchaseOrderDetailPage() {
  const {
    getPurchaseOrder,
    getPoChangeHistory,
    getPoSourceDocuments,
    getPoDeliverySchedules,
    listPoDeliveryShipments,
    listPoGoodsReceipts,
    listPoConfirmationEvents,
    submitBuyerPoConfirmationRespond,
    cancelPurchaseOrder,
    createPoGoodsReceipt,
  } = usePurchaseOrdersApi();
  const { listActiveDeliveryLocations } = useDeliveryLocationsApi();

  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { session } = useAuth();
  const { t, locale } = useI18n();
  const { message } = AntApp.useApp();
  const [po, setPo] = useState<PurchaseOrderDetail | null>(null);
  const [history, setHistory] = useState<PoChangeHistory | null>(null);
  const [confirmEvents, setConfirmEvents] = useState<PoConfirmationEvent[]>([]);
  const [shipments, setShipments] = useState<DeliveryShipment[]>([]);
  const [receipts, setReceipts] = useState<GoodsReceipt[]>([]);
  const [sourceDocuments, setSourceDocuments] = useState<
    PurchaseOrderSourceDocument[] | null
  >(null);
  const [deliverySchedules, setDeliverySchedules] = useState<
    PurchaseOrderDeliverySchedule[] | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [respondMessage, setRespondMessage] = useState("");
  const [respondBusy, setRespondBusy] = useState(false);
  const [locationId, setLocationId] = useState("");
  const [locations, setLocations] = useState<{ id: string; name: string }[]>(
    [],
  );
  const [grnBusy, setGrnBusy] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelBusy, setCancelBusy] = useState(false);

  const load = useCallback(async () => {
    if (!session?.token || !id) return;
    setLoading(true);
    setError(null);
    try {
      const [order, ch, events, ship, grn] = await Promise.all([
        getPurchaseOrder(id),
        getPoChangeHistory(id).catch(() => null),
        listPoConfirmationEvents(id).catch(() => []),
        listPoDeliveryShipments(id).catch(() => []),
        listPoGoodsReceipts(id).catch(() => []),
      ]);
      setPo(order);
      setHistory(ch);
      setConfirmEvents(events);
      setShipments(ship);
      setReceipts(grn);
      const locs = await listActiveDeliveryLocations().catch(() => []);
      setLocations(locs);
      if (locs[0]) setLocationId((prev) => prev || locs[0]!.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Load failed");
      setPo(null);
    } finally {
      setLoading(false);
    }
  }, [session?.token, id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function createDraftGrn(): Promise<void> {
    if (!session?.token || !id || !po || !locationId) return;
    setGrnBusy(true);
    setError(null);
    try {
      const created = await createPoGoodsReceipt(id, {
        idempotencyKey: crypto.randomUUID(),
        deliveryLocationId: locationId,
        lines: po.lines.map((line) => ({
          purchaseOrderLineId: line.id,
          quantityAccepted: "1.0000",
          quantityRejected: "0.0000",
        })),
      });
      navigate(`/buyer/goods-receipts/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "GRN create failed");
      setGrnBusy(false);
    }
  }

  const needsBuyerResponse =
    po?.supplierConfirmationStatus === "change_requested";

  const canCancelWholePo =
    po &&
    po.status !== "cancelled" &&
    (po.status === "issued" || po.status === "approved");

  async function submitCancel(): Promise<void> {
    if (!session?.token || !id || !canCancelWholePo) return;
    const reason = cancelReason.trim();
    if (!reason) {
      setError(t("po.detailCancelNeedReason"));
      return;
    }
    setCancelBusy(true);
    setError(null);
    try {
      await cancelPurchaseOrder(id, {
        idempotencyKey: crypto.randomUUID(),
        reason,
      });
      setCancelReason("");
      message.success(t("common.saved"));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cancel failed");
    } finally {
      setCancelBusy(false);
    }
  }

  function confirmCancel(): void {
    Modal.confirm({
      centered: true,
      title: t("po.detailCancelConfirmTitle"),
      content: t("po.detailCancelConfirmBody"),
      okText: t("po.detailCancelAction"),
      okButtonProps: { danger: true },
      onOk: () => submitCancel(),
    });
  }

  async function submitBuyerResponse(): Promise<void> {
    if (!session?.token || !id || !needsBuyerResponse) return;
    const msg = respondMessage.trim();
    if (!msg) {
      setError(t("po.detailRespondNeedMsg"));
      return;
    }
    setRespondBusy(true);
    setError(null);
    try {
      await submitBuyerPoConfirmationRespond(id, {
        idempotencyKey: crypto.randomUUID(),
        message: msg,
      });
      setRespondMessage("");
      message.success(t("common.saved"));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Response failed");
    } finally {
      setRespondBusy(false);
    }
  }

  const lineColumns: TableColumnsType<PurchaseOrderDetail["lines"][number]> =
    useMemo(
      () => [
        { title: "#", dataIndex: "lineNumber", width: 56 },
        {
          title: t("po.detailItem"),
          key: "item",
          render: (_v, row) => (
            <Space direction="vertical" size={0}>
              <Typography.Text strong>{row.itemName ?? "—"}</Typography.Text>
              {row.itemCode ? (
                <Typography.Text type="secondary">
                  {row.itemCode}
                </Typography.Text>
              ) : null}
              {row.prNumber ? (
                <Typography.Text type="secondary">
                  {row.prNumber}
                  {row.prLineNumber != null
                    ? ` · ${t("po.detailLine")} ${row.prLineNumber}`
                    : ""}
                </Typography.Text>
              ) : null}
            </Space>
          ),
        },
        {
          title: t("po.detailQty"),
          key: "quantity",
          align: "right",
          render: (_v, row) =>
            row.quantity == null
              ? "—"
              : `${formatQuantity(row.quantity, locale)}${row.uom ? ` ${row.uom}` : ""}`,
        },
        {
          title: t("po.detailUnitPrice"),
          dataIndex: "unitPrice",
          align: "right",
          render: (v) => formatMoney(v, po?.currency ?? "VND", locale),
        },
        {
          title: t("po.detailTax"),
          dataIndex: "taxAmount",
          align: "right",
          render: (v) => formatMoney(v, po?.currency ?? "VND", locale),
        },
        {
          title: t("po.detailShipping"),
          dataIndex: "shippingAmount",
          align: "right",
          render: (v) => formatMoney(v, po?.currency ?? "VND", locale),
        },
        {
          title: t("po.detailLineTotal"),
          dataIndex: "lineTotal",
          align: "right",
          render: (v) => (
            <Typography.Text strong>
              {formatMoney(v, po?.currency ?? "VND", locale)}
            </Typography.Text>
          ),
        },
      ],
      [po?.currency, locale, t],
    );

  if (loading)
    return (
      <LoadingSkeleton
        variant="detail"
        back={false}
        summaryItems={6}
        tableRows={5}
        tableColumns={6}
        sections={2}
      />
    );

  if (error && !po) {
    return (
      <Result
        status="error"
        title={t("po.detailLoadFailed")}
        subTitle={error}
        extra={
          <Link to="/buyer/purchase-orders">
            <Button type="primary">{t("po.backToList")}</Button>
          </Link>
        }
      />
    );
  }

  if (!po) {
    return (
      <Result
        status="404"
        title={t("po.detailNotFound")}
        extra={
          <Link to="/buyer/purchase-orders">
            <Button type="primary">{t("po.backToList")}</Button>
          </Link>
        }
      />
    );
  }

  const lastDateChange = [...confirmEvents]
    .reverse()
    .find((e) => e.eventType === "request_date_change");

  const sumMoney = (values: string[]) =>
    values.reduce((sum, v) => sum + (Number(v) || 0), 0).toFixed(2);
  const taxTotal = sumMoney(po.lines.map((line) => line.taxAmount));
  const shippingTotal = sumMoney(
    po.lines.map((line) => line.shippingAmount),
  );

  const paymentTermsText =
    po.paymentTerms ??
    (po.paymentTermsSnapshot
      ? `${po.paymentTermsSnapshot.code} — ${po.paymentTermsSnapshot.name}`
      : null);

  const sourceLink =
    po.sourceType === "pr" && po.sourcePurchaseRequisitionId ? (
      <Link to={`/buyer/purchase-requisitions/${po.sourcePurchaseRequisitionId}`}>
        {po.sourceDocumentNumber ?? t("po.createFromPr")}
      </Link>
    ) : po.sourcingEventId ? (
      <Link to={`/buyer/rfq/${po.sourcingEventId}`}>
        {po.sourceDocumentNumber ?? t("po.createFromRfq")}
      </Link>
    ) : null;

  const lineById = new Map(po.lines.map((line) => [line.id, line]));

  // One merged timeline: supplier confirmations + order change history,
  // newest first. Rendered only when there is something to show.
  const timelineItems = [
    ...confirmEvents.map((ev) => ({
      at: ev.createdAt,
      node: (
        <Space direction="vertical" size={0} key={ev.id}>
          <span>
            <Typography.Text strong>
              {ev.eventType === "buyer_response"
                ? t("po.detailBuyerResponse")
                : ev.eventType === "request_date_change"
                  ? t("po.detailRespondTitle")
                  : ev.eventType.replaceAll("_", " ")}
            </Typography.Text>
            {ev.proposedDeliveryDate ? (
              <span>
                {" "}
                — {t("po.detailProposedDelivery")}{" "}
                <strong>{formatDate(ev.proposedDeliveryDate, locale)}</strong>
              </span>
            ) : null}
          </span>
          {ev.message ? (
            <Typography.Text type="secondary">“{ev.message}”</Typography.Text>
          ) : null}
          <Typography.Text type="secondary">
            {formatDate(ev.createdAt, locale, true)}
          </Typography.Text>
        </Space>
      ),
    })),
    ...(history?.timeline ?? []).map((ev, i) => ({
      at: ev.occurredAt,
      node: (
        <Space direction="vertical" size={0} key={`history-${i}`}>
          <Typography.Text>{ev.summary}</Typography.Text>
          <Typography.Text type="secondary">
            {formatDate(ev.occurredAt, locale, true)}
          </Typography.Text>
        </Space>
      ),
    })),
  ]
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .map((item) => ({ children: item.node }));

  return (
    <div className="ws-list">
      <PageHeader
        kicker="Procurement / Buyer"
        title={po.documentNumber}
        description={t("po.detailHeaderDesc")
          .replace("{supplier}", po.supplierName ?? "—")
          .replace("{date}", formatDate(po.poDate, locale))}
        actions={
          <Space>
            <StatusTag status={po.status} domain="purchaseOrder" size="large" />
            <Link to="/buyer/purchase-orders">
              <Button>{t("po.backToList")}</Button>
            </Link>
          </Space>
        }
      />

      {error ? (
        <ErrorState
          message={error}
          onRetry={() => void load()}
          style={{ marginBottom: 16 }}
        />
      ) : null}

      <Space direction="vertical" size="middle" style={{ width: "100%" }}>
        <ApprovalProgress documentType="purchase_order" documentId={po.id} />
        <Card title={t("po.detailInfo")} variant="borderless">
          <Descriptions
            column={{ xs: 1, sm: 2, lg: 3 }}
            size="small"
          >
            <Descriptions.Item label={t("po.col.supplier")}>
              <Typography.Text strong>
                {po.supplierName ?? "—"}
              </Typography.Text>
            </Descriptions.Item>
            <Descriptions.Item label={t("po.col.status")}>
              <StatusTag status={po.status} domain="purchaseOrder" />
            </Descriptions.Item>
            <Descriptions.Item label={t("po.col.total")}>
              <Typography.Text strong>
                {formatMoney(po.totalAmount, po.currency, locale)}
              </Typography.Text>
            </Descriptions.Item>
            <Descriptions.Item label={t("po.poDate")}>
              {formatDate(po.poDate, locale)}
            </Descriptions.Item>
            {po.issuedAt ? (
              <Descriptions.Item label={t("po.detailIssuedDate")}>
                {formatDate(po.issuedAt, locale)}
              </Descriptions.Item>
            ) : null}
            <Descriptions.Item label={t("po.poType")}>
              {po.poType ?? "—"}
            </Descriptions.Item>
            <Descriptions.Item label={t("po.source")}>
              <Space direction="vertical" size={0}>
                <span>
                  {po.sourceType === "pr"
                    ? t("po.createFromPr")
                    : t("po.createFromRfq")}
                </span>
                {sourceLink}
              </Space>
            </Descriptions.Item>
            <Descriptions.Item label={t("po.col.ack")}>
              <StatusTag
                status={po.supplierConfirmationStatus}
                domain="purchaseOrder"
              />
            </Descriptions.Item>
            <Descriptions.Item label={t("pr.ws.approval")}>
              <StatusTag status={po.approvalStatus} domain="approval" />
            </Descriptions.Item>
            {po.sourceType === "rfq" && (po.awardNumber ?? po.awardId) ? (
              <Descriptions.Item label={t("po.awardReference")}>
                {po.awardNumber ?? "—"}
              </Descriptions.Item>
            ) : null}
            <Descriptions.Item label={t("po.paymentTerms")}>
              {paymentTermsText ?? "—"}
            </Descriptions.Item>
            {po.deliveryTermsSnapshot ? (
              <Descriptions.Item label={t("terms.deliveryTerm")}>
                {po.deliveryTermsSnapshot.code} —{" "}
                {po.deliveryTermsSnapshot.name} ·{" "}
                {leadTimeSummary(po.deliveryTermsSnapshot)}
              </Descriptions.Item>
            ) : null}
          </Descriptions>
        </Card>

        {needsBuyerResponse ? (
          <Card title={t("po.detailRespondTitle")} variant="borderless">
            {lastDateChange ? (
              <Typography.Paragraph type="secondary">
                {t("po.detailProposedDelivery")}{" "}
                <strong>
                  {formatDate(lastDateChange.proposedDeliveryDate, locale)}
                </strong>
                {lastDateChange.message
                  ? ` — “${lastDateChange.message}”`
                  : null}
              </Typography.Paragraph>
            ) : (
              <Typography.Paragraph type="secondary">
                {t("po.detailRespondTitle")}
              </Typography.Paragraph>
            )}
            <Form layout="vertical">
              <Form.Item label={t("po.detailRespondLabel")}>
                <Input.TextArea
                  rows={3}
                  value={respondMessage}
                  onChange={(e) => setRespondMessage(e.target.value)}
                  disabled={respondBusy}
                  placeholder={t("po.detailRespondPh")}
                />
              </Form.Item>
              <Button
                type="primary"
                loading={respondBusy}
                onClick={() => void submitBuyerResponse()}
              >
                {t("po.detailRespondAction")}
              </Button>
            </Form>
          </Card>
        ) : null}

        <Card title={t("po.detailLines")} variant="borderless">
          <EnterpriseTable
            rowKey="id"
            pagination={false}
            columns={lineColumns}
            dataSource={po.lines}
            summary={() => (
              <Table.Summary fixed>
                <Table.Summary.Row>
                  <Table.Summary.Cell index={0} colSpan={4} align="right">
                    {t("po.detailTaxTotal")}
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={4} align="right">
                    {formatMoney(taxTotal, po.currency, locale)}
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={5} />
                  <Table.Summary.Cell index={6} />
                </Table.Summary.Row>
                <Table.Summary.Row>
                  <Table.Summary.Cell index={0} colSpan={5} align="right">
                    {t("po.detailShippingTotal")}
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={5} align="right">
                    {formatMoney(shippingTotal, po.currency, locale)}
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={6} />
                </Table.Summary.Row>
                <Table.Summary.Row>
                  <Table.Summary.Cell index={0} colSpan={6} align="right">
                    <Typography.Text strong>
                      {t("po.detailGrandTotal")}
                    </Typography.Text>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={6} align="right">
                    <Typography.Text strong>
                      {formatMoney(po.totalAmount, po.currency, locale)}
                    </Typography.Text>
                  </Table.Summary.Cell>
                </Table.Summary.Row>
              </Table.Summary>
            )}
          />
        </Card>

        <Collapse
          items={[
            {
              key: "sources",
              label: t("po.detailSourceDocs"),
              children: sourceDocuments ? (
                sourceDocuments.length === 0 ? (
                  <Typography.Text type="secondary">
                    {t("common.empty")}
                  </Typography.Text>
                ) : (
                <Timeline
                  items={sourceDocuments.map((source) => {
                    const poLine = lineById.get(source.purchaseOrderLineId);
                    const itemLabel =
                      source.itemName ?? poLine?.itemName ?? null;
                    const prRef = source.prNumber ? (
                      source.purchaseRequisitionId ? (
                        <Link
                          to={`/buyer/purchase-requisitions/${source.purchaseRequisitionId}`}
                        >
                          {source.prNumber}
                        </Link>
                      ) : (
                        source.prNumber
                      )
                    ) : null;
                    const rfqRef = source.rfqNumber ? (
                      po.sourcingEventId ? (
                        <Link to={`/buyer/rfq/${po.sourcingEventId}`}>
                          {source.rfqNumber}
                        </Link>
                      ) : (
                        source.rfqNumber
                      )
                    ) : null;
                    return {
                    key: source.purchaseOrderLineId,
                    children: (
                      <Space direction="vertical" size={0}>
                        <Typography.Text strong>
                          {t("po.detailLine")}{" "}
                          {poLine?.lineNumber ?? "—"}
                          {itemLabel ? ` — ${itemLabel}` : ""}
                        </Typography.Text>
                        {source.sourcingEventLineId ? (
                          <Typography.Text type="secondary">
                            {prRef}
                            {source.prLineNumber != null
                              ? ` · ${t("po.detailLine")} ${source.prLineNumber}`
                              : ""}{" "}
                            → {rfqRef ?? "RFQ"} → {t("po.detailAward")}
                            {source.awardNumber
                              ? ` ${source.awardNumber}`
                              : ""}{" "}
                            → {t("po.detailQuotation")}
                            {source.quotationNumber
                              ? ` ${source.quotationNumber}`
                              : ""}
                          </Typography.Text>
                        ) : (
                          <Typography.Text type="secondary">
                            {source.prNumber ? (
                              <>
                                {prRef}
                                {source.prLineNumber != null
                                  ? ` · ${t("po.detailLine")} ${source.prLineNumber}`
                                  : ""}{" "}
                                ·{" "}
                              </>
                            ) : null}
                            {t("po.directPurchase")} ·{" "}
                            {t("po.prEstimatedPrice")}:{" "}
                            {source.estimatedUnitPrice
                              ? formatMoney(
                                  source.estimatedUnitPrice,
                                  po.currency,
                                  locale,
                                )
                              : "—"}{" "}
                            · {t("po.actualPrice")}:{" "}
                            {formatMoney(source.unitPrice, po.currency, locale)}{" "}
                            · {t("po.priceVariance")}:{" "}
                            {source.priceVariance
                              ? formatMoney(
                                  source.priceVariance,
                                  po.currency,
                                  locale,
                                )
                              : "—"}
                          </Typography.Text>
                        )}
                        <Typography.Text type="secondary">
                          {t("po.detailQty")}:{" "}
                          {formatQuantity(source.quantity, locale)}
                          {source.uom ?? poLine?.uom
                            ? ` ${source.uom ?? poLine?.uom}`
                            : ""}{" "}
                          · {t("po.detailUnitPrice")}:{" "}
                          {formatMoney(source.unitPrice, po.currency, locale)}{" "}
                          · {t("po.detailShipping")}:{" "}
                          {formatMoney(
                            source.shippingAmount,
                            po.currency,
                            locale,
                          )}{" "}
                          · {t("po.detailTax")}:{" "}
                          {formatMoney(source.taxAmount, po.currency, locale)}
                        </Typography.Text>
                      </Space>
                    ),
                    };
                  })}
                />
                )
              ) : (
                <Typography.Text type="secondary">
                  {t("po.detailExpandHint")}
                </Typography.Text>
              ),
            },
            {
              key: "schedules",
              label: t("po.detailSchedules"),
              children: deliverySchedules ? (
                deliverySchedules.length === 0 ? (
                  <Typography.Text type="secondary">
                    {t("common.empty")}
                  </Typography.Text>
                ) : (
                <Timeline
                  items={deliverySchedules.map((schedule) => ({
                    key: schedule.id,
                    children: (
                      <Space direction="vertical" size={0}>
                        <Typography.Text strong>
                          {schedule.deliveryLocationName ??
                            t("po.deliveryLocation")}
                        </Typography.Text>
                        <Typography.Text type="secondary">
                          {schedule.deliveryAddressSnapshot ?? "—"} ·{" "}
                          {t("po.detailQty")}:{" "}
                          {formatQuantity(
                            schedule.scheduledQuantity,
                            locale,
                          )}{" "}
                          · {t("po.requiredDeliveryDate")}:{" "}
                          {formatDate(
                            schedule.requestedDeliveryDate,
                            locale,
                          )}{" "}
                          · {t("po.detailShipping")}:{" "}
                          {formatMoney(
                            schedule.shippingAmount,
                            po.currency,
                            locale,
                          )}
                        </Typography.Text>
                      </Space>
                    ),
                  }))}
                />
                )
              ) : (
                <Typography.Text type="secondary">
                  {t("po.detailExpandHint")}
                </Typography.Text>
              ),
            },
          ]}
          onChange={(key) => {
            const active = Array.isArray(key) ? key : [key];
            if (active.includes("sources") && sourceDocuments === null && id)
              void getPoSourceDocuments(id)
                .then(setSourceDocuments)
                .catch(() => setSourceDocuments([]));
            if (
              active.includes("schedules") &&
              deliverySchedules === null &&
              id
            )
              void getPoDeliverySchedules(id)
                .then(setDeliverySchedules)
                .catch(() => setDeliverySchedules([]));
          }}
        />

        <Card title={t("po.detailFulfillment")} variant="borderless">
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
              gap: 24,
            }}
          >
            <div>
              <Typography.Title level={5} style={{ marginTop: 0 }}>
                {t("po.detailShipments")}
              </Typography.Title>
              {shipments.length === 0 ? (
                <Typography.Text type="secondary">
                  {t("po.detailNoShipments")}
                </Typography.Text>
              ) : (
                <Timeline
                  items={shipments.map((s) => ({
                    key: s.id,
                    children: (
                      <Space direction="vertical" size={0}>
                        <Space size="small">
                          <StatusTag status={s.status} />
                          <span>
                            {s.carrierName ?? t("po.detailCarrierTbd")}
                          </span>
                        </Space>
                        <Typography.Text type="secondary">
                          {t("po.detailPlannedShip")}:{" "}
                          {formatDate(s.plannedShipDate, locale)}
                        </Typography.Text>
                      </Space>
                    ),
                  }))}
                />
              )}
            </div>
            <div>
              <Typography.Title level={5} style={{ marginTop: 0 }}>
                {t("po.detailReceipts")}
              </Typography.Title>
              {receipts.length === 0 ? (
                <Typography.Text type="secondary">
                  {t("po.detailNoReceipts")}
                </Typography.Text>
              ) : (
                <Timeline
                  items={receipts.map((g) => ({
                    key: g.id,
                    children: (
                      <Space direction="vertical" size={0}>
                        <Typography.Text strong>
                          <Link to={`/buyer/goods-receipts/${g.id}`}>
                            {g.documentNumber}
                          </Link>
                        </Typography.Text>
                        <StatusTag status={g.status} />
                        {g.postedAt ? (
                          <Typography.Text type="secondary">
                            {t("po.detailPostedAt")}:{" "}
                            {formatDate(g.postedAt, locale, true)}
                          </Typography.Text>
                        ) : null}
                      </Space>
                    ),
                  }))}
                />
              )}
            </div>
          </div>
        </Card>

        {timelineItems.length > 0 ? (
          <Card title={t("po.detailTimeline")} variant="borderless">
            <Timeline items={timelineItems} />
          </Card>
        ) : null}

        {canCancelWholePo ? (
          <Card title={t("po.detailCancelTitle")} variant="borderless">
            <Typography.Paragraph type="secondary">
              {t("po.detailCancelNote")}
            </Typography.Paragraph>
            <Form layout="vertical">
              <Form.Item label={t("po.detailCancelReason")} required>
                <Input.TextArea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  rows={3}
                />
              </Form.Item>
              <Button danger loading={cancelBusy} onClick={confirmCancel}>
                {t("po.detailCancelAction")}
              </Button>
            </Form>
          </Card>
        ) : null}

        {po.status === "issued" ? (
          <Card title={t("po.detailGrnTitle")} variant="borderless">
            <Typography.Paragraph type="secondary">
              {t("po.detailGrnNote")}
            </Typography.Paragraph>
            <Form layout="vertical">
              <Form.Item label={t("po.deliveryLocation")}>
                <Select
                  value={locationId || undefined}
                  onChange={setLocationId}
                  options={locations.map((loc) => ({
                    value: loc.id,
                    label: loc.name,
                  }))}
                  style={{ maxWidth: 400 }}
                />
              </Form.Item>
              <Button
                type="primary"
                loading={grnBusy}
                disabled={!locationId || po.lines.length === 0}
                onClick={() => void createDraftGrn()}
              >
                {t("po.detailGrnAction")}
              </Button>
            </Form>
          </Card>
        ) : null}
      </Space>
    </div>
  );
}
