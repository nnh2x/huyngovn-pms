import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  acceptSourcingInvitation,
  declineSourcingInvitation,
  listSupplierInvitationInbox,
} from '../../api/sourcing-invitations';
import { useAuth } from '../../context/AuthContext';
import { useMocks } from '../../config/features';
import { mockInvitations } from '../../data/mock/procurement';
import { Badge } from '../../components/ui/Badge';
import { PageHeader } from '../../components/ui/PageHeader';
import type { SourcingInvitationInboxItem } from '../../types/sourcing';
import '../../components/ui/ui.css';

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' }).format(
      new Date(iso),
    );
  } catch {
    return iso;
  }
}

export function SupplierInvitationsPage() {
  const { session } = useAuth();
  const [rows, setRows] = useState<SourcingInvitationInboxItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      if (useMocks) {
        setRows(
          mockInvitations.map((m, i) => ({
            id: m.id,
            sourcingEventId: `mock-event-${i}`,
            buyerSupplierRelationshipId: 'mock-link',
            supplierTenantId: session.tenantId,
            status:
              m.status === 'invited'
                ? 'pending'
                : (m.status as SourcingInvitationInboxItem['status']),
            invitedByUserId: 'mock',
            respondedAt: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          })),
        );
      } else {
        const data = await listSupplierInvitationInbox(session.token);
        setRows(data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load inbox');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [session?.token, session?.tenantId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function respond(
    id: string,
    action: 'accept' | 'decline',
  ): Promise<void> {
    if (!session?.token || useMocks) return;
    setBusyId(id);
    setError(null);
    try {
      if (action === 'accept') {
        await acceptSourcingInvitation(session.token, id);
      } else {
        await declineSourcingInvitation(session.token, id);
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <PageHeader
        kicker="Supplier / Sourcing"
        title="Sourcing invitations"
        description="Accept invitations to quote on buyer RFQ and RFP events"
      />

      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}
      {loading ? <p className="ui-muted">Loading…</p> : null}

      <section className="ui-data-panel">
        <div className="ui-table-wrap">
          <table className="ui-table">
            <thead>
              <tr>
                <th>Event</th>
                <th>Invited</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.sourcingEventId.slice(0, 8)}…</strong>
                    <p className="ui-muted">
                      Invitation {row.id.slice(0, 8)}…
                    </p>
                  </td>
                  <td>{formatDate(row.createdAt)}</td>
                  <td>
                    <Badge status={row.status} />
                  </td>
                  <td>
                    {row.status === 'pending' ? (
                      <div className="approval-inbox__actions">
                        <button
                          type="button"
                          className="ui-btn ui-btn--primary"
                          disabled={busyId === row.id || useMocks}
                          onClick={() => void respond(row.id, 'accept')}
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          className="ui-btn ui-btn--ghost"
                          disabled={busyId === row.id || useMocks}
                          onClick={() => void respond(row.id, 'decline')}
                        >
                          Decline
                        </button>
                      </div>
                    ) : row.status === 'accepted' ? (
                      <Link
                        to={`/supplier/quotations/new?invitationId=${row.id}`}
                        className="ui-btn ui-btn--primary"
                      >
                        Create quotation
                      </Link>
                    ) : (
                      <span className="ui-muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && rows.length === 0 ? (
          <p className="ui-muted">No invitations in your inbox.</p>
        ) : null}
        {useMocks ? (
          <p className="ui-muted">
            Mock mode — accept/decline disabled. Set VITE_USE_MOCKS=false for
            live API.
          </p>
        ) : null}
      </section>
    </>
  );
}