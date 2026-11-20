import { ApprovalInbox } from '../../components/ApprovalInbox';
import { useAuth } from '../../context/AuthContext';
import { PageHeader } from '../../components/ui/PageHeader';
import '../../styles/legacy-inbox.css';

export function BuyerApprovalsPage() {
  const { session, setSession } = useAuth();
  if (!session) return null;

  return (
    <>
      <PageHeader
        title="Phê duyệt"
        description="Inbox theo user — đã nối API PMS-44. Layout Figma: PMS-77/80."
      />
      <ApprovalInbox
        session={{
          token: session.token,
          tenantId: session.tenantId,
          email: session.email,
        }}
        onSignOut={() => setSession(null)}
        embedded
      />
    </>
  );
}