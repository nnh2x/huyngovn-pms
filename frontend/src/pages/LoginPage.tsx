import { useAuthApi } from "../api/auth";
import { useState } from "react";
import {
  Link,
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { App as AntApp, Button, Form, Input } from "antd";
import {
  ArrowRightOutlined,
  LockOutlined,
  MailOutlined,
} from "@ant-design/icons";
import { useI18n } from "../i18n/LocaleProvider";

import { useAuth } from "../context/AuthContext";
import {
  tenantForgotPath,
  tenantLoginPath,
  tenantRegisterPath,
} from "../utils/login-path";
import {
  authErrorMessage,
  payloadFromToken,
  tenantFromToken,
} from "../utils/auth-token";
import { AuthFormContainer } from "../components/auth/AuthFormContainer";
import { AuthLayout } from "../components/auth/AuthLayout";
import type { AuthSession } from "../types/auth";
import { PortalRole } from "../types/enums";

export function LoginPage({
  portal = PortalRole.Buyer,
}: {
  portal?: PortalRole;
}) {
  const { login, loginSupplier } = useAuthApi();
  const { session, setSession } = useAuth();
  const { t } = useI18n();
  const { notification } = AntApp.useApp();
  const navigate = useNavigate();
  const { tenantId: pathTenantId } = useParams();
  const [searchParams] = useSearchParams();
  const tenantId =
    pathTenantId ??
    searchParams.get("tenantId") ??
    searchParams.get("tenant_id") ??
    "";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (session) {
    if (session.mustChangePassword)
      return <Navigate to="/change-password" replace />;
    const home =
      session.portal === "supplier"
        ? "/supplier/dashboard"
        : "/buyer/dashboard";
    return <Navigate to={home} replace />;
  }

  function showError(message: string) {
    setError(message);
    notification.error({
      key: `auth-login-error-${message}`,
      message: t("login.errorTitle"),
      description: message,
      duration: 6,
    });
  }

  async function submit(e: { preventDefault(): void }) {
    e.preventDefault();
    const cleanEmail = email.trim();
    setBusy(true);
    setError(null);
    try {
      const role = portal === "supplier" ? "supplier" : "buyer";
      const res =
        portal === "supplier"
          ? await loginSupplier({ email: cleanEmail, password })
          : await login({ email: cleanEmail, password });
      if (!res.accessToken) throw new Error("Missing access token");
      const tokenPayload = payloadFromToken(res.accessToken);
      if (tokenPayload?.role && tokenPayload.role !== role) {
        throw new Error(t("login.portalMismatch"));
      }
      const tid =
        res.tenantId ??
        tokenPayload?.tenantId ??
        tenantFromToken(res.accessToken) ??
        tenantId;
      if (!tid) throw new Error("Tenant required");
      const next: AuthSession = {
        token: res.accessToken,
        tenantId: tid,
        email: cleanEmail,
        portal,
        mustChangePassword: res.mustChangePassword ?? false,
      };
      setSession(next);
      navigate(
        res.mustChangePassword
          ? "/change-password"
          : portal === "supplier"
            ? "/supplier/dashboard"
            : "/buyer/dashboard",
      );
    } catch (err) {
      showError(authErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  }

  const ownPath = tenantLoginPath(tenantId, portal);
  const registerPath = tenantRegisterPath(tenantId, portal);
  const forgotPath = tenantForgotPath(tenantId, portal);

  return (
    <AuthLayout portal={portal} brandPath={ownPath}>
      <AuthFormContainer
        portal={portal}
        mode="login"
        tenantId={tenantId || undefined}
        disabled={busy}
        footer={
          <div className="auth-form-links">
            <span>{t("login.noAccount")}</span>
            <Link className="auth-register-link" to={registerPath}>
              {t("login.register")}
            </Link>
          </div>
        }
      >
        <form className="auth-form" onSubmit={(e) => void submit(e)}>
          <Form layout="vertical" component={false}>
            <Form.Item label={t("login.email")} htmlFor="email">
              <Input
                id="email"
                type="email"
                size="large"
                prefix={<MailOutlined aria-hidden="true" />}
                value={email}
                disabled={busy}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                autoComplete="email"
                autoFocus
                inputMode="email"
                spellCheck={false}
                placeholder={t("login.emailPh")}
                required
              />
            </Form.Item>
            <Form.Item label={t("login.password")} htmlFor="password">
              <Input.Password
                id="password"
                size="large"
                prefix={<LockOutlined aria-hidden="true" />}
                value={password}
                disabled={busy}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                autoComplete="current-password"
                placeholder={t("login.passwordPh")}
                required
              />
            </Form.Item>
          </Form>
          <div className="auth-forgot-row">
            <Link className="auth-forgot-link" to={forgotPath}>
              {t("login.forgotPassword")}
            </Link>
          </div>
          <Button
            className="auth-submit"
            type="primary"
            size="large"
            htmlType="submit"
            loading={busy}
            disabled={busy}
          >
            <span className="auth-submit-content">
              <span>{t("login.submit")}</span>
              <ArrowRightOutlined aria-hidden="true" />
            </span>
          </Button>
        </form>
      </AuthFormContainer>
    </AuthLayout>
  );
}

export function BuyerLoginPage() {
  return <LoginPage portal={PortalRole.Buyer} />;
}

export function SupplierLoginPage() {
  return <LoginPage portal={PortalRole.Supplier} />;
}
