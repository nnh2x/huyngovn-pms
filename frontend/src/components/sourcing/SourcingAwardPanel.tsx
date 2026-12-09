import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  App as AntApp,
  Button,
  Card,
  Flex,
  Form,
  Select,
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
import { Badge } from '../ui/Badge';
import { EnterpriseTable } from '../ui/EnterpriseTable';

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
          render: (id: string) =>
            quoteById.get(id)?.documentNumber ?? `#${id.slice(0, 8)}`,
        },
        {
          title: 'Awarded',
          dataIndex: 'awardedAmount',
          key: 'awarded',
          align: 'right',
          render: (v: string) => formatMoney(v, 'VND', locale),
        },
      ],
      [lineById, quoteById, locale],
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
          <Badge status={award.status} />{' '}
          {award.totalAwardedAmount
            ? `Total awarded: ${formatMoney(award.totalAwardedAmount, 'VND', locale)}`
            : null}
        </Typography.Paragraph>
      ) : (
        <Typography.Text type="secondary">No award draft yet.</Typography.Text>
      )}

      {award && award.allocations.length > 0 ? (
        <EnterpriseTable
          columns={allocationColumns}
          dataSource={award.allocations.map((row, i) => ({
            ...row,
            key: `${row.sourcingEventLineId}-${i}`,
          }))}
          pagination={false}
          size="small"
        />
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
