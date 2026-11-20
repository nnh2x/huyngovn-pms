import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Col, Row, Typography } from 'antd';
import { listMyPurchaseOrders } from '../../api/purchase-orders';
import { listSupplierInvitationInbox } from '../../api/sourcing-invitations';
import { listMySupplierQuotations } from '../../api/supplier-quotations';
import { useAuth } from '../../context/AuthContext';
import { StatCard } from '../../components/ui/StatCard';
import { PageHeader } from '../../components/ui/PageHeader';

export function SupplierDashboardPage() {
  const { session } = useAuth();
  const [invitations, setInvitations] = useState(0);
  const [quotations, setQuotations] = useState(0);
  const [orders, setOrders] = useState(0);

  useEffect(() => {
    if (!session?.token) return;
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

  const kpis = [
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
      <PageHeader
        title="Supplier dashboard"
        description="Live counts from portal APIs"
      />
      <Row gutter={[16, 16]}>
        {kpis.map((k) => (
          <Col xs={24} sm={12} lg={8} key={k.id}>
            <StatCard label={k.label} value={k.value} hint={k.hint} />
          </Col>
        ))}
      </Row>
      <Typography.Paragraph type="secondary" style={{ marginTop: 16 }}>
        <Link to="/supplier/invitations">Invitations</Link>
        {' · '}
        <Link to="/supplier/quotations">Quotations</Link>
        {' · '}
        <Link to="/supplier/purchase-orders">Purchase orders</Link>
      </Typography.Paragraph>
    </>
  );
}