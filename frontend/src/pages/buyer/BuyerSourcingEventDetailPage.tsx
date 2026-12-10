import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Result,
  Space,
  Table,
  Tabs,
  Typography,
} from 'antd';
import type { TableColumnsType, TabsProps } from 'antd';
import {
  useSourcingEventsApi,
} from '../../api/sourcing-events';
import { useAuth } from '../../context/AuthContext';
import { SourcingAwardPanel } from '../../components/sourcing/SourcingAwardPanel';
import { SourcingSuppliersPanel } from '../../components/sourcing/SourcingSuppliersPanel';
import { StatusTag } from '../../components/layout/StatusTag';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { PageHeader } from '../../components/ui/PageHeader';
import type { PurchaseOrderListItem } from '../../types/purchase-order';
import type {
  QuotationComparison,
  SourcingAward,
  SourcingEvaluationResult,
  SourcingEventDetail,
} from '../../types/sourcing';
import { useSupplierLookup } from '../../hooks/useSupplierLookup';
import { useI18n } from '../../i18n/LocaleProvider';
import { formatDate, formatMoney } from '../../utils/format';

import { SourcingEventTab } from '../../types/enums';

type TabKey = SourcingEventTab;

export function BuyerSourcingEventDetailPage() {
  const { getSourcingEvent, getQuotationComparison, getEvaluationResults, getSourcingAward, openSourcingQuotations, listPurchaseOrdersForSourcingEvent } = useSourcingEventsApi();

  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = (searchParams.get('tab') as TabKey) || SourcingEventTab.Overview;
  const { session } = useAuth();
  const { t, locale } = useI18n();
  const { getSupplierLabel } = useSupplierLookup();
  const [event, setEvent] = useState<SourcingEventDetail | null>(null);
  const [comparison, setComparison] = useState<QuotationComparison | null>(null);
  const [results, setResults] = useState<SourcingEvaluationResult[]>([]);
  const [award, setAward] = useState<SourcingAward | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [openBusy, setOpenBusy] = useState(false);
  const [eventPos, setEventPos] = useState<PurchaseOrderListItem[]>([]);

  const load = useCallback(async () => {
    if (!session?.token || !id) return;
    setLoading(true);
    setError(null);
    try {
      const ev = await getSourcingEvent(id);
      setEvent(ev);
      const [cmp, rank, aw] = await Promise.all([
        getQuotationComparison(id).catch(() => null),
        getEvaluationResults(id).catch(() => []),
        getSourcingAward(id),
      ]);
      setComparison(cmp);
      setResults(rank);
      setAward(aw);
      const pos = await listPurchaseOrdersForSourcingEvent(id,
      ).catch(() => []);
      setEventPos(pos);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load failed');
      setEvent(null);
    } finally {
      setLoading(false);
    }
  }, [session?.token, id]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!event) return;
    const expected = `/buyer/${event.eventType}/${event.id}`;
    if (location.pathname !== expected) {
      void navigate(`${expected}${location.search}`, { replace: true });
    }
  }, [event, location.pathname, location.search, navigate]);

  async function openQuotations(): Promise<void> {
    if (!session?.token || !id) return;
    setOpenBusy(true);
    setError(null);
    try {
      await openSourcingQuotations(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Open quotations failed');
    } finally {
      setOpenBusy(false);
    }
  }

  const eventLineColumns: TableColumnsType<SourcingEventDetail['lines'][number]> =
    useMemo(
      () => [
        { title: '#', dataIndex: 'lineNumber', width: 56 },
        { title: 'Description', dataIndex: 'description' },
        { title: 'Amount', dataIndex: 'amount', align: 'right' },
      ],
      [],
    );

  const quoteColumns: TableColumnsType<
    NonNullable<QuotationComparison>['quotations'][number]
  > = useMemo(
    () => [
      { title: 'Quote', dataIndex: 'documentNumber' },
      { title: 'Total', dataIndex: 'totalAmount', align: 'right' },
      {
        title: 'Price rank',
        dataIndex: 'priceRank',
        render: (v) => v ?? '—',
      },
      {
        title: 'Supplier',
        dataIndex: 'supplierTenantId',
        render: (v: string) => getSupplierLabel(v),
      },
    ],
    [getSupplierLabel],
  );

  const evalColumns: TableColumnsType<SourcingEvaluationResult> = useMemo(
    () => [
      {
        title: 'Rank',
        key: 'rank',
        width: 72,
        render: (_, __, index) => index + 1,
      },
      { title: 'Quote', dataIndex: 'documentNumber' },
      { title: 'Weighted score', dataIndex: 'weightedTotal', align: 'right' },
    ],
    [],
  );

  if (loading) {
    return (
      <LoadingSkeleton variant="detail" back={false} tabs={5} summaryItems={4} tableRows={4} tableColumns={4} sections={1} />
    );
  }

  if (!event) {
    return (
      <Result
        status="error"
        title="Could not load sourcing event"
        subTitle={error ?? 'Not found'}
        extra={
          <Link to="/buyer/rfq">
            <Button type="primary">{t('sourcing.backRfq')}</Button>
          </Link>
        }
      />
    );
  }

  const overviewPanel = (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Card title="Event summary" size="small" variant="borderless">
        <Descriptions column={{ xs: 1, md: 2 }} size="small">
          <Descriptions.Item label="Type">
            {event.eventType.toUpperCase()}
          </Descriptions.Item>
          <Descriptions.Item label="Status">
            <StatusTag status={event.status} />
          </Descriptions.Item>
          <Descriptions.Item label="Response deadline">
            {formatDate(event.responseDeadline, locale, true)}
          </Descriptions.Item>
          <Descriptions.Item label="Total">
            {formatMoney(event.totalAmount, 'VND', locale)}
          </Descriptions.Item>
        </Descriptions>
      </Card>
      <Card title="Lines" variant="borderless">
        <Table
          rowKey="id"
          size="middle"
          pagination={false}
          columns={eventLineColumns}
          dataSource={event.lines}
          scroll={{ x: 'max-content' }}
        />
      </Card>
      {eventPos.length > 0 ? (
        <Card title="Purchase orders from this event" variant="borderless">
          <Space direction="vertical">
            {eventPos.map((po) => (
              <Space key={po.id}>
                <Link to={`/buyer/purchase-orders/${po.id}`}>
                  {po.documentNumber}
                </Link>
                <StatusTag status={po.status} />
              </Space>
            ))}
          </Space>
        </Card>
      ) : null}
    </Space>
  );

  const quotesPanel = (
    <Card variant="borderless">
      {!comparison?.quotationsOpenedAt ? (
        <Typography.Text type="secondary">
          Quotations not opened yet — comparison available after opening.
        </Typography.Text>
      ) : (
        <Table
          rowKey="quotationId"
          size="middle"
          pagination={false}
          columns={quoteColumns}
          dataSource={comparison.quotations}
          scroll={{ x: 'max-content' }}
        />
      )}
    </Card>
  );

  const evaluationPanel = (
    <Card variant="borderless">
      {results.length === 0 ? (
        <Typography.Text type="secondary">No scored quotations yet.</Typography.Text>
      ) : (
        <Table
          rowKey="quotationId"
          size="middle"
          pagination={false}
          columns={evalColumns}
          dataSource={results}
          scroll={{ x: 'max-content' }}
        />
      )}
    </Card>
  );

  const tabItems: TabsProps['items'] = [
    { key: SourcingEventTab.Overview, label: 'Overview', children: overviewPanel },
    {
      key: SourcingEventTab.Suppliers,
      label: 'Suppliers',
      children:
        session?.token != null ? (
          <SourcingSuppliersPanel
            token={session.token}
            eventId={event.id}
            onError={setError}
          />
        ) : null,
    },
    { key: SourcingEventTab.Quotes, label: 'Quote comparison', children: quotesPanel },
    { key: SourcingEventTab.Evaluation, label: 'Evaluation', children: evaluationPanel },
    {
      key: SourcingEventTab.Award,
      label: 'Award',
      children:
        session?.token != null ? (
          <SourcingAwardPanel
            token={session.token}
            event={event}
            comparison={comparison}
            award={award}
            onUpdated={setAward}
            onError={setError}
            onPurchaseOrdersCreated={() => void load()}
          />
        ) : null,
    },
  ];

  return (
    <div className="ws-list">
      <PageHeader
        kicker={event.eventType === 'rfp' ? t('kicker.rfp') : t('kicker.rfq')}
        title={event.documentNumber}
        description={event.title}
        actions={
          <Space wrap>
            {!event.quotationsOpenedAt ? (
              <Button type="primary" loading={openBusy} onClick={() => void openQuotations()}>
                Open quotations
              </Button>
            ) : null}
            <Link to={`/buyer/${event.eventType}`}>
              <Button>
                {event.eventType === 'rfp' ? t('sourcing.backRfp') : t('sourcing.backRfq')}
              </Button>
            </Link>
          </Space>
        }
      />

      {error ? (
        <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
      ) : null}

      <Tabs
        activeKey={tab}
        onChange={(next) => setSearchParams({ tab: next })}
        items={tabItems}
      />
    </div>
  );
}