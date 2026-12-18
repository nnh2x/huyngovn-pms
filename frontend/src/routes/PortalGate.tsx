import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import type { PortalRole } from "../types/auth";

export function PortalGate({ portal }: { portal: PortalRole }) {
  const { session } = useAuth();
  if (!session)
    return (
      <Navigate
        to={portal === "supplier" ? "/supplier/login" : "/login"}
        replace
      />
    );
  if (session.portal !== portal) {
    const home =
      session.portal === "supplier"
        ? "/supplier/dashboard"
        : "/buyer/dashboard";
    return <Navigate to={home} replace />;
  }
  return <Outlet />;
}
