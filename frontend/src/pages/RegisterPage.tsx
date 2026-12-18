import { useAuthApi } from "../api/auth";
import { useState } from "react";
import {
  Link,
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { Alert, App as AntApp, Button, Form, Input } from "antd";
import { LockOutlined, MailOutlined } from "@ant-design/icons";
import { useI18n } from "../i18n/LocaleProvider";
import { useAuth } from "../context/AuthContext";
import { tenantLoginPath, tenantRegisterPath } from "../utils/login-path";
import {
  authErrorMessage,
  payloadFromToken,
  tenantFromToken,
} from "../utils/auth-token";
import { AuthFormContainer } from "../components/auth/AuthFormContainer";
import { AuthLayout } from "../components/auth/AuthLayout";
import type { AuthSession } from "../types/auth";
import { PortalRole } from "../types/enums";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function RegisterPage({ portal = PortalRole.Buyer }: { portal?: PortalRole }) {
  const { register } = useAuthApi();
  const { session, setSession } = useAuth();
  const { t } = useI18n();
  const { notification } = AntApp.useApp();
  const navigate = useNavigate();
  const { tenantId: pathTenantId } = useParams();
  const [searchParams] = useSearchParams();
  // Registration is tenant-scoped by URL only: the Tenant ID always comes
  // from the invitation link (/{tenantId}/register), never from typing.
  const tenantFromLink = (
    pathTenantId ??
    searchParams.get("tenantId") ??
    searchParams.get("tenant_id") ??
    ""
  ).trim();
  const hasTenantLink = tenantFromLink.length > 0;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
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

  const fieldsDisabled = busy || !hasTenantLink;

  function showError(message: string) {
    setError(message);
    notification.error({
      key: `auth-register-error-${message}`,
      message: t("register.errorTitle"),
      description: message,
      duration: 6,
    });
  }

  async function submit(e: { preventDefault(): void }) {
    e.preventDefault();
    const cleanEmail = email.trim();
    const effectiveTenantId = tenantFromLink;
    if (!cleanEmail) return showError(t("login.emailRequired"));
    if (!EMAIL_RE.test(cleanEmail)) return showError(t("login.emailInvalid"));
    if (!effectiveTenantId) return showError(t("login.tenantRequired"));
    if (!UUID_RE.test(effectiveTenantId))
      return showError(t("login.tenantInvalid"));
    if (!password) return showError(t("login.passwordRequired"));
    if (
      password.length < 10 ||
      !/[A-Za-z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      return showError(t("login.passwordWeak"));
    }
    if (confirmPassword !== password)
      return showError(t("login.passwordMismatch"));
    setBusy(true);
    setError(null);
    try {
      const role = portal === "supplier" ? "supplier" : "buyer";
      const res = await register({
        email: cleanEmail,
        password,
        role,
        tenantId: effectiveTenantId,
      });
      if (!res.accessToken) throw new Error("Missing access token");
      const tokenPayload = payloadFromToken(res.accessToken);
      if (tokenPayload?.role && tokenPayload.role !== role) {
        throw new Error(t("login.portalMismatch"));
      }
      const tid =
        res.tenantId ??
        tokenPayload?.tenantId ??
        tenantFromToken(res.accessToken) ??
        effectiveTenantId;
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

  const ownPath = tenantRegisterPath(tenantFromLink || undefined, portal);
  const signInPath = tenantLoginPath(tenantFromLink || undefined, portal);

  return (
    <AuthLayout portal={portal} brandPath={ownPath}>
      <AuthFormContainer
        portal={portal}
        mode="register"
        tenantId={tenantFromLink || undefined}
        disabled={fieldsDisabled}
        footer={
          <div className="auth-form-links">
            <span>{t("register.alreadyHave")}</span>
            <Link className="auth-register-link" to={signInPath}>
              {t("register.signIn")}
            </Link>
          </div>
        }
      >
        <form className="auth-form" onSubmit={(e) => void submit(e)}>
          {!hasTenantLink ? (
            <Alert
              type="warning"
              showIcon
              message={t("register.tenantLinkRequired")}
            />
          ) : null}
          <Form layout="vertical" component={false}>
            <Form.Item label={t("login.email")} htmlFor="register-email">
              <Input
                id="register-email"
                type="email"
                size="large"
                prefix={<MailOutlined aria-hidden="true" />}
                value={email}
                disabled={fieldsDisabled}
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
            <Form.Item
              label={t("login.password")}
              htmlFor="register-password"
              extra={t("login.passwordPolicy")}
            >
              <Input.Password
                id="register-password"
                size="large"
                prefix={<LockOutlined aria-hidden="true" />}
                value={password}
                disabled={fieldsDisabled}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                autoComplete="new-password"
                placeholder={t("login.passwordPh")}
                required
              />
            </Form.Item>
            <Form.Item
              label={t("login.confirmPassword")}
              htmlFor="register-confirm-password"
            >
              <Input.Password
                id="register-confirm-password"
                size="large"
                prefix={<LockOutlined aria-hidden="true" />}
                value={confirmPassword}
                disabled={fieldsDisabled}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (error) setError(null);
                }}
                autoComplete="new-password"
                placeholder={t("login.confirmPassword")}
                required
              />
            </Form.Item>
          </Form>
          <Button
            className="auth-submit"
            type="primary"
            size="large"
            htmlType="submit"
            loading={busy}
            disabled={fieldsDisabled}
          >
            {t("register.submit")}
          </Button>
        </form>
      </AuthFormContainer>
    </AuthLayout>
  );
}

export function BuyerRegisterPage() {
  return <RegisterPage portal={PortalRole.Buyer} />;
}

export function SupplierRegisterPage() {
  return <RegisterPage portal={PortalRole.Supplier} />;
}
