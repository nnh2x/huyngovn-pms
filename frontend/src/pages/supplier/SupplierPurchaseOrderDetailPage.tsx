import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  App as AntApp,
  Button,
  Card,
  DatePicker,
  Descriptions,
  Form,
  Input,
  Result,
  Segmented,
  Space,
  Timeline,
  Typography,
} from "antd";
import type { TableColumnsType } from "antd";
import dayjs from "dayjs";
import { usePurchaseOrdersApi } from "../../api/purchase-orders";
import { StatusTag } from "../../components/layout/StatusTag";
import { confirmDialog } from "../../components/ui/ConfirmDialog";
import { EnterpriseTable } from "../../components/ui/EnterpriseTable";
import { ErrorState } from "../../components/ui/ErrorState";
import { LoadingSkeleton } from "../../components/ui/LoadingSkeleton";
import { PageHeader } from "../../components/ui/PageHeader";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n/LocaleProvider";
import type {
  PoConfirmationEvent,
  PurchaseOrderDetail,
  PurchaseOrderLine,
} from "../../types/purchase-order";
import { SupplierPoConfirmationAction } from "../../types/enums";
import { formatDate, formatMoney } from "../../utils/format";

const CONFIRM_ACTIONS: {
  id: SupplierPoConfirmationAction;
  label: string;
  description: string;
}[] = [
  {
    id: SupplierPoConfirmationAction.Acknowledge,
    label: "Acknowledge",
    description: "Confirm you can fulfill this PO as issued.",
  },
  {
    id: SupplierPoConfirmationAction.Reject,
    label: "Reject",
    description: "Decline the order (optional comment for buyer).",
  },
  {
    id: SupplierPoConfirmationAction.RequestDateChange,
    label: "Request date change",
    description: "Propose a different delivery date.",
  },
];

export function SupplierPurchaseOrderDetailPage() {
  const {
    getPurchaseOrder,
    listPoConfirmationEvents,
    submitSupplierPoConfirmation,
  } = usePurchaseOrdersApi();

  const { id } = useParams<{ id: string }>();
  const { session } = useAuth();
  const { t, locale } = useI18n();
  const { message: antdMessage } = AntApp.useApp();
  const [po, setPo] = useState<PurchaseOrderDetail | null>(null);
  const [events, setEvents] = useState<PoConfirmationEvent[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [action, setAction] = useState<SupplierPoConfirmationAction>(
    SupplierPoConfirmationAction.Acknowledge,
  );
  const [message, setMessage] = useState("");
  const [proposedDate, setProposedDate] = useState("");
  const [actionBusy, setActionBusy] = useState(false);

  const load = useCallback(async () => {
    if (!session?.token || !id) return;
    setLoading(true);
    setError(null);
    try {
      const [detail, timeline] = await Promise.all([
        getPurchaseOrder(id),
        listPoConfirmationEvents(id),
      ]);
      setPo(detail);
      setEvents(timeline);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Load failed");
      setPo(null);
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, [session?.token, id]);

  useEffect(() => {
    void load();
  }, [load]);

  const canConfirm =
    po?.status === "issued" && po.supplierConfirmationStatus === "pending";

  const lineColumns: TableColumnsType<PurchaseOrderLine> = useMemo(
    () => [
      { title: "#", dataIndex: "lineNumber", key: "lineNumber", width: 72 },
      {
        title: "Line total",
        key: "lineTotal",
        align: "right",
        render: (_, line) =>
          formatMoney(line.lineTotal, po?.currency ?? "VND", locale),
      },
    ],
    [po?.currency, locale],
  );

  async function submitConfirmation(): Promise<void> {
    if (!session?.token || !id || !canConfirm) return;
    if (
      action === SupplierPoConfirmationAction.RequestDateChange &&
      !proposedDate.trim()
    ) {
      setError("Proposed delivery date is required for a date change request.");
      return;
    }
    setActionBusy(true);
    setError(null);
    try {
      await submitSupplierPoConfirmation(id, {
        action,
        idempotencyKey: crypto.randomUUID(),
        message: message.trim() || undefined,
        proposedDeliveryDate:
          action === SupplierPoConfirmationAction.RequestDateChange
            ? proposedDate
            : undefined,
      });
      setMessage("");
      setProposedDate("");
      antdMessage.success(t("common.saved"));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Confirmation failed");
    } finally {
      setActionBusy(false);
    }
  }

  function handleConfirmClick(): void {
    if (action === SupplierPoConfirmationAction.Reject) {
      confirmDialog({
        title: t("supplier.po.confirmRejectTitle"),
        content: t("supplier.po.confirmRejectDesc"),
        okText: t("approvals.reject"),
        cancelText: t("common.cancel"),
        danger: true,
        onOk: () => submitConfirmation(),
      });
      return;
    }
    void submitConfirmation();
  }

  if (loading) {
    return (
      <LoadingSkeleton
        variant="detail"
        back={false}
        summaryItems={4}
        tableRows={4}
        tableColumns={5}
        sections={1}
      />
    );
  }

  if (error && !po) {
    return (
      <>
        <ErrorState
          message={error}
          onRetry={() => void load()}
          style={{ marginBottom: 16 }}
        />
        <Link to="/supplier/purchase-orders">
          <Button type="link">← Back</Button>
        </Link>
      </>
    );
  }

  if (!po) {
    return (
      <Result
        status="404"
        title="Not found"
        extra={
          <Link to="/supplier/purchase-orders">
            <Button type="primary">← Back</Button>
          </Link>
        }
      />
    );
  }

  const activeAction = CONFIRM_ACTIONS.find((a) => a.id === action);

  return (
    <div className="ws-list">
      <PageHeader
        kicker="Supplier / Fulfillment"
        title={po.documentNumber}
        description="Review lines and respond to buyer-issued purchase orders"
        actions={
          <Link to="/supplier/purchase-orders">
            <Button>All POs</Button>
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
        <Card title="Order summary" variant="borderless" size="small">
          <Descriptions column={{ xs: 1, sm: 2 }} size="small">
            <Descriptions.Item label="Status">
              <StatusTag status={po.status} />
            </Descriptions.Item>
            <Descriptions.Item label="Confirmation">
              <StatusTag status={po.supplierConfirmationStatus} />
            </Descriptions.Item>
            <Descriptions.Item label={t("common.total")}>
              {formatMoney(po.totalAmount, po.currency, locale)}
            </Descriptions.Item>
            <Descriptions.Item label={t("supplier.po.col.issued")}>
              {formatDate(po.issuedAt, locale, true)}
            </Descriptions.Item>
          </Descriptions>
        </Card>

        {canConfirm ? (
          <Card title="Supplier confirmation" variant="borderless">
            <Typography.Paragraph type="secondary">
              Choose how you respond before fulfillment and shipments can
              proceed.
            </Typography.Paragraph>
            <Segmented
              value={action}
              options={CONFIRM_ACTIONS.map((opt) => ({
                value: opt.id,
                label: opt.label,
                disabled: actionBusy,
              }))}
              onChange={(value) =>
                setAction(value as SupplierPoConfirmationAction)
              }
              style={{ marginBottom: 12 }}
            />
            {activeAction ? (
              <Typography.Paragraph type="secondary">
                {activeAction.description}
              </Typography.Paragraph>
            ) : null}
            <Form layout="vertical">
              {action === SupplierPoConfirmationAction.RequestDateChange ? (
                <Form.Item label="Proposed delivery date" required>
                  <DatePicker
                    style={{ width: "100%", maxWidth: 280 }}
                    value={proposedDate ? dayjs(proposedDate) : null}
                    onChange={(d) =>
                      setProposedDate(d ? d.format("YYYY-MM-DD") : "")
                    }
                    disabled={actionBusy}
                  />
                </Form.Item>
              ) : null}
              <Form.Item label="Comment (optional)">
                <Input.TextArea
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  disabled={actionBusy}
                  placeholder="Context for the buyer…"
                />
              </Form.Item>
              <Button
                type={
                  action === SupplierPoConfirmationAction.Reject
                    ? "default"
                    : "primary"
                }
                danger={action === SupplierPoConfirmationAction.Reject}
                loading={actionBusy}
                onClick={handleConfirmClick}
              >
                Submit response
              </Button>
            </Form>
          </Card>
        ) : (
          <Card title="Supplier confirmation" variant="borderless">
            <Typography.Text type="secondary">
              {po.status !== "issued"
                ? "Confirmation is available only after the buyer issues this PO."
                : "Your response is on record — no further action required here."}
            </Typography.Text>
          </Card>
        )}

        <Card title="Confirmation history" variant="borderless">
          {events.length === 0 ? (
            <Typography.Text type="secondary">
              No confirmation events yet.
            </Typography.Text>
          ) : (
            <Timeline
              items={events.map((ev) => ({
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
                      {formatDate(ev.createdAt, locale, true)}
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
      </Space>
    </div>
  );
}
