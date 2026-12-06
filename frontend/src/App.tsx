import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AppShell } from './layout/AppShell';
import { BuyerWorkspaceLayout } from './layout/BuyerWorkspaceLayout';
import { SupplierWorkspaceLayout } from './layout/SupplierWorkspaceLayout';
import { LoginPage } from './pages/LoginPage';
import { BuyerApprovalsPage } from './pages/buyer/BuyerApprovalsPage';
import { BuyerDashboardPage } from './pages/buyer/BuyerDashboardPage';
import { BuyerBudgetPage } from './pages/buyer/BuyerBudgetPage';
import { BuyerReportsPage } from './pages/buyer/BuyerReportsPage';
import {
  MasterDataApprovalWorkflowsPanel,
  MasterDataCompanyPanel,
  MasterDataCostCentersPanel,
  MasterDataEmployeesPanel,
  MasterDataFiscalBudgetPanel,
  MasterDataLocationsPanel,
  MasterDataOrgPanel,
  MasterDataProcurementConfigPanel,
  MasterDataSuppliersPanel,
  MasterDataUomPanel,
} from './components/master-data/MasterDataPanels';
import { BuyerMasterDataLayout } from './layout/BuyerMasterDataLayout';
import { BuyerSourcingEventDetailPage } from './pages/buyer/BuyerSourcingEventDetailPage';
import { BuyerSourcingHubPage } from './pages/buyer/BuyerSourcingHubPage';
import { BuyerCreateGrnPage } from './pages/buyer/BuyerCreateGrnPage';
import { BuyerCreatePurchaseRequisitionPage } from './pages/buyer/BuyerCreatePurchaseRequisitionPage';
import { BuyerPurchaseRequisitionsPage } from './pages/buyer/BuyerPurchaseRequisitionsPage';
import { BuyerPurchaseRequisitionDetailPage } from './pages/buyer/BuyerPurchaseRequisitionDetailPage';
import { BuyerCreateRfqPage } from './pages/buyer/BuyerCreateRfqPage';
import { BuyerSourcingPage } from './pages/buyer/BuyerSourcingPage';
import { BuyerPurchaseOrdersPage } from './pages/buyer/BuyerPurchaseOrdersPage';
import { BuyerPurchaseOrderDetailPage } from './pages/buyer/BuyerPurchaseOrderDetailPage';
import { BuyerGoodsReceiptsPage } from './pages/buyer/BuyerGoodsReceiptsPage';
import { BuyerGoodsReceiptDetailPage } from './pages/buyer/BuyerGoodsReceiptDetailPage';
import { BuyerItemMasterPage } from './pages/buyer/BuyerItemMasterPage';
import { BuyerInvoiceMatchingPage } from './pages/buyer/BuyerInvoiceMatchingPage';
import { BuyerSupplierInvoiceDetailPage } from './pages/buyer/BuyerSupplierInvoiceDetailPage';
import { SupplierDashboardPage } from './pages/supplier/SupplierDashboardPage';
import { SupplierInvitationsPage } from './pages/supplier/SupplierInvitationsPage';
import { SupplierQuotationEditorPage } from './pages/supplier/SupplierQuotationEditorPage';
import { SupplierQuotationsPage } from './pages/supplier/SupplierQuotationsPage';
import { SupplierPurchaseOrdersPage } from './pages/supplier/SupplierPurchaseOrdersPage';
import { SupplierPurchaseOrderDetailPage } from './pages/supplier/SupplierPurchaseOrderDetailPage';
import { http } from './api/client';
import { useI18n } from './i18n/LocaleProvider';
import { PortalGate } from './routes/PortalGate';
import { RequireAuth } from './routes/RequireAuth';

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
