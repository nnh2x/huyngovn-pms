import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  App as AntApp,
  Button,
  Card,
  Flex,
  Form,
  Select,
  Space,
  Switch,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { useSourcingEventsApi } from '../../api/sourcing-events';
import { useSupplierQuotationsApi } from '../../api/supplier-quotations';
import { useI18n } from '../../i18n/LocaleProvider';
import type {
  QuotationComparison,
  SourcingAward,
  SourcingEventDetail,
} from '../../types/sourcing';
import { formatMoney } from '../../utils/format';
import { StatusTag } from '../layout/StatusTag';
import { EnterpriseTable } from '../ui/EnterpriseTable';

/** Distinct zone colour per index (golden-angle hue walk, so
 * neighbouring zones never share a colour and repeats only occur
 * after a full trip around the colour wheel). */
function zoneColor(index: number) {
  const hue = Math.round((index * 137.508) % 360);
  return {
    bg: `hsl(${hue}, 65%, 93%)`,
    border: `hsl(${hue}, 65%, 42%)`,
    text: `hsl(${hue}, 65%, 30%)`,
  };
}

type Props = {
  token: string;
  event: SourcingEventDetail;
  comparison: QuotationComparison | null;
  award: SourcingAward | null;
  onUpdated: (award: SourcingAward) => void;
  onError: (message: string) => void;
  onPurchaseOrdersCreated?: () => void;
};

export function SourcingAwardPanel({
  event,
  comparison,
  award,
  onUpdated,
  onError,
  onPurchaseOrdersCreated,
}: Props) {
  const { upsertSourcingAward, approveSourcingAward, createPurchaseOrdersFromAward } =
    useSourcingEventsApi();
  const { getSupplierQuotation } = useSupplierQuotationsApi();
  const { message } = AntApp.useApp();
  const { t, locale } = useI18n();

  const [selectedQuoteId, setSelectedQuoteId] = useState('');
  const [highlightZones, setHighlightZones] = useState(true);
  const [busy, setBusy] = useState<'save' | 'approve' | 'po' | null>(null);
  const [createdPos, setCreatedPos] = useState<{ id: string; documentNumber: string }[]>([]);

  const quotes = comparison?.quotations ?? [];
  const canEdit = Boolean(comparison?.quotationsOpenedAt);
  const locked = award?.status === 'approved';

  const lineById = useMemo(
    () => new Map(event.lines.map((l) => [l.id, l])),
    [event.lines],
  );

  const quoteById = useMemo(
    () => new Map(quotes.map((q) => [q.quotationId, q])),
    [quotes],
  );

  // One colour zone per awarded supplier quotation (first-appearance
  // order) and one per delivery point across the awarded lines.
  const supplierZoneByQuoteId = useMemo(() => {
    const map = new Map<string, ReturnType<typeof zoneColor>>();
    for (const row of award?.allocations ?? []) {
      if (!map.has(row.supplierQuotationId)) {
        map.set(row.supplierQuotationId, zoneColor(map.size));
      }
    }
    return map;
  }, [award]);

  const locationZones = useMemo(() => {
    const zoneById = new Map<string, ReturnType<typeof zoneColor>>();
    const labelById = new Map<string, string>();
    for (const row of award?.allocations ?? []) {
      const line = lineById.get(row.sourcingEventLineId);
      for (const loc of line?.deliveryLocations ?? []) {
        if (!zoneById.has(loc.id)) {
          zoneById.set(loc.id, zoneColor(zoneById.size));
          labelById.set(
            loc.id,
            [loc.code, loc.name].filter(Boolean).join(' · ') || loc.id.slice(0, 8),
          );
        }
      }
    }
    return { zoneById, labelById };
  }, [award, lineById]);

  async function awardAllFromQuote(): Promise<void> {
    if (!selectedQuoteId) {
      onError('Pick a submitted quotation.');
      return;
    }
    setBusy('save');
    try {
      const quote = await getSupplierQuotation(selectedQuoteId);
      const allocations = quote.lines.map((ql) => ({
        sourcingEventLineId: ql.sourcingEventLineId,
        supplierQuotationId: quote.id,
        supplierQuotationLineId: ql.id,
        awardedAmount:
          lineById.get(ql.sourcingEventLineId)?.amount ?? ql.lineTotal,
      }));
      const next = await upsertSourcingAward(event.id, allocations);
      message.success(t('common.saved'));
      onUpdated(next);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Save award failed');
    } finally {
      setBusy(null);
    }
  }

  async function createPos(): Promise<void> {
    setBusy('po');
    try {
      const res = await createPurchaseOrdersFromAward(event.id, {
        idempotencyKey: crypto.randomUUID(),
      });
      setCreatedPos(
        res.purchaseOrders.map((p) => ({
          id: p.id,
          documentNumber: p.documentNumber,
        })),
      );
      message.success(t('common.createdSuccess'));
      onPurchaseOrdersCreated?.();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Create PO failed');
    } finally {
      setBusy(null);
    }
  }

  async function approve(): Promise<void> {
    setBusy('approve');
    try {
      const next = await approveSourcingAward(event.id, crypto.randomUUID());
      message.success(t('common.saved'));
      onUpdated(next);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Approve failed');
    } finally {
      setBusy(null);
    }
  }

  const allocationColumns: TableColumnsType<SourcingAward['allocations'][number]> =
    useMemo(
      () => [
        {
          title: 'Event line',
          dataIndex: 'sourcingEventLineId',
          key: 'eventLine',
          render: (id: string) => {
            const line = lineById.get(id);
            return line
              ? `#${line.lineNumber} — ${line.description}`
              : `#${id.slice(0, 8)}`;
          },
        },
        {
          title: 'Quotation',
          dataIndex: 'supplierQuotationId',
          key: 'quote',
          width: 180,
          render: (id: string) => {
            const zone = highlightZones ? supplierZoneByQuoteId.get(id) : undefined;
            return (
              <span>
                {zone ? (
                  <span
                    style={{
                      display: 'inline-block',
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      backgroundColor: zone.border,
                      marginRight: 8,
                    }}
                  />
                ) : null}
                {quoteById.get(id)?.documentNumber ?? `#${id.slice(0, 8)}`}
              </span>
            );
          },
        },
        {
          title: t('sourcingAward.deliveryPoints'),
          key: 'deliveryPoints',
          width: 300,
          render: (_: unknown, row: SourcingAward['allocations'][number]) => {
            const line = lineById.get(row.sourcingEventLineId);
            const locs = line?.deliveryLocations ?? [];
            if (!locs.length) return '—';
            return (
              <Space wrap size={4}>
                {locs.map((loc) => {
                  const zone = highlightZones
                    ? locationZones.zoneById.get(loc.id)
                    : undefined;
                  return (
                    <Tag
                      key={loc.id}
                      style={
                        zone
                          ? {
                              backgroundColor: zone.bg,
                              color: zone.text,
                              borderColor: zone.border,
                            }
                          : undefined
                      }
                    >
                      <Tooltip
                        title={
                          [loc.name, loc.address].filter(Boolean).join(' — ') ||
                          loc.code ||
                          loc.id
                        }
                      >
                        <span>
                          {loc.code ?? loc.name ?? `#${loc.id.slice(0, 8)}`}
                        </span>
                      </Tooltip>
                    </Tag>
                  );
                })}
              </Space>
            );
          },
        },
        {
          title: 'Awarded',
          dataIndex: 'awardedAmount',
          key: 'awarded',
          align: 'right',
          render: (v: string) => formatMoney(v, 'VND', locale),
        },
      ],
      [lineById, quoteById, locale, highlightZones, supplierZoneByQuoteId, locationZones, t],
    );

  return (
    <Card variant="borderless">
      {!canEdit ? (
        <Typography.Text type="secondary">
          Open quotations on this event before drafting an award.
        </Typography.Text>
      ) : null}

      {award?.status ? (
        <Typography.Paragraph>
          <StatusTag status={award.status} />{' '}
          {award.totalAwardedAmount
            ? `Total awarded: ${formatMoney(award.totalAwardedAmount, 'VND', locale)}`
            : null}
        </Typography.Paragraph>
      ) : (
        <Typography.Text type="secondary">No award draft yet.</Typography.Text>
      )}

      {award && award.allocations.length > 0 ? (
        <>
          <Flex
            justify="space-between"
            align="center"
            wrap
            gap="small"
            style={{ marginBottom: 8 }}
          >
            <span>
              {highlightZones ? (
                <Space wrap size={4}>
                  {[...supplierZoneByQuoteId.entries()].map(([qid, zone]) => (
                    <Tag
                      key={qid}
                      style={{
                        backgroundColor: zone.bg,
                        color: zone.text,
                        borderColor: zone.border,
                      }}
                    >
                      {quoteById.get(qid)?.documentNumber ?? `#${qid.slice(0, 8)}`}
                    </Tag>
                  ))}
                  {[...locationZones.zoneById.entries()].map(([locId, zone]) => (
                    <Tag
                      key={locId}
                      style={{
                        backgroundColor: zone.bg,
                        color: zone.text,
                        borderColor: zone.border,
                      }}
                    >
                      {locationZones.labelById.get(locId) ?? locId.slice(0, 8)}
                    </Tag>
                  ))}
                </Space>
              ) : null}
            </span>
            <Space size="small" align="center">
              <Typography.Text>{t('sourcingAward.highlightZones')}</Typography.Text>
              <Switch
                checked={highlightZones}
                onChange={setHighlightZones}
                aria-label={t('sourcingAward.highlightZones')}
              />
            </Space>
          </Flex>
          <EnterpriseTable
            columns={allocationColumns}
            dataSource={award.allocations.map((row, i) => ({
              ...row,
              key: `${row.sourcingEventLineId}-${i}`,
            }))}
            onRow={(row: SourcingAward['allocations'][number]) => {
              const zone = highlightZones
                ? supplierZoneByQuoteId.get(row.supplierQuotationId)
                : undefined;
              return zone
                ? {
                    style: {
                      backgroundColor: zone.bg,
                      boxShadow: `inset 4px 0 0 ${zone.border}`,
                    },
                  }
                : {};
            }}
            pagination={false}
            size="small"
          />
        </>
      ) : null}

      {canEdit && !locked ? (
        <Flex wrap gap="middle" align="flex-end" style={{ marginTop: 16 }}>
          <Form.Item label="Award all lines to quotation" style={{ marginBottom: 0 }}>
            <Select
              style={{ minWidth: 260 }}
              value={selectedQuoteId || undefined}
              onChange={setSelectedQuoteId}
              placeholder="— Select quote —"
              options={quotes.map((q) => ({
                value: q.quotationId,
                label: `${q.documentNumber} (${formatMoney(q.totalAmount, q.currency, locale)})`,
              }))}
            />
          </Form.Item>
          <Button
            type="primary"
            disabled={busy !== null || !selectedQuoteId}
            loading={busy === 'save'}
            onClick={() => void awardAllFromQuote()}
          >
            Save award draft
          </Button>
          <Button
            type="default"
            disabled={
              busy !== null ||
              !award?.allocations?.length ||
              award.status === 'approved'
            }
            loading={busy === 'approve'}
            onClick={() => void approve()}
          >
            Approve award
          </Button>
        </Flex>
      ) : null}

      {award?.status === 'approved' ? (
        <Button
          type="primary"
          disabled={busy !== null}
          loading={busy === 'po'}
          onClick={() => void createPos()}
          style={{ marginTop: 16 }}
        >
          Create purchase orders
        </Button>
      ) : null}

      {createdPos.length > 0 ? (
        <Flex vertical gap="small" style={{ marginTop: 12 }}>
          {createdPos.map((po) => (
            <Link key={po.id} to={`/buyer/purchase-orders/${po.id}`}>
              {po.documentNumber}
            </Link>
          ))}
        </Flex>
      ) : null}
    </Card>
  );
}
