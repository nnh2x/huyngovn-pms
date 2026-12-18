import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button, Card, Col, Empty, List, Row, Typography } from "antd";
import {
  CarOutlined,
  ClockCircleOutlined,
  FileTextOutlined,
  ShoppingCartOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { useProcurementDashboardApi } from "../../api/procurement-dashboard";
import { ErrorState } from "../../components/ui/ErrorState";
import { LoadingSkeleton } from "../../components/ui/LoadingSkeleton";
import { PageHeader } from "../../components/ui/PageHeader";
import { StatCard } from "../../components/ui/StatCard";
import { TabStrip } from "../../components/ui/TabStrip";
import { useAuth } from "../../context/AuthContext";
import { useSupplierLookup } from "../../hooks/useSupplierLookup";
import { useI18n } from "../../i18n/LocaleProvider";
import type { ProcurementDashboard } from "../../types/procurement-dashboard";
import { formatMoney } from "../../utils/format";
import { DashboardTab } from "../../types/enums";
import type { MessageKey } from "../../i18n/messages";

const OVERVIEW_TABS: { id: DashboardTab; labelKey: MessageKey }[] = [
  { id: DashboardTab.Overview, labelKey: "dash.tab.overview" },
  { id: DashboardTab.MyWork, labelKey: "dash.tab.myWork" },
  { id: DashboardTab.Exceptions, labelKey: "dash.tab.exceptions" },
];

export function BuyerDashboardPage() {
  const { getProcurementDashboard } = useProcurementDashboardApi();
  const { getSupplierLabel } = useSupplierLookup();

  const { session } = useAuth();
  const { t, locale } = useI18n();
  const [dash, setDash] = useState<ProcurementDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DashboardTab>(
    DashboardTab.Overview,
  );

  const load = async () => {
    if (!session?.token) return;
    setError(null);
    try {
      const data = await getProcurementDashboard();
      setDash(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Dashboard failed");
    }
  };

  useEffect(() => {
    void load();
  }, [session?.token]);

  const kpis = dash
    ? [
        {
          label: t("dash.kpi.openPr"),
          value: String(dash.purchaseRequisitions.total),
          hint: t("dash.kpi.openPrHint"),
          icon: <FileTextOutlined />,
          tone: "primary" as const,
        },
        {
          label: t("dash.kpi.pending"),
          value: String(
            dash.purchaseRequisitions.countsByStatus.pending_approval ?? 0,
          ),
          hint: t("dash.kpi.pendingHint"),
          icon: <ClockCircleOutlined />,
          tone: "warning" as const,
        },
        {
          label: t("dash.kpi.po"),
          value: String(dash.purchaseOrders.total),
          hint: formatMoney(
            dash.purchaseOrders.issuedTotalAmount,
            "VND",
            locale,
          ),
          icon: <ShoppingCartOutlined />,
          tone: "success" as const,
        },
        {
          label: t("dash.kpi.ship"),
          value: String(dash.delivery.openShipments),
          hint: `${dash.delivery.lateByPlannedShipDate} ${t("dash.kpi.late")}`,
          icon: <CarOutlined />,
          tone: "primary" as const,
        },
      ]
    : error
      ? [
          {
            label: t("nav.overview"),
            value: "—",
            hint: error,
            icon: <WarningOutlined />,
            tone: "danger" as const,
          },
        ]
      : [
          {
            label: t("nav.overview"),
            value: "…",
            hint: t("common.loading"),
            icon: <ClockCircleOutlined />,
            tone: "neutral" as const,
          },
        ];

  const pipeline = dash
    ? [
        { id: "pr", label: "PR", count: dash.purchaseRequisitions.total },
        { id: "po", label: "PO", count: dash.purchaseOrders.total },
        {
          id: "ship",
          label: t("dash.shipments"),
          count: dash.delivery.openShipments,
        },
      ]
    : [];

  return (
    <div className="ws-list">
      <PageHeader
        kicker={t("kicker.buyer")}
        title={t("dash.title")}
        description={t("dash.desc")}
        actions={
          <Link to="/buyer/approvals">
            <Button type="primary">{t("dash.openQueue")}</Button>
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
      <TabStrip
        tabs={OVERVIEW_TABS.map((tab) => ({
          id: tab.id,
          label: t(tab.labelKey),
        }))}
        activeId={activeTab}
        onChange={(id) => setActiveTab(id as DashboardTab)}
      />
      {!dash && !error ? (
        <LoadingSkeleton
          variant="dashboard"
          showHeader={false}
          tabs={0}
          statCards={4}
        />
      ) : (
        <>
          <Row gutter={[16, 16]}>
            {kpis.map((k) => (
              <Col xs={24} sm={12} lg={6} key={k.label}>
                <StatCard
                  label={k.label}
                  value={k.value}
                  hint={k.hint}
                  icon={k.icon}
                  tone={k.tone}
                />
              </Col>
            ))}
          </Row>

          {activeTab === DashboardTab.Overview ? (
            <div className="dash-panels">
              <Card title={t("dash.pipeline")} variant="borderless">
                <div className="dash-metrics">
                  {pipeline.map((s) => (
                    <div className="dash-metric" key={s.id}>
                      <span>{s.label}</span>
                      <strong>{s.count}</strong>
                    </div>
                  ))}
                </div>
              </Card>
              <Card title={t("dash.spend")} variant="borderless">
                {dash && dash.spend.bySupplier.length > 0 ? (
                  <List
                    dataSource={dash.spend.bySupplier.slice(0, 5)}
                    renderItem={(s) => (
                      <List.Item>
                        <List.Item.Meta
                          title={getSupplierLabel(s.supplierTenantId)}
                          description={`${s.orderCount} PO · ${formatMoney(s.totalAmount, "VND", locale)}`}
                        />
                      </List.Item>
                    )}
                  />
                ) : (
                  <Typography.Text type="secondary">
                    {t("dash.noSpend")}
                  </Typography.Text>
                )}
              </Card>
            </div>
          ) : (
            <Card variant="borderless" style={{ marginTop: 16 }}>
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  activeTab === DashboardTab.MyWork
                    ? t("dash.myWorkEmpty")
                    : t("dash.exceptionEmpty")
                }
              >
                <Link
                  to={
                    activeTab === DashboardTab.MyWork
                      ? "/buyer/approvals"
                      : "/buyer/invoice-matching"
                  }
                >
                  <Button type="primary">
                    {activeTab === DashboardTab.MyWork
                      ? t("dash.openApprovals")
                      : t("dash.openMatching")}
                  </Button>
                </Link>
              </Empty>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
