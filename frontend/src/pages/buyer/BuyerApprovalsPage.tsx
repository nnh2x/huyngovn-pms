import { ApprovalInbox } from '../../components/ApprovalInbox';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAuth } from '../../context/AuthContext';
import '../../components/ui/ui.css';

export function BuyerApprovalsPage() {
  const { session, setSession } = useAuth();
  if (!session) return null;

  return (
    <>
      <PageHeader
        kicker="Procurement / Approver"
        title="Approval inbox"
        description="Decide on requests with contextual history and clear authority"
        actions={
          <button type="button" className="ui-btn ui-btn--primary" disabled>
            Review selected
          </button>
        }
      />
      <ApprovalInbox
        session={{
          token: session.token,
          tenantId: session.tenantId,
          email: session.email,
        }}
        onSignOut={() => setSession(null)}
        embedded
        variant="figma"
      />
    </>
  );
}