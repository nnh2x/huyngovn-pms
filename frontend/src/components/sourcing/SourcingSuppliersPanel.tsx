import { useCallback, useEffect, useState } from 'react';
import { listBuyerSuppliers } from '../../api/buyer-suppliers';
import {
  inviteSuppliersToSourcingEvent,
  listSourcingEventInvitations,
} from '../../api/sourcing-invitations';
import { Badge } from '../ui/Badge';
import type { BuyerSupplierLink } from '../../api/buyer-suppliers';
import type { SourcingEventInvitation } from '../../types/sourcing';

type Props = {
  token: string;
  eventId: string;
  onError: (message: string) => void;
};

export function SourcingSuppliersPanel({ token, eventId, onError }: Props) {
  const [links, setLinks] = useState<BuyerSupplierLink[]>([]);
  const [invites, setInvites] = useState<SourcingEventInvitation[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [supplierLinks, eventInvites] = await Promise.all([
        listBuyerSuppliers(token),
        listSourcingEventInvitations(token, eventId),
      ]);
      setLinks(supplierLinks.filter((l) => l.status === 'active'));
      setInvites(eventInvites);
      const already = new Set(
        eventInvites.map((i) => i.buyerSupplierRelationshipId),
      );
      setSelected(
        new Set(
          supplierLinks
            .filter((l) => l.status === 'active' && !already.has(l.id))
            .map((l) => l.id),
        ),
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to load suppliers');
    } finally {
      setLoading(false);
    }
  }, [token, eventId]);

  useEffect(() => {
    void load();
  }, [load]);

  function toggle(id: string): void {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function sendInvites(): Promise<void> {
    const ids = [...selected];
    if (ids.length === 0) {
      onError('Select at least one supplier link.');
      return;
    }
    setBusy(true);
    try {
      await inviteSuppliersToSourcingEvent(token, eventId, ids);
      await load();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Invite failed');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="ui-muted">Loading suppliers…</p>;

  const invitedLinkIds = new Set(
    invites.map((i) => i.buyerSupplierRelationshipId),
  );
  const pendingLinks = links.filter((l) => !invitedLinkIds.has(l.id));

  return (
    <section className="ui-data-panel">
      <h2 className="ui-section-title">Invitations</h2>
      {invites.length === 0 ? (
        <p className="ui-muted">No suppliers invited yet.</p>
      ) : (
        <InviteTable invites={invites} />
      )}

      <h2 className="ui-section-title" style={{ marginTop: '1.25rem' }}>
        Invite suppliers
      </h2>
      {pendingLinks.length === 0 ? (
        <p className="ui-muted">All active supplier links already invited.</p>
      ) : (
        <>
          <ul className="approval-inbox__timeline">
            {pendingLinks.map((link) => (
              <li key={link.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={selected.has(link.id)}
                    onChange={() => toggle(link.id)}
                  />{' '}
                  {link.supplierTenantId.slice(0, 8)}…
                  <span className="ui-muted"> · link {link.id.slice(0, 8)}…</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="ui-form-actions" style={{ marginTop: '0.75rem' }}>
            <button
              type="button"
              className="ui-btn ui-btn--primary"
              disabled={busy || selected.size === 0}
              onClick={() => void sendInvites()}
            >
              {busy ? 'Sending…' : 'Send invitations'}
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function InviteTable({
  invites,
}: {
  invites: SourcingEventInvitation[];
}) {
  return (
    <div className="ui-table-wrap">
      <table className="ui-table">
        <thead>
          <tr>
            <th>Supplier</th>
            <th>Status</th>
            <th>Responded</th>
          </tr>
        </thead>
        <tbody>
          {invites.map((row) => (
            <tr key={row.id}>
              <td className="ui-muted">{row.supplierTenantId.slice(0, 8)}…</td>
              <td>
                <Badge status={row.status} />
              </td>
              <td>
                {row.respondedAt
                  ? new Date(row.respondedAt).toLocaleString()
                  : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}