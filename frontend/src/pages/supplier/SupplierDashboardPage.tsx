import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Col, Row, Typography } from "antd";
import { usePurchaseOrdersApi } from "../../api/purchase-orders";
import { useSourcingInvitationsApi } from "../../api/sourcing-invitations";
import { useSupplierQuotationsApi } from "../../api/supplier-quotations";
import { LoadingSkeleton } from "../../components/ui/LoadingSkeleton";
import { ErrorState } from "../../components/ui/ErrorState";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatCard } from "../../components/ui/StatCard";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n/LocaleProvider";

export function SupplierDashboardPage() {
  const { listSupplierInvitationInbox } = useSourcingInvitationsApi();
  const { listMySupplierQuotations } = useSupplierQuotationsApi();
  const { listMyPurchaseOrders } = usePurchaseOrdersApi();

  const { session } = useAuth();
  const { t } = useI18n();
  const [loading, setLoading] = useState(true);
  const [invitations, setInvitations] = useState(0);
  const [quotations, setQuotations] = useState(0);
  const [orders, setOrders] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      const [inv, quotes, pos] = await Promise.all([
        listSupplierInvitationInbox(),
        listMySupplierQuotations(),
        listMyPurchaseOrders(),
      ]);
      setInvitations(inv.filter((r) => r.status === "pending").length);
      setQuotations(quotes.length);
      setOrders(pos.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Dashboard failed");
    } finally {
      setLoading(false);
    }
  }, [
    session?.token,
    listSupplierInvitationInbox,
    listMySupplierQuotations,
    listMyPurchaseOrders,
  ]);

  useEffect(() => {
    void load();
  }, [load]);

  const kpis = [
    {
      id: "inv",
      label: t("supplier.kpi.pendingInv"),
      value: String(invitations),
      hint: t("supplier.kpi.pendingInvHint"),
    },
    {
      id: "quotes",
      label: t("supplier.kpi.quotes"),
      value: String(quotations),
      hint: t("supplier.kpi.quotesHint"),
    },
    {
      id: "po",
      label: t("supplier.kpi.pos"),
      value: String(orders),
      hint: t("supplier.kpi.posHint"),
    },
  ];

  return (
    <div className="ws-list">
      <PageHeader
        kicker={t("kicker.supplierWork")}
        title={t("supplierDash.title")}
        description={t("supplierDash.desc")}
      />
      {error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : loading ? (
        <LoadingSkeleton
          variant="dashboard"
          showHeader={false}
          tabs={0}
          statCards={3}
          summaryItems={0}
        />
      ) : (
        <Row gutter={[16, 16]}>
          {kpis.map((k) => (
            <Col xs={24} sm={12} lg={8} key={k.id}>
              <StatCard label={k.label} value={k.value} hint={k.hint} />
            </Col>
          ))}
        </Row>
      )}
      <Typography.Paragraph type="secondary" style={{ marginTop: 16 }}>
        <Link to="/supplier/invitations">{t("nav.invitations")}</Link>
        {" · "}
        <Link to="/supplier/quotations">{t("nav.quotations")}</Link>
        {" · "}
        <Link to="/supplier/purchase-orders">{t("nav.po")}</Link>
      </Typography.Paragraph>
    </div>
  );
}
