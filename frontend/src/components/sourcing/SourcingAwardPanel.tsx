import {
  useSourcingEventsApi,
} from '../../api/sourcing-events';
import {
  useSupplierQuotationsApi,
} from '../../api/supplier-quotations';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Button,
  Card,
  Flex,
  Form,
  Select,
  Table,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';


import { Badge } from '../ui/Badge';
import type {
  QuotationComparison,
  SourcingAward,
  SourcingEventDetail,
} from '../../types/sourcing';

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
  const { upsertSourcingAward, approveSourcingAward, createPurchaseOrdersFromAward } = useSourcingEventsApi();
  const { getSupplierQuotation } = useSupplierQuotationsApi();

  const [selectedQuoteId, setSelectedQuoteId] = useState('');
  const [busy, setBusy] = useState<'save' | 'approve' | 'po' | null>(null);
  const [createdPoIds, setCreatedPoIds] = useState<string[]>([]);

  const quotes = comparison?.quotations ?? [];
  const canEdit = Boolean(comparison?.quotationsOpenedAt);
  const locked = award?.status === 'approved';

  async function awardAllFromQuote(): Promise<void> {
    if (!selectedQuoteId) {
      onError('Pick a submitted quotation.');
      return;
    }
    setBusy('save');
    try {
      const quote = await getSupplierQuotation(selectedQuoteId);
      const amountByEventLine = new Map(
        event.lines.map((l) => [l.id, l.amount]),
      );
      const allocations = quote.lines.map((ql) => ({
        sourcingEventLineId: ql.sourcingEventLineId,
        supplierQuotationId: quote.id,
        supplierQuotationLineId: ql.id,
        awardedAmount:
          amountByEventLine.get(ql.sourcingEventLineId) ?? ql.lineTotal,
      }));
      const next = await upsertSourcingAward(event.id, allocations);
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
      setCreatedPoIds(res.purchaseOrders.map((p) => p.id));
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
      const next = await approveSourcingAward(event.id,
        crypto.randomUUID(),
      );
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
          render: (id: string) => (
            <Typography.Text type="secondary">{id.slice(0, 8)}…</Typography.Text>
          ),
        },
        {
          title: 'Quote line',
          dataIndex: 'supplierQuotationLineId',
          key: 'quoteLine',
          render: (id: string) => (
            <Typography.Text type="secondary">{id.slice(0, 8)}…</Typography.Text>
          ),
        },
        {
          title: 'Awarded',
          dataIndex: 'awardedAmount',
          key: 'awarded',
        },
      ],
      [],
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
            ? `Total awarded: ${award.totalAwardedAmount}`
            : null}
        </Typography.Paragraph>
      ) : (
        <Typography.Text type="secondary">No award draft yet.</Typography.Text>
      )}

      {award && award.allocations.length > 0 ? (
        <Table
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
                label: `${q.documentNumber} (${q.totalAmount} ${q.currency})`,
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

      {createdPoIds.length > 0 ? (
        <Flex vertical gap="small" style={{ marginTop: 12 }}>
          {createdPoIds.map((poId) => (
            <Link key={poId} to={`/buyer/purchase-orders/${poId}`}>
              Open PO {poId.slice(0, 8)}…
            </Link>
          ))}
        </Flex>
      ) : null}
    </Card>
  );
}