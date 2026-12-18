import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRightOutlined,
  ShopOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import { useI18n } from "../../i18n/LocaleProvider";
import { tenantLoginPath, tenantRegisterPath } from "../../utils/login-path";
import { PortalRole } from "../../types/enums";

export type AuthMode = "login" | "register";

/**
 * Single link-card to the OTHER portal's authentication screen, shown
 * below the form. Pure navigation: preserves the tenant (when the URL
 * carries one) and the current mode (login stays login, register stays
 * register). The current portal needs no control — you are already on it,
 * and the brand panel / form heading name it.
 */
export function AuthPortalSwitcher({
  portal,
  mode,
  tenantId,
  disabled = false,
}: {
  portal: PortalRole;
  mode: AuthMode;
  tenantId?: string;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const targetIsSupplier = portal !== PortalRole.Supplier;
  const target: PortalRole = targetIsSupplier
    ? PortalRole.Supplier
    : PortalRole.Buyer;
  const to =
    mode === "register"
      ? tenantRegisterPath(tenantId, target)
      : tenantLoginPath(tenantId, target);

  const icon: ReactNode = targetIsSupplier ? (
    <ShopOutlined aria-hidden="true" />
  ) : (
    <TeamOutlined aria-hidden="true" />
  );
  const content = (
    <>
      <span
        className={`auth-portal-icon auth-portal-icon--${target}`}
        aria-hidden="true"
      >
        {icon}
      </span>
      <span className="auth-portal-text">
        <span className="auth-portal-name">
          {t(
            targetIsSupplier
              ? "login.switchQuestionSupplier"
              : "login.switchQuestionBuyer",
          )}
        </span>
        <span className="auth-portal-hint">
          {t("auth.accessPortal")}{" "}
          {t(targetIsSupplier ? "auth.supplierPortal" : "auth.buyerPortal")}
        </span>
      </span>
      <ArrowRightOutlined className="auth-portal-arrow" aria-hidden="true" />
    </>
  );
  const className = `auth-portal-card auth-portal-card--${target}${disabled ? " is-disabled" : ""}`;

  return (
    <div className="auth-portal-wrap">
      {disabled ? (
        <span className={className} aria-disabled="true">
          {content}
        </span>
      ) : (
        <Link className={className} to={to}>
          {content}
        </Link>
      )}
    </div>
  );
}
