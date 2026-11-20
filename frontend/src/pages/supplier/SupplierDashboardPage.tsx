import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listMyPurchaseOrders } from '../../api/purchase-orders';
import { listSupplierInvitationInbox } from '../../api/sourcing-invitations';
import { listMySupplierQuotations } from '../../api/supplier-quotations';
import { useAuth } from '../../context/AuthContext';
import { useMocks } from '../../config/features';
import { supplierKpis } from '../../data/mock/dashboard';
import { StatCard } from '../../components/ui/StatCard';
import { PageHeader } from '../../components/ui/PageHeader';
import { MockBanner } from '../shared/MockBanner';
import '../../components/ui/ui.css';

export function SupplierDashboardPage() {
  const { session } = useAuth();
  const [invitations, setInvitations] = useState(0);
  const [quotations, setQuotations] = useState(0);
  const [orders, setOrders] = useState(0);

  useEffect(() => {
    if (!session?.token || useMocks) return;
    void (async () => {
      try {
        const [inv, quotes, pos] = await Promise.all([
          listSupplierInvitationInbox(session.token),
          listMySupplierQuotations(session.token),
          listMyPurchaseOrders(session.token),
        ]);
        setInvitations(inv.filter((r) => r.status === 'pending').length);
        setQuotations(quotes.length);
        setOrders(pos.length);
      } catch {
        /* keep zeros */
      }
    })();
  }, [session?.token]);

  const kpis = useMocks
    ? supplierKpis
    : [
        {
          id: 'inv',
          label: 'Pending invitations',
          value: String(invitations),
          hint: 'Sourcing inbox',
        },
        {
          id: 'quotes',
          label: 'Quotations',
          value: String(quotations),
          hint: 'All revisions',
        },
        {
          id: 'po',
          label: 'Issued POs',
          value: String(orders),
          hint: 'Fulfillment',
        },
      ];

  return (
    <>
      {useMocks ? <MockBanner /> : null}
      <PageHeader
        title="Supplier dashboard"
        description="Live counts from portal APIs"
      />
      <div className="ui-grid-4">
        {kpis.map((k) => (
          <StatCard key={k.id} label={k.label} value={k.value} hint={k.hint} />
        ))}
      </div>
      <p className="ui-muted" style={{ marginTop: '1rem' }}>
        <Link to="/supplier/invitations">Invitations</Link>
        {' · '}
        <Link to="/supplier/quotations">Quotations</Link>
        {' · '}
        <Link to="/supplier/purchase-orders">Purchase orders</Link>
      </p>
    </>
  );
}