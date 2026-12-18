import { useI18n } from "../../i18n/LocaleProvider";
import { ApprovalInbox } from "../../components/ApprovalInbox";
import { PageHeader } from "../../components/ui/PageHeader";
import { useAuth } from "../../context/AuthContext";
import { tenantLoginPath } from "../../utils/login-path";

export function BuyerApprovalsPage() {
  const { session, setSession } = useAuth();
  const { t } = useI18n();
  if (!session) return null;

  return (
    <div className="ws-list ws-list--fill">
      <PageHeader
        kicker={t("kicker.approver")}
        title={t("approvals.title")}
        description={t("approvals.desc")}
      />
      <ApprovalInbox
        session={{
          token: session.token,
          tenantId: session.tenantId,
          email: session.email,
        }}
        onSignOut={() => {
          const target = tenantLoginPath(session.tenantId, "buyer");
          setSession(null);
          window.location.href = target;
        }}
        embedded
        variant="figma"
      />
    </div>
  );
}
