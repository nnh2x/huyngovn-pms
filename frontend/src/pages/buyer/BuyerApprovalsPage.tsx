import { Button } from 'antd';
import { ApprovalInbox } from '../../components/ApprovalInbox';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAuth } from '../../context/AuthContext';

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
          <Button type="primary" disabled>
            Review selected
          </Button>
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