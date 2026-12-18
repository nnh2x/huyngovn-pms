import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { App as AntApp, Button, Card, Descriptions, Result, Space } from "antd";
import type { TableColumnsType } from "antd";
import { useGoodsReceiptsApi } from "../../api/goods-receipts";
import { usePurchaseOrdersApi } from "../../api/purchase-orders";
import { StatusTag } from "../../components/layout/StatusTag";
import { confirmDialog } from "../../components/ui/ConfirmDialog";
import { EnterpriseTable } from "../../components/ui/EnterpriseTable";
import { ErrorState } from "../../components/ui/ErrorState";
import { LoadingSkeleton } from "../../components/ui/LoadingSkeleton";
import { PageHeader } from "../../components/ui/PageHeader";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n/LocaleProvider";
import type { GoodsReceiptDetail } from "../../types/goods-receipt";
import type { PurchaseOrderDetail } from "../../types/purchase-order";
import { formatDate } from "../../utils/format";

type GrnLineRow = GoodsReceiptDetail["lines"][number];

export function BuyerGoodsReceiptDetailPage() {
  const { getGoodsReceipt, postGoodsReceipt } = useGoodsReceiptsApi();
  const { getPurchaseOrder } = usePurchaseOrdersApi();
  const { message } = AntApp.useApp();

  const { id } = useParams<{ id: string }>();
  const { session } = useAuth();
  const { t, locale } = useI18n();
  const [grn, setGrn] = useState<GoodsReceiptDetail | null>(null);
  const [po, setPo] = useState<PurchaseOrderDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [postBusy, setPostBusy] = useState(false);

  const load = useCallback(async (): Promise<void> => {
    if (!session?.token || !id) return;
    setLoading(true);
    setError(null);
    try {
      const receipt = await getGoodsReceipt(id);
      setGrn(receipt);
      const order = await getPurchaseOrder(receipt.purchaseOrderId).catch(
        () => null,
      );
      setPo(order);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [session?.token, id, getGoodsReceipt, getPurchaseOrder]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handlePost(): Promise<void> {
    if (!session?.token || !id) return;
    setPostBusy(true);
    setError(null);
    try {
      await postGoodsReceipt(id, crypto.randomUUID());
      message.success(t("common.saved"));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Post failed");
    } finally {
      setPostBusy(false);
    }
  }

  function confirmPost(): void {
    confirmDialog({
      title: t("grn.confirmPostTitle"),
      content: t("grn.confirmPostDesc"),
      okText: t("common.confirm"),
      cancelText: t("common.cancel"),
      onOk: () => handlePost(),
    });
  }

  const lineNumberByPoLineId = useMemo(() => {
    const map = new Map<string, number>();
    for (const line of po?.lines ?? []) {
      map.set(line.id, line.lineNumber);
    }
    return map;
  }, [po]);

  const lineColumns: TableColumnsType<GrnLineRow> = useMemo(
    () => [
      {
        title: t("grn.col.po"),
        dataIndex: "purchaseOrderLineId",
        render: (v: string) => {
          const lineNo = lineNumberByPoLineId.get(v);
          return lineNo ? `Line #${lineNo}` : `#${v.slice(0, 8)}`;
        },
      },
      { title: "Accepted", dataIndex: "quantityAccepted" },
      { title: "Rejected", dataIndex: "quantityRejected" },
    ],
    [lineNumberByPoLineId, t],
  );

  if (loading) {
    return (
      <LoadingSkeleton
        variant="detail"
        back={false}
        summaryItems={3}
        tableRows={4}
        tableColumns={5}
      />
    );
  }

  if (error && !grn) {
    return (
      <Result
        status="error"
        title="Could not load goods receipt"
        subTitle={error}
        extra={
          <Link to="/buyer/goods-receipts">
            <Button type="primary">{t("common.back")}</Button>
          </Link>
        }
      />
    );
  }

  if (!grn) {
    return (
      <Result
        status="404"
        title={t("common.notFound")}
        extra={
          <Link to="/buyer/goods-receipts">
            <Button type="primary">{t("common.back")}</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="ws-list">
      <PageHeader
        kicker={t("kicker.fulfillment")}
        title={grn.documentNumber}
        description={t("grn.desc")}
        actions={
          <Space wrap>
            {grn.status === "draft" ? (
              <Button type="primary" loading={postBusy} onClick={confirmPost}>
                Post GRN
              </Button>
            ) : null}
            <Link to="/buyer/goods-receipts">
              <Button>{t("common.back")}</Button>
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
        <Card title="Header" size="small" variant="borderless">
          <Descriptions column={{ xs: 1, md: 2 }} size="small">
            <Descriptions.Item label={t("common.status")}>
              <StatusTag status={grn.status} />
            </Descriptions.Item>
            <Descriptions.Item label={t("grn.col.po")}>
              <Link to={`/buyer/purchase-orders/${grn.purchaseOrderId}`}>
                {po?.documentNumber ?? `#${grn.purchaseOrderId.slice(0, 8)}`}
              </Link>
            </Descriptions.Item>
            <Descriptions.Item label={t("grn.col.posted")}>
              {grn.postedAt ? formatDate(grn.postedAt, locale, true) : "—"}
            </Descriptions.Item>
          </Descriptions>
        </Card>

        <Card title="Receipt lines" variant="borderless">
          <EnterpriseTable<GrnLineRow>
            rowKey="id"
            pagination={false}
            columns={lineColumns}
            dataSource={grn.lines}
          />
        </Card>
      </Space>
    </div>
  );
}
