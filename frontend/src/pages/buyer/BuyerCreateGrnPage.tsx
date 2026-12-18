import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  App as AntApp,
  Button,
  Card,
  Form,
  Result,
  Select,
  Typography,
} from "antd";
import { useDeliveryLocationsApi } from "../../api/delivery-locations";
import { usePurchaseOrdersApi } from "../../api/purchase-orders";
import { ErrorState } from "../../components/ui/ErrorState";
import { LoadingSkeleton } from "../../components/ui/LoadingSkeleton";
import { PageHeader } from "../../components/ui/PageHeader";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n/LocaleProvider";
import type { PurchaseOrderListItem } from "../../types/purchase-order";
import { formatMoney } from "../../utils/format";

export function BuyerCreateGrnPage() {
  const { listActiveDeliveryLocations } = useDeliveryLocationsApi();
  const { listPurchaseOrders, getPurchaseOrder, createPoGoodsReceipt } =
    usePurchaseOrdersApi();

  const { session } = useAuth();
  const { t, locale } = useI18n();
  const { message } = AntApp.useApp();
  const navigate = useNavigate();
  const [issuedPos, setIssuedPos] = useState<PurchaseOrderListItem[]>([]);
  const [poId, setPoId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [locations, setLocations] = useState<{ id: string; name: string }[]>(
    [],
  );
  const [previewLines, setPreviewLines] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    try {
      const [poRes, locs] = await Promise.all([
        listPurchaseOrders({ page: 1, limit: 100 }),
        listActiveDeliveryLocations(),
      ]);
      const issued = poRes.data.filter((p) => p.status === "issued");
      setIssuedPos(issued);
      if (issued[0]) setPoId(issued[0].id);
      setLocations(locs);
      if (locs[0]) setLocationId(locs[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [session?.token]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!session?.token || !poId) return;
    void (async () => {
      try {
        const po = await getPurchaseOrder(poId);
        setPreviewLines(po.lines.length);
      } catch {
        setPreviewLines(0);
      }
    })();
  }, [session?.token, poId]);

  async function onSubmit(): Promise<void> {
    if (!session?.token || !poId || !locationId) return;
    setBusy(true);
    setError(null);
    try {
      const po = await getPurchaseOrder(poId);
      const created = await createPoGoodsReceipt(poId, {
        idempotencyKey: crypto.randomUUID(),
        deliveryLocationId: locationId,
        lines: po.lines.map((line) => ({
          purchaseOrderLineId: line.id,
          quantityAccepted: "1.0000",
          quantityRejected: "0.0000",
        })),
      });
      message.success(t("common.createdSuccess"));
      void navigate(`/buyer/goods-receipts/${created.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create GRN failed");
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <LoadingSkeleton
        variant="form"
        formFields={2}
        formColumns={1}
        showActions
      />
    );
  }

  return (
    <div className="ws-form">
      <PageHeader
        kicker={t("kicker.fulfillment")}
        title={t("grn.newTitle")}
        description={t("grn.newDesc")}
        actions={
          <Link to="/buyer/goods-receipts">
            <Button>All GRNs</Button>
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

      {issuedPos.length === 0 ? (
        <Result
          status="info"
          title="No issued purchase orders"
          subTitle="Issue a purchase order first, or open an existing PO detail to create a GRN there."
          extra={
            <Link to="/buyer/purchase-orders">
              <Button type="primary">Purchase orders</Button>
            </Link>
          }
        />
      ) : (
        <Card variant="borderless">
          <Form layout="vertical" onFinish={() => void onSubmit()}>
            <Form.Item label="Purchase order" required>
              <Select
                value={poId || undefined}
                onChange={setPoId}
                options={issuedPos.map((po) => ({
                  value: po.id,
                  label: `${po.documentNumber} · ${formatMoney(po.totalAmount, po.currency, locale)}`,
                }))}
                style={{ width: "100%" }}
              />
            </Form.Item>
            <Form.Item label="Delivery location" required>
              <Select
                value={locationId || undefined}
                onChange={setLocationId}
                options={locations.map((loc) => ({
                  value: loc.id,
                  label: loc.name,
                }))}
                style={{ width: "100%" }}
              />
            </Form.Item>
            <Typography.Paragraph type="secondary">
              {previewLines} PO line{previewLines === 1 ? "" : "s"} will receive
              default accepted qty 1.0 — adjust on GRN detail before posting.
            </Typography.Paragraph>
            <div className="ws-form__actions">
              <Link to="/buyer/goods-receipts">
                <Button>Cancel</Button>
              </Link>
              <Button
                type="primary"
                htmlType="submit"
                loading={busy}
                disabled={!poId || !locationId}
              >
                Create draft GRN
              </Button>
            </div>
          </Form>
        </Card>
      )}
    </div>
  );
}
