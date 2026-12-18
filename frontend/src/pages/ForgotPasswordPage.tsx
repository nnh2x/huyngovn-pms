import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { Button } from "antd";
import {
  BankOutlined,
  LockOutlined,
  MailOutlined,
  ShopOutlined,
} from "@ant-design/icons";
import { useI18n } from "../i18n/LocaleProvider";
import { useAuth } from "../context/AuthContext";
import { tenantLoginPath } from "../utils/login-path";
import { AuthLayout } from "../components/auth/AuthLayout";
import { CONTACT_EMAIL } from "../components/auth/AuthFooter";
import { PortalRole } from "../types/enums";

/**
 * Forgot-password recovery screen. The backend has no self-service reset
 * flow yet (no mail delivery), so recovery is handled by the tenant
 * administrator — this screen gives users a working support channel
 * instead of a dead reset form.
 */
function ForgotPasswordPage({
  portal = PortalRole.Buyer,
}: {
  portal?: PortalRole;
}) {
  const isSupplier = portal === PortalRole.Supplier;
  const { session } = useAuth();
  const { t } = useI18n();
  const { tenantId: pathTenantId } = useParams();
  const [searchParams] = useSearchParams();
  const tenantId =
    pathTenantId ??
    searchParams.get("tenantId") ??
    searchParams.get("tenant_id") ??
    "";
  const signInPath = tenantLoginPath(tenantId || undefined, portal);
  const mailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(t("forgot.mailSubject"))}`;

  if (session) {
    if (session.mustChangePassword)
      return <Navigate to="/change-password" replace />;
    const home =
      session.portal === "supplier"
        ? "/supplier/dashboard"
        : "/buyer/dashboard";
    return <Navigate to={home} replace />;
  }

  return (
    <AuthLayout portal={portal} brandPath={signInPath}>
      <div className="auth-forgot">
        <div className="auth-form-heading">
          <span
            className={`auth-portal-icon auth-portal-icon--${portal} auth-form-badge`}
            aria-hidden="true"
          >
            {isSupplier ? (
              <ShopOutlined aria-hidden="true" />
            ) : (
              <BankOutlined aria-hidden="true" />
            )}
          </span>
          <h2>{t("forgot.heading")}</h2>
          <p>{t("forgot.desc")}</p>
        </div>
        <Button
          className="auth-submit"
          type="primary"
          size="large"
          href={mailto}
          icon={<MailOutlined aria-hidden="true" />}
        >
          {CONTACT_EMAIL}
        </Button>
        <div className="auth-form-links">
          <LockOutlined aria-hidden="true" />
          <Link className="auth-register-link" to={signInPath}>
            {t("register.signIn")}
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}

export function BuyerForgotPasswordPage() {
  return <ForgotPasswordPage portal={PortalRole.Buyer} />;
}

export function SupplierForgotPasswordPage() {
  return <ForgotPasswordPage portal={PortalRole.Supplier} />;
}
