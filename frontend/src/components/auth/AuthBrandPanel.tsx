import type { ReactNode } from "react";
import {
  AuditOutlined,
  CarOutlined,
  FileSearchOutlined,
  FileTextOutlined,
  FormOutlined,
  MailOutlined,
  ReconciliationOutlined,
  SafetyCertificateOutlined,
  ShoppingOutlined,
} from "@ant-design/icons";
import { useI18n } from "../../i18n/LocaleProvider";
import { tenantLoginPath } from "../../utils/login-path";
import { PortalRole } from "../../types/enums";

type WorkflowStep = {
  icon: ReactNode;
  labelKey: Parameters<ReturnType<typeof useI18n>["t"]>[0];
};

const BUYER_WORKFLOW: WorkflowStep[] = [
  { icon: <FileTextOutlined aria-hidden="true" />, labelKey: "login.stepPr" },
  {
    icon: <AuditOutlined aria-hidden="true" />,
    labelKey: "login.stepApproval",
  },
  {
    icon: <FileSearchOutlined aria-hidden="true" />,
    labelKey: "login.stepSourcing",
  },
  { icon: <ShoppingOutlined aria-hidden="true" />, labelKey: "login.stepPo" },
  {
    icon: <ReconciliationOutlined aria-hidden="true" />,
    labelKey: "login.stepMatch",
  },
];

const SUPPLIER_WORKFLOW: WorkflowStep[] = [
  {
    icon: <MailOutlined aria-hidden="true" />,
    labelKey: "login.supplierStepInvitations",
  },
  {
    icon: <FormOutlined aria-hidden="true" />,
    labelKey: "login.supplierStepQuotations",
  },
  {
    icon: <ShoppingOutlined aria-hidden="true" />,
    labelKey: "login.supplierStepOrders",
  },
  {
    icon: <CarOutlined aria-hidden="true" />,
    labelKey: "login.supplierStepDelivery",
  },
];

/** Left branding panel (desktop only). The mobile layout shows just the
 * compact brand row from AuthLayout instead. */
export function AuthBrandPanel({
  portal,
  brandPath,
}: {
  portal: PortalRole;
  brandPath?: string;
}) {
  const { t } = useI18n();
  const isSupplier = portal === PortalRole.Supplier;
  const steps = isSupplier ? SUPPLIER_WORKFLOW : BUYER_WORKFLOW;
  const href = brandPath ?? tenantLoginPath(undefined, portal);

  return (
    <section className="auth-brand-panel" aria-labelledby="auth-title">
      <a className="auth-brand" href={href} aria-label="PMS home">
        <span className="auth-brand-mark" aria-hidden="true">
          P
        </span>
        <span className="auth-brand-text">
          <span className="auth-brand-name">{t("login.brand")}</span>
          <span className="auth-brand-subtitle">{t("auth.brandSubtitle")}</span>
        </span>
      </a>
      <div className="auth-hero-copy">
        <p className="auth-portal-kicker">
          {t(isSupplier ? "auth.supplierPortal" : "auth.buyerPortal")}
        </p>
        <h1 id="auth-title">
          {t(isSupplier ? "login.supplierHeroTitle" : "login.heroTitle")
            .split("\n")
            .map((line, i) => (
              <span key={line}>
                {i > 0 ? <br /> : null}
                {line}
              </span>
            ))}
        </h1>
        <p className="auth-lede">
          {t(isSupplier ? "login.supplierLede" : "login.lede")}
        </p>
        <div className="auth-workflow-card">
          <div className="auth-workflow-head">
            <span>{t("login.workflowLabel")}</span>
          </div>
          <ol className="auth-workflow">
            {steps.map((step, i) => (
              <li key={step.labelKey} className="auth-workflow-item">
                <span className="auth-workflow-icon" aria-hidden="true">
                  {step.icon}
                </span>
                <span className="auth-workflow-label">{t(step.labelKey)}</span>
                <span className="auth-workflow-step" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className="auth-hero-note">
        <SafetyCertificateOutlined aria-hidden="true" />
        <span>{t("login.note")}</span>
      </div>
    </section>
  );
}
