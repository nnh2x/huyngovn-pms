import {
  useBuyerSuppliersApi,
  type BuyerSupplierLink,
} from '../../api/buyer-suppliers';
import {
  useSourcingInvitationsApi,
} from '../../api/sourcing-invitations';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  Checkbox,
  Empty,
  Flex,
  Spin,
  Table,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';


import { Badge } from '../ui/Badge';

import type { SourcingEventInvitation } from '../../types/sourcing';

type Props = {
  token: string;
  eventId: string;
  onError: (message: string) => void;
};

export function SourcingSuppliersPanel({ token, eventId, onError }: Props) {
  const { listSourcingEventInvitations, inviteSuppliersToSourcingEvent } = useSourcingInvitationsApi();
  const { listBuyerSuppliers } = useBuyerSuppliersApi();

  const [links, setLinks] = useState<BuyerSupplierLink[]>([]);
  const [invites, setInvites] = useState<SourcingEventInvitation[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [supplierLinks, eventInvites] = await Promise.all([
        listBuyerSuppliers(),
        listSourcingEventInvitations(eventId),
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
  }, [token, eventId, onError]);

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
      await inviteSuppliersToSourcingEvent(eventId, ids);
      await load();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Invite failed');
    } finally {
      setBusy(false);
    }
  }

  const inviteColumns: TableColumnsType<SourcingEventInvitation> = useMemo(
    () => [
      {
        title: 'Supplier',
        dataIndex: 'supplierTenantId',
        key: 'supplier',
        render: (id: string) => (
          <Typography.Text type="secondary">{id.slice(0, 8)}…</Typography.Text>
        ),
      },
      {
        title: 'Status',
        key: 'status',
        render: (_, row) => <Badge status={row.status} />,
      },
      {
        title: 'Responded',
        dataIndex: 'respondedAt',
        key: 'respondedAt',
        render: (respondedAt: string | null) =>
          respondedAt ? new Date(respondedAt).toLocaleString() : '—',
      },
    ],
    [],
  );

  if (loading) {
    return <Spin tip="Loading suppliers…" style={{ display: 'block', margin: '1rem 0' }} />;
  }

  const invitedLinkIds = new Set(
    invites.map((i) => i.buyerSupplierRelationshipId),
  );
  const pendingLinks = links.filter((l) => !invitedLinkIds.has(l.id));

  return (
    <Card variant="borderless">
      <Typography.Title level={5} style={{ marginTop: 0 }}>
        Invitations
      </Typography.Title>
      {invites.length === 0 ? (
        <Empty description="No suppliers invited yet." />
      ) : (
        <Table<SourcingEventInvitation>
          columns={inviteColumns}
          dataSource={invites}
          rowKey="id"
          pagination={false}
          size="small"
        />
      )}

      <Typography.Title level={5} style={{ marginTop: 20 }}>
        Invite suppliers
      </Typography.Title>
      {pendingLinks.length === 0 ? (
        <Typography.Text type="secondary">
          All active supplier links already invited.
        </Typography.Text>
      ) : (
        <>
          <Flex vertical gap="small">
            {pendingLinks.map((link) => (
              <Checkbox
                key={link.id}
                checked={selected.has(link.id)}
                onChange={() => toggle(link.id)}
              >
                {link.supplierTenantId.slice(0, 8)}…
                <Typography.Text type="secondary"> · link {link.id.slice(0, 8)}…</Typography.Text>
              </Checkbox>
            ))}
          </Flex>
          <Button
            type="primary"
            disabled={busy || selected.size === 0}
            loading={busy}
            onClick={() => void sendInvites()}
            style={{ marginTop: 12 }}
          >
            Send invitations
          </Button>
        </>
      )}
    </Card>
  );
}