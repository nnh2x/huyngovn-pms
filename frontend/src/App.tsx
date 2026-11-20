import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AppShell } from './layout/AppShell';
import { BuyerWorkspaceLayout } from './layout/BuyerWorkspaceLayout';
import { SupplierWorkspaceLayout } from './layout/SupplierWorkspaceLayout';
import { LoginPage } from './pages/LoginPage';
import { BuyerApprovalsPage } from './pages/buyer/BuyerApprovalsPage';
import { BuyerDashboardPage } from './pages/buyer/BuyerDashboardPage';
import { BuyerPlaceholderPage } from './pages/buyer/BuyerPlaceholderPage';
import { BuyerPurchaseRequisitionsPage } from './pages/buyer/BuyerPurchaseRequisitionsPage';
import { BuyerPurchaseRequisitionDetailPage } from './pages/buyer/BuyerPurchaseRequisitionDetailPage';
import { BuyerSourcingPage } from './pages/buyer/BuyerSourcingPage';
import { BuyerPurchaseOrdersPage } from './pages/buyer/BuyerPurchaseOrdersPage';
import { BuyerPurchaseOrderDetailPage } from './pages/buyer/BuyerPurchaseOrderDetailPage';
import { BuyerGoodsReceiptsPage } from './pages/buyer/BuyerGoodsReceiptsPage';
import { BuyerGoodsReceiptDetailPage } from './pages/buyer/BuyerGoodsReceiptDetailPage';
import { BuyerInvoiceMatchingPage } from './pages/buyer/BuyerInvoiceMatchingPage';
import { BuyerSupplierInvoiceDetailPage } from './pages/buyer/BuyerSupplierInvoiceDetailPage';
import { SupplierDashboardPage } from './pages/supplier/SupplierDashboardPage';
import { SupplierInvitationsPage } from './pages/supplier/SupplierInvitationsPage';
import { SupplierQuotationsPage } from './pages/supplier/SupplierQuotationsPage';
import { SupplierPurchaseOrdersPage } from './pages/supplier/SupplierPurchaseOrdersPage';
import { SupplierPurchaseOrderDetailPage } from './pages/supplier/SupplierPurchaseOrderDetailPage';
import { PortalGate } from './routes/PortalGate';
import { RequireAuth } from './routes/RequireAuth';
import './components/ui/ui.css';
import './pages/shared/page-widgets.css';

const apiBase = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

type ApiMeta = { product: string; name: string; version: string };

function AppRoutes() {
  const [meta, setMeta] = useState<ApiMeta | null>(null);
  const [health, setHealth] = useState('…');

  useEffect(() => {
    void (async () => {
      try {
        const metaRes = await fetch(`${apiBase}`);
        const metaJson = (await metaRes.json()) as ApiMeta;
        setMeta(metaJson);
        const healthRes = await fetch(`${apiBase}/health`);
        setHealth(healthRes.ok ? 'ok' : `HTTP ${healthRes.status}`);
      } catch {
        setHealth('unreachable');
      }
    })();
  }, []);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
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
                path="purchase-requisitions/:id"
                element={<BuyerPurchaseRequisitionDetailPage />}
              />
              <Route path="approvals" element={<BuyerApprovalsPage />} />
              <Route path="sourcing" element={<BuyerSourcingPage />} />
              <Route
                path="supplier-quotations"
                element={
                  <BuyerPlaceholderPage
                    title="Supplier quotations"
                    description="Compare supplier quotes against RFQ lines."
                    ticket="PMS-89"
                  />
                }
              />
              <Route
                path="evaluation"
                element={
                  <BuyerPlaceholderPage
                    title="Evaluation & award"
                    description="Scoring matrix and award recommendation."
                    ticket="PMS-90"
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
                path="budget"
                element={
                  <BuyerPlaceholderPage
                    title="Budget control"
                    description="Availability, reservations, and ledger."
                    ticket="PMS-84"
                  />
                }
              />
              <Route
                path="reports"
                element={
                  <BuyerPlaceholderPage
                    title="Reports & audit"
                    description="Posting events and procurement KPI exports."
                    ticket="PMS-71"
                  />
                }
              />
              <Route
                path="suppliers"
                element={
                  <BuyerPlaceholderPage
                    title="Suppliers"
                    description="Buyer–supplier relationships & registration."
                    ticket="PMS-84"
                  />
                }
              />
            </Route>
          </Route>
          <Route path="supplier" element={<PortalGate portal="supplier" />}>
            <Route element={<SupplierWorkspaceLayout />}>
              <Route path="dashboard" element={<SupplierDashboardPage />} />
              <Route path="invitations" element={<SupplierInvitationsPage />} />
              <Route path="quotations" element={<SupplierQuotationsPage />} />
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