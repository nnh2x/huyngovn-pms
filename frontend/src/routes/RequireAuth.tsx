import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import type { PortalRole } from "../types/auth";

export function RequireAuth({ portal }: { portal?: PortalRole }) {
  const { session } = useAuth();
  const { pathname } = useLocation();
  if (!session)
    return (
      <Navigate
        to={pathname.startsWith("/supplier") ? "/supplier/login" : "/login"}
        replace
      />
    );
  if (session.mustChangePassword && pathname !== "/change-password") {
    return <Navigate to="/change-password" replace />;
  }
  if (!session.mustChangePassword && pathname === "/change-password") {
    return (
      <Navigate
        to={
          session.portal === "supplier"
            ? "/supplier/dashboard"
            : "/buyer/dashboard"
        }
        replace
      />
    );
  }
  if (portal && session.portal !== portal) {
    const home =
      session.portal === "supplier"
        ? "/supplier/dashboard"
        : "/buyer/dashboard";
    return <Navigate to={home} replace />;
  }
  return <Outlet />;
}
