import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  App as AntApp,
  Button,
  Card,
  Checkbox,
  Flex,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import {
  useBuyerSuppliersApi,
  type BuyerSupplierLink,
} from '../../api/buyer-suppliers';
import { useBuyerSupplierDirectoryApi } from '../../api/buyer-supplier-directory';
import { useSourcingInvitationsApi } from '../../api/sourcing-invitations';
import { useI18n } from '../../i18n/LocaleProvider';
import type { SourcingEventInvitation } from '../../types/sourcing';
import { formatDate, formatSupplierName } from '../../utils/format';
import { Badge } from '../ui/Badge';
import { EmptyState } from '../ui/EmptyState';
import { EnterpriseTable } from '../ui/EnterpriseTable';
import { LoadingSkeleton } from '../ui/LoadingSkeleton';

type Props = {
  token: string;
  eventId: string;
  onError: (message: string) => void;
};

export function SourcingSuppliersPanel({ token, eventId, onError }: Props) {
  const { listSourcingEventInvitations, inviteSuppliersToSourcingEvent } =
    useSourcingInvitationsApi();
  const { listBuyerSuppliers } = useBuyerSuppliersApi();
  const { listBuyerSupplierDirectory } = useBuyerSupplierDirectoryApi();
  const { message } = AntApp.useApp();
  const { t, locale } = useI18n();

  const [links, setLinks] = useState<BuyerSupplierLink[]>([]);
  // Invite candidates: active links plus approved directory suppliers
  // without a link yet (keyed "link:<id>" / "profile:<id>").
  const [candidates, setCandidates] = useState<
    { key: string; linkId?: string; profileId?: string; name: string; taxId?: string }[]
  >([]);
  const [invites, setInvites] = useState<SourcingEventInvitation[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [supplierLinks, eventInvites, directory] = await Promise.all([
        listBuyerSuppliers(),
        listSourcingEventInvitations(eventId),
        listBuyerSupplierDirectory().catch(() => []),
      ]);
      const activeLinks = supplierLinks.filter((l) => l.status === 'active');
      setLinks(activeLinks);
      setInvites(eventInvites);
      const linkedProfileIds = new Set(
        activeLinks.map((l) => l.supplierProfileId).filter(Boolean),
      );
      const allCandidates: {
        key: string;
        linkId?: string;
        profileId?: string;
        name: string;
        taxId?: string;
      }[] = [
        ...activeLinks.map((link) => ({
          key: `link:${link.id}`,
          linkId: link.id,
          profileId: link.supplierProfileId,
          name: formatSupplierName(link, link.supplierTenantId),
          taxId: link.taxId,
        })),
        ...directory
          .filter(
            (entry) =>
              entry.status === 'approved' && !linkedProfileIds.has(entry.id),
          )
          .map((entry) => ({
            key: `profile:${entry.id}`,
            profileId: entry.id,
            name: entry.legalName,
            taxId: entry.taxId,
          })),
      ];
      setCandidates(allCandidates);
      const linkById = new Map(activeLinks.map((l) => [l.id, l]));
      const invitedLinkIds = new Set(
        eventInvites.map((i) => i.buyerSupplierRelationshipId),
      );
      const invitedProfileIds = new Set(
        eventInvites
          .map((i) => linkById.get(i.buyerSupplierRelationshipId)?.supplierProfileId)
          .filter(Boolean) as string[],
      );
      setSelected(
        new Set(
          allCandidates
            .filter(
              (c) =>
                !(c.linkId && invitedLinkIds.has(c.linkId)) &&
                !(c.profileId && invitedProfileIds.has(c.profileId)),
            )
            .map((c) => c.key),
        ),
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to load suppliers');
    } finally {
      setLoading(false);
    }
  }, [token, eventId, onError, listBuyerSuppliers, listBuyerSupplierDirectory, listSourcingEventInvitations]);

  useEffect(() => {
    void load();
  }, [load]);

  const linkByTenant = useMemo(() => {
    const map = new Map<string, BuyerSupplierLink>();
    for (const l of links) map.set(l.supplierTenantId, l);
    return map;
  }, [links]);

  function toggle(id: string): void {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function sendInvites(): Promise<void> {
    const linkIds = [...selected]
      .filter((k) => k.startsWith('link:'))
      .map((k) => k.slice(5));
    const profileIds = [...selected]
      .filter((k) => k.startsWith('profile:'))
      .map((k) => k.slice(8));
    if (linkIds.length + profileIds.length === 0) {
      onError('Select at least one supplier.');
      return;
    }
    setBusy(true);
    try {
      await inviteSuppliersToSourcingEvent(eventId, linkIds, profileIds);
      message.success(t('common.saved'));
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
        title: t('po.col.supplier'),
        dataIndex: 'supplierTenantId',
        key: 'supplier',
        render: (id: string) =>
          formatSupplierName(linkByTenant.get(id), id),
      },
      {
        title: t('common.status'),
        key: 'status',
        render: (_, row) => <Badge status={row.status} />,
      },
      {
        title: 'Responded',
        dataIndex: 'respondedAt',
        key: 'respondedAt',
        render: (respondedAt: string | null) =>
          formatDate(respondedAt, locale, true),
      },
    ],
    [linkByTenant, t, locale],
  );

  if (loading) {
    return (
      <LoadingSkeleton variant="panel" tableRows={5} tableColumns={3} size="small" />
    );
  }

  const invitedLinkIds = new Set(
    invites.map((i) => i.buyerSupplierRelationshipId),
  );
  const invitedProfileIds = new Set(
    invites
      .map(
        (i) =>
          links.find((l) => l.id === i.buyerSupplierRelationshipId)
            ?.supplierProfileId,
      )
      .filter(Boolean) as string[],
  );
  const pendingLinks = candidates.filter(
    (c) =>
      !(c.linkId && invitedLinkIds.has(c.linkId)) &&
      !(c.profileId && invitedProfileIds.has(c.profileId)),
  );

  return (
    <Card variant="borderless">
      <Typography.Title level={5} style={{ marginTop: 0 }}>
        Invitations
      </Typography.Title>
      {invites.length === 0 ? (
        <EmptyState title="No suppliers invited yet." />
      ) : (
        <EnterpriseTable<SourcingEventInvitation>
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
          All approved suppliers already invited.
        </Typography.Text>
      ) : (
        <>
          <Flex vertical gap="small">
            {pendingLinks.map((link) => (
              <Checkbox
                key={link.key}
                checked={selected.has(link.key)}
                onChange={() => toggle(link.key)}
              >
                {link.name}
                {link.taxId ? (
                  <Typography.Text type="secondary"> · {link.taxId}</Typography.Text>
                ) : null}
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
