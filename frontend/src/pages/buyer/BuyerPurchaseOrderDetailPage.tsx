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
import { formatDate, formatMoney } from "../../utils/format";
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
      setError("Cancellation reason is required.");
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
      title: "Cancel this purchase order?",
      content: "This releases open budget commitment.",
      okText: "Cancel PO",
      okButtonProps: { danger: true },
      onOk: () => submitCancel(),
    });
  }

  async function submitBuyerResponse(): Promise<void> {
    if (!session?.token || !id || !needsBuyerResponse) return;
    const msg = respondMessage.trim();
    if (!msg) {
      setError(
        "A message is required when responding to a date change request.",
      );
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
          title: "Unit price",
          dataIndex: "unitPrice",
          align: "right",
          render: (v) => formatMoney(v, po?.currency ?? "VND", locale),
        },
        {
          title: "Tax",
          dataIndex: "taxAmount",
          align: "right",
          render: (v) => formatMoney(v, po?.currency ?? "VND", locale),
        },
        {
          title: "Line total",
          dataIndex: "lineTotal",
          align: "right",
          render: (v) => formatMoney(v, po?.currency ?? "VND", locale),
        },
      ],
      [po?.currency, locale],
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
        title="Could not load purchase order"
        subTitle={error}
        extra={
          <Link to="/buyer/purchase-orders">
            <Button type="primary">Back to list</Button>
          </Link>
        }
      />
    );
  }

  if (!po) {
    return (
      <Result
        status="404"
        title="Not found"
        extra={
          <Link to="/buyer/purchase-orders">
            <Button type="primary">Back to list</Button>
          </Link>
        }
      />
    );
  }

  const lastDateChange = [...confirmEvents]
    .reverse()
    .find((e) => e.eventType === "request_date_change");

  return (
    <div className="ws-list">
      <PageHeader
        kicker="Procurement / Buyer"
        title={po.documentNumber}
        description="Purchase order detail, fulfillment timeline, and revisions"
        actions={
          <Link to="/buyer/purchase-orders">
            <Button>All orders</Button>
          </Link>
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
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: 16,
          }}
        >
          <Card title="Order header" size="small" variant="borderless">
            <Descriptions column={{ xs: 1, md: 2 }} size="small">
              <Descriptions.Item label={t("po.source")}>
                {po.sourceType === "pr"
                  ? t("po.createFromPr")
                  : t("po.createFromRfq")}
              </Descriptions.Item>
              <Descriptions.Item label={t("po.poDate")}>
                {po.poDate ?? "—"}
              </Descriptions.Item>
              <Descriptions.Item label={t("po.poType")}>
                {po.poType ?? "—"}
              </Descriptions.Item>
              <Descriptions.Item label={t("po.sourceReference")}>
                {po.sourceType === "pr" && po.sourcePurchaseRequisitionId ? (
                  <Link
                    to={`/buyer/purchase-requisitions/${po.sourcePurchaseRequisitionId}`}
                  >
                    {po.sourcePurchaseRequisitionId}
                  </Link>
                ) : po.sourcingEventId ? (
                  <Link to={`/buyer/rfq/${po.sourcingEventId}`}>
                    {po.sourcingEventId}
                  </Link>
                ) : (
                  "—"
                )}
              </Descriptions.Item>
              {po.sourceType === "rfq" && po.awardId ? (
                <Descriptions.Item label={t("po.awardReference")}>
                  {po.awardId}
                </Descriptions.Item>
              ) : null}
              <Descriptions.Item label="Status">
                <StatusTag status={po.status} />
              </Descriptions.Item>
              <Descriptions.Item label="Approval">
                <StatusTag status={po.approvalStatus} />
              </Descriptions.Item>
              <Descriptions.Item label="Supplier ACK">
                <StatusTag status={po.supplierConfirmationStatus} />
              </Descriptions.Item>
              <Descriptions.Item label="Total">
                {formatMoney(po.totalAmount, po.currency, locale)}
              </Descriptions.Item>
              <Descriptions.Item label="Payment terms">
                {po.paymentTerms ?? "—"}
              </Descriptions.Item>
              {po.deliveryTermsSnapshot ? (
                <Descriptions.Item label={t("terms.deliveryTerm")} span={2}>
                  {po.deliveryTermsSnapshot.code} —{" "}
                  {po.deliveryTermsSnapshot.name} ·{" "}
                  {leadTimeSummary(po.deliveryTermsSnapshot)}
                </Descriptions.Item>
              ) : null}
            </Descriptions>
          </Card>
          <Card title="Change history" size="small" variant="borderless">
            {history && history.timeline.length > 0 ? (
              <Timeline
                items={history.timeline.map((ev, i) => ({
                  key: `${ev.kind}-${i}`,
                  children: (
                    <>
                      <Typography.Text strong>{ev.kind}</Typography.Text> —{" "}
                      {ev.summary}
                      <br />
                      <Typography.Text type="secondary">
                        {formatDate(ev.occurredAt, locale, true)}
                      </Typography.Text>
                    </>
                  ),
                }))}
              />
            ) : (
              <Typography.Text type="secondary">
                No timeline events yet.
              </Typography.Text>
            )}
          </Card>
        </div>

        {needsBuyerResponse ? (
          <Card title="Supplier date change request" variant="borderless">
            {lastDateChange ? (
              <Typography.Paragraph type="secondary">
                Supplier proposed delivery{" "}
                <strong>{lastDateChange.proposedDeliveryDate ?? "—"}</strong>
                {lastDateChange.message
                  ? ` — “${lastDateChange.message}”`
                  : null}
              </Typography.Paragraph>
            ) : (
              <Typography.Paragraph type="secondary">
                Supplier requested a delivery date change. Record your decision
                or counter-offer below (resets confirmation to pending).
              </Typography.Paragraph>
            )}
            <Form layout="vertical">
              <Form.Item label="Buyer response">
                <Input.TextArea
                  rows={3}
                  value={respondMessage}
                  onChange={(e) => setRespondMessage(e.target.value)}
                  disabled={respondBusy}
                  placeholder="Accept counter-date, reject, or ask supplier to re-ack…"
                />
              </Form.Item>
              <Button
                type="primary"
                loading={respondBusy}
                onClick={() => void submitBuyerResponse()}
              >
                Send response
              </Button>
            </Form>
          </Card>
        ) : null}

        <Card title="Supplier confirmation" variant="borderless">
          {confirmEvents.length === 0 ? (
            <Typography.Text type="secondary">
              No confirmation events yet.
            </Typography.Text>
          ) : (
            <Timeline
              items={confirmEvents.map((ev) => ({
                key: ev.id,
                children: (
                  <>
                    <Typography.Text strong>
                      {ev.eventType.replaceAll("_", " ")}
                    </Typography.Text>
                    {ev.proposedDeliveryDate ? (
                      <span> — proposed {ev.proposedDeliveryDate}</span>
                    ) : null}
                    {ev.message ? (
                      <Typography.Paragraph type="secondary">
                        {ev.message}
                      </Typography.Paragraph>
                    ) : null}
                    <Typography.Text type="secondary">
                      {new Date(ev.createdAt).toLocaleString()}
                    </Typography.Text>
                  </>
                ),
              }))}
            />
          )}
        </Card>

        <Card title="Line items" variant="borderless">
          <EnterpriseTable
            rowKey="id"
            pagination={false}
            columns={lineColumns}
            dataSource={po.lines}
          />
        </Card>

        <Collapse
          items={[
            {
              key: "sources",
              label: "Source document traceability",
              children: sourceDocuments ? (
                <Timeline
                  items={sourceDocuments.map((source) => ({
                    key: source.purchaseOrderLineId,
                    children: (
                      <Space direction="vertical" size={0}>
                        <Typography.Text strong>
                          {source.purchaseRequisitionId ? (
                            <Link
                              to={`/buyer/purchase-requisitions/${source.purchaseRequisitionId}`}
                            >
                              PR {source.purchaseRequisitionId.slice(0, 8)}
                            </Link>
                          ) : (
                            "PR"
                          )}{" "}
                          · line {source.purchaseRequisitionLineId}
                        </Typography.Text>
                        {source.sourcingEventLineId ? (
                          <Typography.Text type="secondary">
                            RFQ line {source.sourcingEventLineId} → Award{" "}
                            {source.awardLineId} → Quotation{" "}
                            {source.quotationId} / line {source.quotationLineId}
                          </Typography.Text>
                        ) : (
                          <Typography.Text type="secondary">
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
                          Qty {source.quantity ?? "—"} ·{" "}
                          {formatMoney(source.unitPrice, po.currency, locale)} +
                          shipping{" "}
                          {formatMoney(
                            source.shippingAmount,
                            po.currency,
                            locale,
                          )}{" "}
                          + tax{" "}
                          {formatMoney(source.taxAmount, po.currency, locale)}
                        </Typography.Text>
                      </Space>
                    ),
                  }))}
                />
              ) : (
                <Typography.Text type="secondary">
                  Expand to load source references.
                </Typography.Text>
              ),
            },
            {
              key: "schedules",
              label: "Delivery schedules",
              children: deliverySchedules ? (
                <Timeline
                  items={deliverySchedules.map((schedule) => ({
                    key: schedule.id,
                    children: (
                      <Space direction="vertical" size={0}>
                        <Typography.Text strong>
                          {schedule.deliveryLocationName ??
                            schedule.deliveryLocationId}
                        </Typography.Text>
                        <Typography.Text type="secondary">
                          {schedule.deliveryAddressSnapshot ?? "—"} · Qty{" "}
                          {schedule.scheduledQuantity} ·{" "}
                          {t("po.requiredDeliveryDate")}:{" "}
                          {schedule.requestedDeliveryDate ?? "—"} ·{" "}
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
              ) : (
                <Typography.Text type="secondary">
                  Expand to load delivery locations.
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

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: 16,
          }}
        >
          <Card title="Delivery shipments" size="small" variant="borderless">
            {shipments.length === 0 ? (
              <Typography.Text type="secondary">
                No shipments recorded.
              </Typography.Text>
            ) : (
              <Timeline
                items={shipments.map((s) => ({
                  key: s.id,
                  children: (
                    <Space direction="vertical" size={0}>
                      <StatusTag status={s.status} />
                      <span>{s.carrierName ?? "Carrier TBD"}</span>
                      <Typography.Text type="secondary">
                        {s.plannedShipDate
                          ? new Date(s.plannedShipDate).toLocaleDateString()
                          : "—"}
                      </Typography.Text>
                    </Space>
                  ),
                }))}
              />
            )}
          </Card>
          <Card title="Goods receipts" size="small" variant="borderless">
            {receipts.length === 0 ? (
              <Typography.Text type="secondary">
                No GRNs posted.
              </Typography.Text>
            ) : (
              <Timeline
                items={receipts.map((g) => ({
                  key: g.id,
                  children: (
                    <Space direction="vertical" size={0}>
                      <Typography.Text strong>
                        {g.documentNumber}
                      </Typography.Text>
                      <StatusTag status={g.status} />
                      <Typography.Text type="secondary">
                        {g.postedAt
                          ? new Date(g.postedAt).toLocaleString()
                          : "—"}
                      </Typography.Text>
                    </Space>
                  ),
                }))}
              />
            )}
          </Card>
        </div>

        {canCancelWholePo ? (
          <Card title="Cancel purchase order" variant="borderless">
            <Typography.Paragraph type="secondary">
              Whole-PO cancel is blocked when GRN is posted, invoices submitted,
              or payments posted.
            </Typography.Paragraph>
            <Form layout="vertical">
              <Form.Item label="Reason" required>
                <Input.TextArea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  rows={3}
                />
              </Form.Item>
              <Button danger loading={cancelBusy} onClick={confirmCancel}>
                Cancel PO
              </Button>
            </Form>
          </Card>
        ) : null}

        {po.status === "issued" ? (
          <Card title="Create draft GRN" variant="borderless">
            <Typography.Paragraph type="secondary">
              One accepted qty per PO line — adjust on GRN detail before
              posting.
            </Typography.Paragraph>
            <Form layout="vertical">
              <Form.Item label="Delivery location">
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
                Create draft GRN
              </Button>
            </Form>
          </Card>
        ) : null}
      </Space>
    </div>
  );
}
