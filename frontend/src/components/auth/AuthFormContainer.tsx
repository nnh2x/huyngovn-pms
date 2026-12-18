import type { ReactNode } from "react";
import { BankOutlined, ShopOutlined } from "@ant-design/icons";
import { useI18n } from "../../i18n/LocaleProvider";
import { PortalRole } from "../../types/enums";
import { AuthFooter } from "./AuthFooter";
import { AuthPortalSwitcher, type AuthMode } from "./AuthPortalSwitcher";

/**
 * Cardless form column: portal badge + heading, the page's form
 * (`children`), an optional link row (`footer`), the link-card to the
 * other portal, and the auth footer.
 * Width stays inside the 400–440px enterprise form measure.
 */
export function AuthFormContainer({
  portal,
  mode,
  tenantId,
  disabled = false,
  children,
  footer,
}: {
  portal: PortalRole;
  mode: AuthMode;
  tenantId?: string;
  disabled?: boolean;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { t } = useI18n();
  const isSupplier = portal === PortalRole.Supplier;
  const titleKey =
    mode === "register"
      ? isSupplier
        ? "register.supplierHeading"
        : "register.heading"
      : isSupplier
        ? "login.supplierHeading"
        : "login.heading";
  const subKey =
    mode === "register"
      ? isSupplier
        ? "register.supplierSub"
        : "register.sub"
      : isSupplier
        ? "login.supplierSub"
        : "login.sub";

  return (
    <div className="auth-form-container">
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
        <h2>{t(titleKey)}</h2>
        <p>{t(subKey)}</p>
      </div>
      {children}
      {footer}
      <AuthPortalSwitcher
        portal={portal}
        mode={mode}
        tenantId={tenantId}
        disabled={disabled}
      />
      <AuthFooter />
    </div>
  );
}
