import { lazy, Suspense, useEffect, useState, type ComponentType } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { http } from "./api/client";
import { LoadingSkeleton } from "./components/ui/LoadingSkeleton";
import { AuthProvider } from "./context/AuthContext";
import { UserPreferencesSync } from "./theme/UserPreferencesSync";
import { useI18n } from "./i18n/LocaleProvider";
import { AppShell } from "./layout/AppShell";
import { BuyerMasterDataLayout } from "./layout/BuyerMasterDataLayout";
import { BuyerWorkspaceLayout } from "./layout/BuyerWorkspaceLayout";
import { SupplierWorkspaceLayout } from "./layout/SupplierWorkspaceLayout";
import { PortalGate } from "./routes/PortalGate";
import { SourcingEventTab } from "./types/enums";
import { RequireAuth } from "./routes/RequireAuth";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function lazyNamed<
  T extends Record<string, ComponentType<any>>,
  K extends keyof T,
>(loader: () => Promise<T>, key: K) {
  return lazy(async () => {
    const mod = await loader();
    return { default: mod[key] };
  });
}

const BuyerLoginPage = lazyNamed(
  () => import("./pages/LoginPage"),
  "BuyerLoginPage",
);
const SupplierLoginPage = lazyNamed(
  () => import("./pages/LoginPage"),
  "SupplierLoginPage",
);
const BuyerRegisterPage = lazyNamed(
  () => import("./pages/RegisterPage"),
  "BuyerRegisterPage",
);
const SupplierRegisterPage = lazyNamed(
  () => import("./pages/RegisterPage"),
  "SupplierRegisterPage",
);
const BuyerNotificationsPage = lazyNamed(
  () => import("./pages/buyer/BuyerNotificationsPage"),
  "BuyerNotificationsPage",
);
const SupplierNotificationsPage = lazyNamed(
  () => import("./pages/supplier/SupplierNotificationsPage"),
  "SupplierNotificationsPage",
);
const BuyerForgotPasswordPage = lazyNamed(
  () => import("./pages/ForgotPasswordPage"),
  "BuyerForgotPasswordPage",
);
const SupplierForgotPasswordPage = lazyNamed(
  () => import("./pages/ForgotPasswordPage"),
  "SupplierForgotPasswordPage",
);
const ChangePasswordPage = lazyNamed(
  () => import("./pages/ChangePasswordPage"),
  "ChangePasswordPage",
);
const BuyerDashboardPage = lazyNamed(
  () => import("./pages/buyer/BuyerDashboardPage"),
  "BuyerDashboardPage",
);
const BuyerPurchaseRequisitionsPage = lazyNamed(
  () => import("./pages/buyer/BuyerPurchaseRequisitionsPage"),
  "BuyerPurchaseRequisitionsPage",
);
const BuyerCreatePurchaseRequisitionPage = lazyNamed(
  () => import("./pages/buyer/BuyerCreatePurchaseRequisitionPage"),
  "BuyerCreatePurchaseRequisitionPage",
);
const BuyerPurchaseRequisitionDetailPage = lazyNamed(
  () => import("./pages/buyer/BuyerPurchaseRequisitionDetailPage"),
  "BuyerPurchaseRequisitionDetailPage",
);
const BuyerApprovalsPage = lazyNamed(
  () => import("./pages/buyer/BuyerApprovalsPage"),
  "BuyerApprovalsPage",
);
const BuyerSourcingPage = lazyNamed(
  () => import("./pages/buyer/BuyerSourcingPage"),
  "BuyerSourcingPage",
);
const BuyerCreateRfqPage = lazyNamed(
  () => import("./pages/buyer/BuyerCreateRfqPage"),
  "BuyerCreateRfqPage",
);
const BuyerSourcingEventDetailPage = lazyNamed(
  () => import("./pages/buyer/BuyerSourcingEventDetailPage"),
  "BuyerSourcingEventDetailPage",
);
const BuyerSourcingHubPage = lazyNamed(
  () => import("./pages/buyer/BuyerSourcingHubPage"),
  "BuyerSourcingHubPage",
);
const BuyerPurchaseOrdersPage = lazyNamed(
  () => import("./pages/buyer/BuyerPurchaseOrdersPage"),
  "BuyerPurchaseOrdersPage",
);
const BuyerCreatePurchaseOrderFromPrPage = lazyNamed(
  () => import("./pages/buyer/BuyerCreatePurchaseOrderFromPrPage"),
  "BuyerCreatePurchaseOrderFromPrPage",
);
const BuyerPurchaseOrderDetailPage = lazyNamed(
  () => import("./pages/buyer/BuyerPurchaseOrderDetailPage"),
  "BuyerPurchaseOrderDetailPage",
);
const BuyerGoodsReceiptsPage = lazyNamed(
  () => import("./pages/buyer/BuyerGoodsReceiptsPage"),
  "BuyerGoodsReceiptsPage",
);
const BuyerCreateGrnPage = lazyNamed(
  () => import("./pages/buyer/BuyerCreateGrnPage"),
  "BuyerCreateGrnPage",
);
const BuyerGoodsReceiptDetailPage = lazyNamed(
  () => import("./pages/buyer/BuyerGoodsReceiptDetailPage"),
  "BuyerGoodsReceiptDetailPage",
);
const BuyerInvoiceMatchingPage = lazyNamed(
  () => import("./pages/buyer/BuyerInvoiceMatchingPage"),
  "BuyerInvoiceMatchingPage",
);
const BuyerSupplierInvoiceDetailPage = lazyNamed(
  () => import("./pages/buyer/BuyerSupplierInvoiceDetailPage"),
  "BuyerSupplierInvoiceDetailPage",
);
const BuyerBudgetPage = lazyNamed(
  () => import("./pages/buyer/BuyerBudgetPage"),
  "BuyerBudgetPage",
);
const BuyerReportsPage = lazyNamed(
  () => import("./pages/buyer/BuyerReportsPage"),
  "BuyerReportsPage",
);
const BuyerBucketPage = lazyNamed(
  () => import("./pages/buyer/BuyerBucketPage"),
  "BuyerBucketPage",
);
const BuyerItemMasterPage = lazyNamed(
  () => import("./pages/buyer/BuyerItemMasterPage"),
  "BuyerItemMasterPage",
);
const BuyerMasterDataImportHistoryPage = lazyNamed(
  () => import("./pages/buyer/BuyerMasterDataImportHistoryPage"),
  "BuyerMasterDataImportHistoryPage",
);

const MasterDataPaymentTermsPanel = lazyNamed(
  () => import("./components/master-data/MasterDataPaymentTermsPanel"),
  "MasterDataPaymentTermsPanel",
);
const MasterDataDeliveryTermsPanel = lazyNamed(
  () => import("./components/master-data/MasterDataDeliveryTermsPanel"),
  "MasterDataDeliveryTermsPanel",
);
const MasterDataUomPanel = lazyNamed(
  () => import("./components/master-data/MasterDataUomPanel"),
  "MasterDataUomPanel",
);
const MasterDataCurrenciesPanel = lazyNamed(
  () => import("./components/master-data/MasterDataCurrenciesPanel"),
  "MasterDataCurrenciesPanel",
);
const MasterDataLocationsPanel = lazyNamed(
  () => import("./components/master-data/MasterDataLocationsPanel"),
  "MasterDataLocationsPanel",
);
const MasterDataCostCentersPanel = lazyNamed(
  () => import("./components/master-data/MasterDataCostCentersPanel"),
  "MasterDataCostCentersPanel",
);
const MasterDataOrgPanel = lazyNamed(
  () => import("./components/master-data/MasterDataOrgPanel"),
  "MasterDataOrgPanel",
);
const MasterDataFiscalBudgetPanel = lazyNamed(
  () => import("./components/master-data/MasterDataFiscalBudgetPanel"),
  "MasterDataFiscalBudgetPanel",
);
const MasterDataCompanyPanel = lazyNamed(
  () => import("./components/master-data/MasterDataCompanyPanel"),
  "MasterDataCompanyPanel",
);
const MasterDataProcurementConfigPanel = lazyNamed(
  () => import("./components/master-data/MasterDataProcurementConfigPanel"),
  "MasterDataProcurementConfigPanel",
);
const MasterDataApprovalWorkflowsPanel = lazyNamed(
  () => import("./components/master-data/MasterDataApprovalWorkflowsPanel"),
  "MasterDataApprovalWorkflowsPanel",
);
const MasterDataEmployeesPanel = lazyNamed(
  () => import("./components/master-data/MasterDataEmployeesPanel"),
  "MasterDataEmployeesPanel",
);
const MasterDataEmployeeDelegationsPanel = lazyNamed(
  () => import("./components/master-data/MasterDataEmployeeDelegationsPanel"),
  "MasterDataEmployeeDelegationsPanel",
);
const MasterDataSuppliersPanel = lazyNamed(
  () => import("./components/master-data/MasterDataSuppliersPanel"),
  "MasterDataSuppliersPanel",
);

const InformationSurveyOverviewPage = lazyNamed(
  () =>
    import("./pages/buyer/information-survey/InformationSurveyOverviewPage"),
  "InformationSurveyOverviewPage",
);
const InformationTemplatesPage = lazyNamed(
  () => import("./pages/buyer/information-survey/InformationTemplatesPage"),
  "InformationTemplatesPage",
);
const InformationTemplateBuilderPage = lazyNamed(
  () =>
    import("./pages/buyer/information-survey/InformationTemplateBuilderPage"),
  "InformationTemplateBuilderPage",
);
const InformationRequestsPage = lazyNamed(
  () => import("./pages/buyer/information-survey/InformationRequestsPage"),
  "InformationRequestsPage",
);
const InformationRequestCreatePage = lazyNamed(
  () => import("./pages/buyer/information-survey/InformationRequestCreatePage"),
  "InformationRequestCreatePage",
);
const InformationRequestDetailPage = lazyNamed(
  () => import("./pages/buyer/information-survey/InformationRequestDetailPage"),
  "InformationRequestDetailPage",
);
const InformationMyAssignmentsPage = lazyNamed(
  () => import("./pages/buyer/information-survey/InformationMyAssignmentsPage"),
  "InformationMyAssignmentsPage",
);
const InformationResponsePage = lazyNamed(
  () => import("./pages/buyer/information-survey/InformationResponsePage"),
  "InformationResponsePage",
);
const InformationAnalyticsPage = lazyNamed(
  () => import("./pages/buyer/information-survey/InformationAnalyticsPage"),
  "InformationAnalyticsPage",
);
const SupplierInformationSurveyPage = lazyNamed(
  () => import("./pages/supplier/SupplierInformationSurveyPage"),
  "SupplierInformationSurveyPage",
);

const SupplierDashboardPage = lazyNamed(
  () => import("./pages/supplier/SupplierDashboardPage"),
  "SupplierDashboardPage",
);
const SupplierInvitationsPage = lazyNamed(
  () => import("./pages/supplier/SupplierInvitationsPage"),
  "SupplierInvitationsPage",
);
const SupplierQuotationsPage = lazyNamed(
  () => import("./pages/supplier/SupplierQuotationsPage"),
  "SupplierQuotationsPage",
);
const SupplierQuotationEditorPage = lazyNamed(
  () => import("./pages/supplier/SupplierQuotationEditorPage"),
  "SupplierQuotationEditorPage",
);
const SupplierPurchaseOrdersPage = lazyNamed(
  () => import("./pages/supplier/SupplierPurchaseOrdersPage"),
  "SupplierPurchaseOrdersPage",
);
const SupplierPurchaseOrderDetailPage = lazyNamed(
  () => import("./pages/supplier/SupplierPurchaseOrderDetailPage"),
  "SupplierPurchaseOrderDetailPage",
);

type ApiMeta = { product: string; name: string; version: string };

/** Lazy-route fallback scaled to the screen being loaded (see LoadingSkeleton). */
function RouteLoadingFallback() {
  const { pathname } = useLocation();
  const seg = pathname.split("/").filter(Boolean);
  const [portal, section] = seg;
  const last = seg[seg.length - 1];

  if (section === "login" || last === "login") {
    return <LoadingSkeleton variant="login" />;
  }
  if (last === "dashboard") {
    return (
      <LoadingSkeleton
        variant="dashboard"
        statCards={portal === "supplier" ? 3 : 4}
        tabs={portal === "supplier" ? 0 : 3}
        summaryItems={portal === "supplier" ? 0 : undefined}
      />
    );
  }
  if (portal === "buyer" && section === "master") {
    return (
      <LoadingSkeleton
        variant="list"
        filters={0}
        tableRows={6}
        tableColumns={4}
        showPagination={false}
      />
    );
  }
  if (section === "approvals") {
    return (
      <LoadingSkeleton
        variant="dashboard"
        statCards={4}
        tabs={3}
        summaryItems={0}
      />
    );
  }
  if (section === "reports") {
    return (
      <LoadingSkeleton
        variant="list"
        statCards={4}
        filters={2}
        tableRows={6}
        tableColumns={4}
        showPagination={false}
      />
    );
  }
  if (section === "budget") {
    return (
      <LoadingSkeleton
        variant="list"
        tabs={2}
        filters={1}
        tableRows={8}
        showPagination={false}
      />
    );
  }
  if (portal === "supplier" && section === "quotations" && seg.length > 2) {
    return (
      <LoadingSkeleton
        variant="form"
        formFields={3}
        formColumns={3}
        sections={1}
        tableRows={4}
        tableColumns={3}
      />
    );
  }
  if (last === "new") {
    const isSimpleForm = section === "goods-receipts";
    return (
      <LoadingSkeleton
        variant="form"
        formFields={isSimpleForm ? 2 : 5}
        formColumns={isSimpleForm ? 1 : 2}
        sections={isSimpleForm ? 0 : 1}
        tableRows={4}
      />
    );
  }
  if (seg.length > 2) {
    return (
      <LoadingSkeleton
        variant="detail"
        back={false}
        summaryItems={portal === "supplier" ? 4 : 6}
        tableRows={5}
        tableColumns={5}
        tabs={
          section === "rfq" || section === "rfp" || section === "sourcing"
            ? 5
            : 0
        }
        sections={1}
      />
    );
  }
  return <LoadingSkeleton variant="list" tableRows={8} tableColumns={5} />;
}

function AppRoutes() {
  const { t } = useI18n();
  const [meta, setMeta] = useState<ApiMeta | null>(null);
  const [health, setHealth] = useState("…");

  useEffect(() => {
    void (async () => {
      try {
        const metaRes = await http.get<ApiMeta>("/");
        setMeta(metaRes.data);
        const healthRes = await http.get("/health", {
          validateStatus: () => true,
        });
        setHealth(
          healthRes.status >= 200 && healthRes.status < 300
            ? "ok"
            : `HTTP ${healthRes.status}`,
        );
      } catch {
        setHealth("unreachable");
      }
    })();
  }, []);

  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
        <Route path="/login" element={<BuyerLoginPage />} />
        <Route path="/supplier/login" element={<SupplierLoginPage />} />
        <Route path="/register" element={<BuyerRegisterPage />} />
        <Route path="/supplier/register" element={<SupplierRegisterPage />} />
        <Route path="/:tenantId/login" element={<BuyerLoginPage />} />
        <Route
          path="/:tenantId/supplier/login"
          element={<SupplierLoginPage />}
        />
        <Route path="/:tenantId/register" element={<BuyerRegisterPage />} />
        <Route
          path="/:tenantId/supplier/register"
          element={<SupplierRegisterPage />}
        />
        <Route path="/forgot-password" element={<BuyerForgotPasswordPage />} />
        <Route
          path="/supplier/forgot-password"
          element={<SupplierForgotPasswordPage />}
        />
        <Route
          path="/:tenantId/forgot-password"
          element={<BuyerForgotPasswordPage />}
        />
        <Route
          path="/:tenantId/supplier/forgot-password"
          element={<SupplierForgotPasswordPage />}
        />
        <Route element={<RequireAuth />}>
          <Route path="change-password" element={<ChangePasswordPage />} />
          <Route element={<AppShell health={health} meta={meta} />}>
            <Route index element={<Navigate to="buyer/dashboard" replace />} />
            <Route path="buyer" element={<PortalGate portal="buyer" />}>
              <Route element={<BuyerWorkspaceLayout />}>
                <Route path="dashboard" element={<BuyerDashboardPage />} />
                <Route
                  path="purchase-requisitions"
                  element={<BuyerPurchaseRequisitionsPage />}
                />
                <Route
                  path="purchase-requisitions/new"
                  element={<BuyerCreatePurchaseRequisitionPage />}
                />
                <Route
                  path="purchase-requisitions/:id"
                  element={<BuyerPurchaseRequisitionDetailPage />}
                />
                <Route path="approvals" element={<BuyerApprovalsPage />} />
                <Route
                  path="notifications"
                  element={<BuyerNotificationsPage />}
                />
                <Route
                  path="rfq"
                  element={<BuyerSourcingPage eventType="rfq" />}
                />
                <Route
                  path="rfq/new"
                  element={<BuyerCreateRfqPage eventType="rfq" />}
                />
                <Route
                  path="rfq/:id"
                  element={<BuyerSourcingEventDetailPage />}
                />
                <Route
                  path="rfp"
                  element={<BuyerSourcingPage eventType="rfp" />}
                />
                <Route
                  path="rfp/new"
                  element={<BuyerCreateRfqPage eventType="rfp" />}
                />
                <Route
                  path="rfp/:id"
                  element={<BuyerSourcingEventDetailPage />}
                />
                <Route
                  path="sourcing"
                  element={<Navigate to="/buyer/rfq" replace />}
                />
                <Route
                  path="sourcing/new"
                  element={<Navigate to="/buyer/rfq/new" replace />}
                />
                <Route
                  path="sourcing/:id"
                  element={<BuyerSourcingEventDetailPage />}
                />
                <Route
                  path="supplier-quotations"
                  element={
                    <BuyerSourcingHubPage
                      kicker={t("kicker.sourcing")}
                      title={t("quotes.title")}
                      description={t("quotes.desc")}
                      defaultTab={SourcingEventTab.Quotes}
                    />
                  }
                />
                <Route
                  path="evaluation"
                  element={
                    <BuyerSourcingHubPage
                      kicker={t("kicker.sourcing")}
                      title={t("eval.title")}
                      description={t("eval.desc")}
                      defaultTab={SourcingEventTab.Evaluation}
                    />
                  }
                />
                <Route
                  path="purchase-orders"
                  element={<BuyerPurchaseOrdersPage />}
                />
                <Route
                  path="purchase-orders/create-from-pr"
                  element={<BuyerCreatePurchaseOrderFromPrPage />}
                />
                <Route
                  path="purchase-orders/new"
                  element={<BuyerCreatePurchaseOrderFromPrPage />}
                />
                <Route
                  path="purchase-orders/:id"
                  element={<BuyerPurchaseOrderDetailPage />}
                />
                <Route
                  path="goods-receipts"
                  element={<BuyerGoodsReceiptsPage />}
                />
                <Route
                  path="goods-receipts/new"
                  element={<BuyerCreateGrnPage />}
                />
                <Route
                  path="goods-receipts/:id"
                  element={<BuyerGoodsReceiptDetailPage />}
                />
                <Route
                  path="invoice-matching"
                  element={<BuyerInvoiceMatchingPage />}
                />
                <Route
                  path="invoice-matching/:id"
                  element={<BuyerSupplierInvoiceDetailPage />}
                />
                <Route
                  path="items"
                  element={<Navigate to="/buyer/master/items" replace />}
                />
                <Route
                  path="suppliers"
                  element={<Navigate to="/buyer/master/suppliers" replace />}
                />
                <Route path="master" element={<BuyerMasterDataLayout />}>
                  <Route index element={<Navigate to="items" replace />} />
                  <Route path="items" element={<BuyerItemMasterPage />} />
                  <Route
                    path="import-history"
                    element={<BuyerMasterDataImportHistoryPage />}
                  />
                  <Route path="uom" element={<MasterDataUomPanel />} />
                  <Route
                    path="currencies"
                    element={<MasterDataCurrenciesPanel />}
                  />
                  <Route
                    path="locations"
                    element={<MasterDataLocationsPanel />}
                  />
                  <Route
                    path="cost-centers"
                    element={<MasterDataCostCentersPanel />}
                  />
                  <Route path="organization" element={<MasterDataOrgPanel />} />
                  <Route
                    path="fiscal-budget"
                    element={<MasterDataFiscalBudgetPanel />}
                  />
                  <Route path="company" element={<MasterDataCompanyPanel />} />
                  <Route
                    path="procurement"
                    element={<MasterDataProcurementConfigPanel />}
                  />
                  <Route
                    path="approvals"
                    element={<MasterDataApprovalWorkflowsPanel />}
                  />
                  <Route
                    path="employees"
                    element={<MasterDataEmployeesPanel />}
                  />
                  <Route
                    path="employee-delegations"
                    element={<MasterDataEmployeeDelegationsPanel />}
                  />
                  <Route
                    path="suppliers"
                    element={<MasterDataSuppliersPanel />}
                  />
                  <Route
                    path="suppliers/:id"
                    element={<MasterDataSuppliersPanel />}
                  />
                  <Route
                    path="payment-terms"
                    element={<MasterDataPaymentTermsPanel />}
                  />
                  <Route
                    path="delivery-terms"
                    element={<MasterDataDeliveryTermsPanel />}
                  />
                </Route>
                <Route
                  path="information-survey"
                  element={
                    <Navigate to="/buyer/information-survey/overview" replace />
                  }
                />
                <Route
                  path="information-survey/overview"
                  element={<InformationSurveyOverviewPage />}
                />
                <Route
                  path="information-survey/templates"
                  element={<InformationTemplatesPage />}
                />
                <Route
                  path="information-survey/templates/new/builder"
                  element={<InformationTemplateBuilderPage />}
                />
                <Route
                  path="information-survey/templates/:id/builder"
                  element={<InformationTemplateBuilderPage />}
                />
                <Route
                  path="information-survey/requests"
                  element={<InformationRequestsPage kind="requests" />}
                />
                <Route
                  path="information-survey/requests/new"
                  element={<InformationRequestCreatePage kind="requests" />}
                />
                <Route
                  path="information-survey/requests/:id"
                  element={<InformationRequestDetailPage />}
                />
                <Route
                  path="information-survey/surveys"
                  element={<InformationRequestsPage kind="surveys" />}
                />
                <Route
                  path="information-survey/surveys/new"
                  element={<InformationRequestCreatePage kind="surveys" />}
                />
                <Route
                  path="information-survey/my-assignments"
                  element={<InformationMyAssignmentsPage />}
                />
                <Route
                  path="information-survey/my-assignments/:id/respond"
                  element={<InformationResponsePage />}
                />
                <Route
                  path="information-survey/analytics"
                  element={<InformationAnalyticsPage />}
                />
                <Route path="budget" element={<BuyerBudgetPage />} />
                <Route path="reports" element={<BuyerReportsPage />} />
                <Route path="storage" element={<BuyerBucketPage />} />
              </Route>
            </Route>
            <Route path="supplier" element={<PortalGate portal="supplier" />}>
              <Route element={<SupplierWorkspaceLayout />}>
                <Route path="dashboard" element={<SupplierDashboardPage />} />
                <Route
                  path="notifications"
                  element={<SupplierNotificationsPage />}
                />
                <Route
                  path="invitations"
                  element={<SupplierInvitationsPage />}
                />
                <Route path="quotations" element={<SupplierQuotationsPage />} />
                <Route
                  path="quotations/:id"
                  element={<SupplierQuotationEditorPage />}
                />
                <Route
                  path="purchase-orders"
                  element={<SupplierPurchaseOrdersPage />}
                />
                <Route
                  path="purchase-orders/:id"
                  element={<SupplierPurchaseOrderDetailPage />}
                />
                <Route
                  path="information-survey"
                  element={<SupplierInformationSurveyPage />}
                />
                <Route
                  path="information-survey/:id/respond"
                  element={<InformationResponsePage />}
                />
              </Route>
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <UserPreferencesSync />
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
