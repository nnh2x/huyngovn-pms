import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PlusOutlined } from "@ant-design/icons";
import { Button, Card, Segmented } from "antd";
import type { TableColumnsType } from "antd";
import { usePurchaseOrdersApi } from "../../api/purchase-orders";
import { KeywordSearchPanel } from "../../components/ui/CollapsibleSearchPanel";
import { TableToolbar } from "../../components/ui/TableToolbar";
import { StatusTag } from "../../components/layout/StatusTag";
import { EnterpriseTable } from "../../components/ui/EnterpriseTable";
import { ErrorState } from "../../components/ui/ErrorState";
import { PageHeader } from "../../components/ui/PageHeader";
import { useAuth } from "../../context/AuthContext";
import { useSupplierLookup } from "../../hooks/useSupplierLookup";
import { useI18n } from "../../i18n/LocaleProvider";
import type { PurchaseOrderListItem } from "../../types/purchase-order";
import { PurchaseOrderTab } from "../../types/enums";
import type { MessageKey } from "../../i18n/messages";
import { formatMoney } from "../../utils/format";

const TABS: { value: PurchaseOrderTab; labelKey: MessageKey }[] = [
  { value: PurchaseOrderTab.All, labelKey: "po.tab.all" },
  { value: PurchaseOrderTab.Issued, labelKey: "po.tab.issued" },
  { value: PurchaseOrderTab.Draft, labelKey: "po.tab.draft" },
];

export function BuyerPurchaseOrdersPage() {
  const navigate = useNavigate();
  const { listPurchaseOrders } = usePurchaseOrdersApi();
  const { getSupplierLabel } = useSupplierLookup();

  const { session } = useAuth();
  const { t, locale } = useI18n();
  const [rows, setRows] = useState<PurchaseOrderListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [keywordDraft, setKeywordDraft] = useState("");
  const [keyword, setKeyword] = useState("");
  const [activeTab, setActiveTab] = useState<PurchaseOrderTab>(
    PurchaseOrderTab.All,
  );

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await listPurchaseOrders({
        page,
        limit: pageSize,
        search: keyword.trim() || undefined,
      });
      setRows(res.data);
      setTotal(res.meta.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load POs");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [session?.token, page, pageSize, keyword, listPurchaseOrders]);

  useEffect(() => {
    void load();
  }, [load]);

  // Tab grouping stays a client filter over the fetched page (existing
  // behaviour); free-text search moved to the server (`keyword` param).
  const filtered = useMemo(() => {
    return rows.filter((row) => {
      if (activeTab === PurchaseOrderTab.Issued && row.status !== "issued")
        return false;
      if (
        activeTab === PurchaseOrderTab.Draft &&
        !["draft", "pending_approval", "approved"].includes(row.status)
      ) {
        return false;
      }
      return true;
    });
  }, [rows, activeTab]);

  function applySearch() {
    setKeyword(keywordDraft.trim());
    setPage(1);
  }

  function resetSearch() {
    setKeywordDraft("");
    setKeyword("");
    setPage(1);
  }

  const columns: TableColumnsType<PurchaseOrderListItem> = [
    {
      title: t("po.col.number"),
      dataIndex: "documentNumber",
      key: "documentNumber",
      render: (num, row) => (
        <Link to={`/buyer/purchase-orders/${row.id}`}>
          <strong>{num}</strong>
        </Link>
      ),
    },
    {
      title: t("po.col.supplier"),
      dataIndex: "supplierTenantId",
      key: "supplier",
      render: (id: string) => getSupplierLabel(id),
    },
    {
      title: t("po.source"),
      key: "sourceType",
      render: (_, row) =>
        row.sourceType === "pr" ? t("po.createFromPr") : t("po.createFromRfq"),
    },
    {
      title: t("po.sourceReference"),
      key: "sourceReference",
      render: (_, row) =>
        row.sourceType === "pr" && row.sourcePurchaseRequisitionId ? (
          <Link
            to={`/buyer/purchase-requisitions/${row.sourcePurchaseRequisitionId}`}
          >
            {row.sourcePurchaseRequisitionId}
          </Link>
        ) : row.sourcingEventId ? (
          <Link to={`/buyer/rfq/${row.sourcingEventId}`}>
            {row.sourcingEventId}
          </Link>
        ) : (
          "—"
        ),
    },
    {
      title: t("po.col.total"),
      key: "total",
      align: "right",
      render: (_, row) => formatMoney(row.totalAmount, row.currency, locale),
    },
    {
      title: t("po.col.status"),
      dataIndex: "status",
      key: "status",
      render: (s: string) => <StatusTag status={s} />,
    },
    {
      title: t("po.col.ack"),
      dataIndex: "supplierConfirmationStatus",
      key: "ack",
      render: (s: string) => <StatusTag status={s} />,
    },
  ];

  return (
    <div className="ws-list ws-list--fill">
      <PageHeader
        kicker={t("kicker.buyer")}
        title={t("po.title")}
        description={t("po.desc")}
        actions={
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => navigate("/buyer/purchase-orders/new")}
          >
            {t("po.createNew")}
          </Button>
        }
      />

      <Segmented
        value={activeTab}
        options={TABS.map((tab) => ({
          value: tab.value,
          label: t(tab.labelKey),
        }))}
        onChange={(value) => setActiveTab(value as PurchaseOrderTab)}
        style={{ marginBottom: 16 }}
      />

      <KeywordSearchPanel
        value={keywordDraft}
        onChange={setKeywordDraft}
        onSearch={applySearch}
        onReset={resetSearch}
        loading={loading}
        placeholder={t("po.searchPh")}
      />

      <Card variant="borderless">
        <TableToolbar onRefresh={() => void load()} refreshLoading={loading} />

        {error ? (
          <ErrorState
            message={error}
            onRetry={() => void load()}
            style={{ marginBottom: 16 }}
          />
        ) : null}

        <EnterpriseTable<PurchaseOrderListItem>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={filtered}
          emptyText={t("po.empty")}
          pagination={{
            current: page,
            pageSize,
            total,
            onChange: (p, size) => {
              setPage(p);
              setPageSize(size);
            },
          }}
        />
      </Card>
    </div>
  );
}
