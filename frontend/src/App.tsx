import { lazy, Suspense, useEffect, useState, type ComponentType } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { http } from './api/client';
import { LoadingSkeleton } from './components/ui/LoadingSkeleton';
import { AuthProvider } from './context/AuthContext';
import { useI18n } from './i18n/LocaleProvider';
import { AppShell } from './layout/AppShell';
import { BuyerMasterDataLayout } from './layout/BuyerMasterDataLayout';
import { BuyerWorkspaceLayout } from './layout/BuyerWorkspaceLayout';
import { SupplierWorkspaceLayout } from './layout/SupplierWorkspaceLayout';
import { PortalGate } from './routes/PortalGate';
import { RequireAuth } from './routes/RequireAuth';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function lazyNamed<T extends Record<string, ComponentType<any>>, K extends keyof T>(
  loader: () => Promise<T>,
  key: K,
) {
  return lazy(async () => {
    const mod = await loader();
    return { default: mod[key] };
  });
}

const LoginPage = lazyNamed(() => import('./pages/LoginPage'), 'LoginPage');
const BuyerDashboardPage = lazyNamed(
  () => import('./pages/buyer/BuyerDashboardPage'),
  'BuyerDashboardPage',
);
const BuyerPurchaseRequisitionsPage = lazyNamed(
  () => import('./pages/buyer/BuyerPurchaseRequisitionsPage'),
  'BuyerPurchaseRequisitionsPage',
);
const BuyerCreatePurchaseRequisitionPage = lazyNamed(
  () => import('./pages/buyer/BuyerCreatePurchaseRequisitionPage'),
  'BuyerCreatePurchaseRequisitionPage',
);
const BuyerPurchaseRequisitionDetailPage = lazyNamed(
  () => import('./pages/buyer/BuyerPurchaseRequisitionDetailPage'),
  'BuyerPurchaseRequisitionDetailPage',
);
const BuyerApprovalsPage = lazyNamed(
  () => import('./pages/buyer/BuyerApprovalsPage'),
  'BuyerApprovalsPage',
);
const BuyerSourcingPage = lazyNamed(
  () => import('./pages/buyer/BuyerSourcingPage'),
  'BuyerSourcingPage',
);
const BuyerCreateRfqPage = lazyNamed(
  () => import('./pages/buyer/BuyerCreateRfqPage'),
  'BuyerCreateRfqPage',
);
const BuyerSourcingEventDetailPage = lazyNamed(
  () => import('./pages/buyer/BuyerSourcingEventDetailPage'),
  'BuyerSourcingEventDetailPage',
);
const BuyerSourcingHubPage = lazyNamed(
  () => import('./pages/buyer/BuyerSourcingHubPage'),
  'BuyerSourcingHubPage',
);
const BuyerPurchaseOrdersPage = lazyNamed(
  () => import('./pages/buyer/BuyerPurchaseOrdersPage'),
  'BuyerPurchaseOrdersPage',
);
const BuyerPurchaseOrderDetailPage = lazyNamed(
  () => import('./pages/buyer/BuyerPurchaseOrderDetailPage'),
  'BuyerPurchaseOrderDetailPage',
);
const BuyerGoodsReceiptsPage = lazyNamed(
  () => import('./pages/buyer/BuyerGoodsReceiptsPage'),
  'BuyerGoodsReceiptsPage',
);
const BuyerCreateGrnPage = lazyNamed(
  () => import('./pages/buyer/BuyerCreateGrnPage'),
  'BuyerCreateGrnPage',
);
const BuyerGoodsReceiptDetailPage = lazyNamed(
  () => import('./pages/buyer/BuyerGoodsReceiptDetailPage'),
  'BuyerGoodsReceiptDetailPage',
);
const BuyerInvoiceMatchingPage = lazyNamed(
  () => import('./pages/buyer/BuyerInvoiceMatchingPage'),
  'BuyerInvoiceMatchingPage',
);
const BuyerSupplierInvoiceDetailPage = lazyNamed(
  () => import('./pages/buyer/BuyerSupplierInvoiceDetailPage'),
  'BuyerSupplierInvoiceDetailPage',
);
const BuyerBudgetPage = lazyNamed(
  () => import('./pages/buyer/BuyerBudgetPage'),
  'BuyerBudgetPage',
);
const BuyerReportsPage = lazyNamed(
  () => import('./pages/buyer/BuyerReportsPage'),
  'BuyerReportsPage',
);
const BuyerItemMasterPage = lazyNamed(
  () => import('./pages/buyer/BuyerItemMasterPage'),
  'BuyerItemMasterPage',
);

const MasterDataUomPanel = lazyNamed(
  () => import('./components/master-data/MasterDataPanels'),
  'MasterDataUomPanel',
);
const MasterDataLocationsPanel = lazyNamed(
  () => import('./components/master-data/MasterDataPanels'),
  'MasterDataLocationsPanel',
);
const MasterDataCostCentersPanel = lazyNamed(
  () => import('./components/master-data/MasterDataPanels'),
  'MasterDataCostCentersPanel',
);
const MasterDataOrgPanel = lazyNamed(
  () => import('./components/master-data/MasterDataPanels'),
  'MasterDataOrgPanel',
);
const MasterDataFiscalBudgetPanel = lazyNamed(
  () => import('./components/master-data/MasterDataPanels'),
  'MasterDataFiscalBudgetPanel',
);
const MasterDataCompanyPanel = lazyNamed(
  () => import('./components/master-data/MasterDataPanels'),
  'MasterDataCompanyPanel',
);
const MasterDataProcurementConfigPanel = lazyNamed(
  () => import('./components/master-data/MasterDataPanels'),
  'MasterDataProcurementConfigPanel',
);
const MasterDataApprovalWorkflowsPanel = lazyNamed(
  () => import('./components/master-data/MasterDataPanels'),
  'MasterDataApprovalWorkflowsPanel',
);
const MasterDataEmployeesPanel = lazyNamed(
  () => import('./components/master-data/MasterDataPanels'),
  'MasterDataEmployeesPanel',
);
const MasterDataSuppliersPanel = lazyNamed(
  () => import('./components/master-data/MasterDataPanels'),
  'MasterDataSuppliersPanel',
);

const SupplierDashboardPage = lazyNamed(
  () => import('./pages/supplier/SupplierDashboardPage'),
  'SupplierDashboardPage',
);
const SupplierInvitationsPage = lazyNamed(
  () => import('./pages/supplier/SupplierInvitationsPage'),
  'SupplierInvitationsPage',
);
const SupplierQuotationsPage = lazyNamed(
  () => import('./pages/supplier/SupplierQuotationsPage'),
  'SupplierQuotationsPage',
);
const SupplierQuotationEditorPage = lazyNamed(
  () => import('./pages/supplier/SupplierQuotationEditorPage'),
  'SupplierQuotationEditorPage',
);
const SupplierPurchaseOrdersPage = lazyNamed(
  () => import('./pages/supplier/SupplierPurchaseOrdersPage'),
  'SupplierPurchaseOrdersPage',
);
const SupplierPurchaseOrderDetailPage = lazyNamed(
  () => import('./pages/supplier/SupplierPurchaseOrderDetailPage'),
  'SupplierPurchaseOrderDetailPage',
);

type ApiMeta = { product: string; name: string; version: string };

function AppRoutes() {
  const { t } = useI18n();
  const [meta, setMeta] = useState<ApiMeta | null>(null);
  const [health, setHealth] = useState('…');

  useEffect(() => {
    void (async () => {
      try {
        const metaRes = await http.get<ApiMeta>('/');
        setMeta(metaRes.data);
        const healthRes = await http.get('/health', { validateStatus: () => true });
        setHealth(
          healthRes.status >= 200 && healthRes.status < 300
            ? 'ok'
            : `HTTP ${healthRes.status}`,
        );
      } catch {
        setHealth('unreachable');
      }
    })();
  }, []);

  return (
    <Suspense fallback={<LoadingSkeleton rows={8} />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/:tenantId/login" element={<LoginPage />} />
        <Route element={<RequireAuth />}>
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
                <Route path="rfq" element={<BuyerSourcingPage eventType="rfq" />} />
                <Route path="rfq/new" element={<BuyerCreateRfqPage eventType="rfq" />} />
                <Route path="rfq/:id" element={<BuyerSourcingEventDetailPage />} />
                <Route path="rfp" element={<BuyerSourcingPage eventType="rfp" />} />
                <Route path="rfp/new" element={<BuyerCreateRfqPage eventType="rfp" />} />
                <Route path="rfp/:id" element={<BuyerSourcingEventDetailPage />} />
                <Route path="sourcing" element={<Navigate to="/buyer/rfq" replace />} />
                <Route path="sourcing/new" element={<Navigate to="/buyer/rfq/new" replace />} />
                <Route
                  path="sourcing/:id"
                  element={<BuyerSourcingEventDetailPage />}
                />
                <Route
                  path="supplier-quotations"
                  element={
                    <BuyerSourcingHubPage
                      kicker={t('kicker.sourcing')}
                      title={t('quotes.title')}
                      description={t('quotes.desc')}
                      defaultTab="quotes"
                    />
                  }
                />
                <Route
                  path="evaluation"
                  element={
                    <BuyerSourcingHubPage
                      kicker={t('kicker.sourcing')}
                      title={t('eval.title')}
                      description={t('eval.desc')}
                      defaultTab="evaluation"
                    />
                  }
                />
                <Route
                  path="purchase-orders"
                  element={<BuyerPurchaseOrdersPage />}
                />
                <Route
                  path="purchase-orders/:id"
                  element={<BuyerPurchaseOrderDetailPage />}
                />
                <Route path="goods-receipts" element={<BuyerGoodsReceiptsPage />} />
                <Route path="goods-receipts/new" element={<BuyerCreateGrnPage />} />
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
                <Route path="items" element={<Navigate to="/buyer/master/items" replace />} />
                <Route path="suppliers" element={<Navigate to="/buyer/master/suppliers" replace />} />
                <Route path="master" element={<BuyerMasterDataLayout />}>
                  <Route index element={<Navigate to="items" replace />} />
                  <Route path="items" element={<BuyerItemMasterPage />} />
                  <Route path="uom" element={<MasterDataUomPanel />} />
                  <Route path="locations" element={<MasterDataLocationsPanel />} />
                  <Route path="cost-centers" element={<MasterDataCostCentersPanel />} />
                  <Route path="organization" element={<MasterDataOrgPanel />} />
                  <Route path="fiscal-budget" element={<MasterDataFiscalBudgetPanel />} />
                  <Route path="company" element={<MasterDataCompanyPanel />} />
                  <Route path="procurement" element={<MasterDataProcurementConfigPanel />} />
                  <Route path="approvals" element={<MasterDataApprovalWorkflowsPanel />} />
                  <Route path="employees" element={<MasterDataEmployeesPanel />} />
                  <Route path="suppliers" element={<MasterDataSuppliersPanel />} />
                </Route>
                <Route path="budget" element={<BuyerBudgetPage />} />
                <Route path="reports" element={<BuyerReportsPage />} />
              </Route>
            </Route>
            <Route path="supplier" element={<PortalGate portal="supplier" />}>
              <Route element={<SupplierWorkspaceLayout />}>
                <Route path="dashboard" element={<SupplierDashboardPage />} />
                <Route path="invitations" element={<SupplierInvitationsPage />} />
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
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
