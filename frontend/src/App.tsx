import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AppShell } from './layout/AppShell';
import { LoginPage } from './pages/LoginPage';
import { BuyerApprovalsPage } from './pages/buyer/BuyerApprovalsPage';
import { BuyerDashboardPage } from './pages/buyer/BuyerDashboardPage';
import { BuyerPlaceholderPage } from './pages/buyer/BuyerPlaceholderPage';
import { BuyerPurchaseRequisitionsPage } from './pages/buyer/BuyerPurchaseRequisitionsPage';
import { BuyerPurchaseRequisitionDetailPage } from './pages/buyer/BuyerPurchaseRequisitionDetailPage';
import { BuyerSourcingPage } from './pages/buyer/BuyerSourcingPage';
import { SupplierDashboardPage } from './pages/supplier/SupplierDashboardPage';
import { SupplierInvitationsPage } from './pages/supplier/SupplierInvitationsPage';
import { SupplierQuotationsPage } from './pages/supplier/SupplierQuotationsPage';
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
              path="budget"
              element={
                <BuyerPlaceholderPage
                  title="Ngân sách"
                  description="Budget availability & ledger views."
                  ticket="PMS-84"
                />
              }
            />
            <Route
              path="suppliers"
              element={
                <BuyerPlaceholderPage
                  title="Nhà cung cấp"
                  description="Buyer–supplier relationships & registration."
                  ticket="PMS-84"
                />
              }
            />
            <Route
              path="purchase-orders"
              element={
                <BuyerPlaceholderPage
                  title="Purchase orders"
                  description="PO issuance & tracking."
                  ticket="PMS-85"
                />
              }
            />
          </Route>
          <Route path="supplier" element={<PortalGate portal="supplier" />}>
            <Route path="dashboard" element={<SupplierDashboardPage />} />
            <Route path="invitations" element={<SupplierInvitationsPage />} />
            <Route path="quotations" element={<SupplierQuotationsPage />} />
            <Route
              path="purchase-orders"
              element={
                <BuyerPlaceholderPage
                  title="Đơn mua hàng"
                  description="Supplier PO confirmation."
                  ticket="PMS-85"
                />
              }
            />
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