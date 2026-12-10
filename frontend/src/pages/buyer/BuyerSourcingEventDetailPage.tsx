import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Alert,
  Avatar,
  Button,
  Card,
  Descriptions,
  Modal,
  Result,
  Segmented,
  Select,
  Tag,
  Space,
  Table,
  Tabs,
  Typography,
} from 'antd';
import type { TableColumnsType, TabsProps } from 'antd';
import { NegotiationTrendChart } from '../../components/sourcing/comparison/NegotiationTrendChart';
import { SupplierCostBreakdownChart } from '../../components/sourcing/comparison/SupplierCostBreakdownChart';
import { NegotiationSummaryCards } from '../../components/sourcing/comparison/NegotiationSummaryCards';
import { SupplierComparisonTable } from '../../components/sourcing/comparison/SupplierComparisonTable';
import { SupplierNegotiationDrawer } from '../../components/sourcing/comparison/SupplierNegotiationDrawer';
import {
  buildCompareRows,
  maxRound,
  type PriceMetric,
} from '../../utils/negotiationTrend';
import {
  useSourcingEventsApi,
} from '../../api/sourcing-events';
import { usePurchaseRequisitionsApi } from '../../api/purchase-requisitions';
import { useBudgetAccountsApi, type BudgetAccount } from '../../api/budget-accounts';
import { useItemsApi } from '../../api/items';
import { useDeliveryLocationsApi, type DeliveryLocationListItem } from '../../api/delivery-locations';
import { useBuyerSuppliersApi } from '../../api/buyer-suppliers';
import { useBuyerSupplierDirectoryApi } from '../../api/buyer-supplier-directory';
import { useSourcingInvitationsApi } from '../../api/sourcing-invitations';
import { useSupplierQuotationsApi } from '../../api/supplier-quotations';
import { FullscreenOutlined, SendOutlined } from '@ant-design/icons';
import { useAuth } from '../../context/AuthContext';
import { SourcingAwardPanel } from '../../components/sourcing/SourcingAwardPanel';
import { SourcingSuppliersPanel } from '../../components/sourcing/SourcingSuppliersPanel';
import { SourcingSupplierQuotesPanel } from '../../components/sourcing/SourcingSupplierQuotesPanel';
import { StatusTag } from '../../components/layout/StatusTag';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { PageHeader } from '../../components/ui/PageHeader';
import type { ItemMaster } from '../../types/item';
import type { PurchaseOrderListItem } from '../../types/purchase-order';
import type { PurchaseRequisitionDetail } from '../../types/purchase-requisition';
import type {
  PriceTrend,
  QuotationComparison,
  QuotationNegotiationHistoryEntry,
  SourcingAward,
  SupplierQuotationDetail,
  SourcingEvaluationResult,
  SourcingEventDetail,
} from '../../types/sourcing';
import { useSupplierLookup } from '../../hooks/useSupplierLookup';
import { useI18n } from '../../i18n/LocaleProvider';
import { formatDate, formatMoney } from '../../utils/format';

import { SourcingEventTab } from '../../types/enums';

type TabKey = SourcingEventTab;

export function BuyerSourcingEventDetailPage() {
  const { getSourcingEvent, getQuotationComparison, getPriceTrend, getEvaluationResults, getSourcingAward, openSourcingQuotations, listPurchaseOrdersForSourcingEvent } = useSourcingEventsApi();
  const { getPurchaseRequisition } = usePurchaseRequisitionsApi();
  const { listBudgetAccounts } = useBudgetAccountsApi();
  const { listItems } = useItemsApi();
  const { listActiveDeliveryLocations } = useDeliveryLocationsApi();
  const { listBuyerSuppliers } = useBuyerSuppliersApi();
  const { listBuyerSupplierDirectory } = useBuyerSupplierDirectoryApi();
  const { listSourcingEventInvitations, inviteSuppliersToSourcingEvent } = useSourcingInvitationsApi();
  const { listSupplierQuotationsByEvent } = useSupplierQuotationsApi();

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
  const [sendBusy, setSendBusy] = useState(false);
  const [eventPos, setEventPos] = useState<PurchaseOrderListItem[]>([]);
  const [trendData, setTrendData] = useState<PriceTrend | null>(null);
  const [trendLineId, setTrendLineId] = useState<string | undefined>(undefined);
  const [trendFullscreen, setTrendFullscreen] = useState(false);
  const [trendMetric, setTrendMetric] = useState<PriceMetric>('split');
  const [trendSuppliers, setTrendSuppliers] = useState<string[] | undefined>(undefined);
  const [trendRound, setTrendRound] = useState<number | 'all'>('all');
  const [drawerQuoteId, setDrawerQuoteId] = useState<string | null>(null);
  const [trendScale, setTrendScale] = useState<'linear' | 'log'>('linear');
  const [supplierQuotes, setSupplierQuotes] = useState<SupplierQuotationDetail[]>([]);
  const [supplierQuotesOpenedAt, setSupplierQuotesOpenedAt] = useState<string | null>(null);
  /** Linked PR details + lookup tables used to enrich the Overview tab
   * (source PR, budget account, item name per line). */
  const [prDetails, setPrDetails] = useState<Record<string, PurchaseRequisitionDetail>>({});
  const [budgetById, setBudgetById] = useState<Record<string, BudgetAccount>>({});
  const [itemById, setItemById] = useState<Record<string, ItemMaster>>({});
  const [deliveryLocationById, setDeliveryLocationById] = useState<Record<string, DeliveryLocationListItem>>({});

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
      const trend = await getPriceTrend(id).catch(() => null);
      setTrendData(trend);
      if (trend?.sourcingEventLineId) {
        setTrendLineId(trend.sourcingEventLineId);
      }
      setResults(rank);
      setAward(aw);
      const pos = await listPurchaseOrdersForSourcingEvent(id,
      ).catch(() => []);
      setEventPos(pos);
      const sq = await listSupplierQuotationsByEvent(id).catch(() => null);
      setSupplierQuotes(sq?.quotations ?? []);
      setSupplierQuotesOpenedAt(sq?.quotationsOpenedAt ?? null);

      // Enrichment fetches (best-effort): distinct linked PRs, budget
      // account directory and item catalog for line-level display.
      const prIds = [
        ...new Set(
          ev.lines
            .map((l) => l.purchaseRequisitionId)
            .filter((v): v is string => Boolean(v)),
        ),
      ];
      const [prList, budgets, items, deliveryLocations] = await Promise.all([
        Promise.all(
          prIds.map((prId) =>
            getPurchaseRequisition(prId)
              .then((detail) => [prId, detail] as const)
              .catch(() => null),
          ),
        ),
        listBudgetAccounts().catch(() => []),
        listItems().catch(() => []),
        listActiveDeliveryLocations().catch(() => []),
      ]);
      setPrDetails(
        Object.fromEntries(prList.filter(Boolean).map((e) => [e![0], e![1]])),
      );
      setBudgetById(Object.fromEntries(budgets.map((b) => [b.id, b])));
      setItemById(Object.fromEntries(items.map((i) => [i.id, i])));
      setDeliveryLocationById(Object.fromEntries(deliveryLocations.map((l) => [l.id, l])));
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
    if (!session?.token || !id || !trendLineId) return;
    if (trendData?.sourcingEventLineId === trendLineId) return;
    let cancelled = false;
    void getPriceTrend(id, trendLineId)
      .then((d) => {
        if (!cancelled) setTrendData(d);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [trendLineId, trendData?.sourcingEventLineId, session?.token, id, getPriceTrend]);

  useEffect(() => {
    if (!event) return;
    const expected = `/buyer/${event.eventType}/${event.id}`;
    if (location.pathname !== expected) {
      void navigate(`${expected}${location.search}`, { replace: true });
    }
  }, [event, location.pathname, location.search, navigate]);

  // One-click send: invite every approved supplier that has not been
  // invited yet (active links + approved directory entries), then show
  // the Suppliers tab with the sent invitations.
  async function sendToSuppliers(): Promise<void> {
    if (!session?.token || !id) return;
    setSendBusy(true);
    setError(null);
    try {
      const [supplierLinks, eventInvites, directory] = await Promise.all([
        listBuyerSuppliers(),
        listSourcingEventInvitations(id),
        listBuyerSupplierDirectory().catch(() => []),
      ]);
      const activeLinks = supplierLinks.filter((l) => l.status === 'active');
      const linkedProfileIds = new Set(
        activeLinks.map((l) => l.supplierProfileId).filter(Boolean),
      );
      const linkById = new Map(activeLinks.map((l) => [l.id, l]));
      const invitedLinkIds = new Set(
        eventInvites.map((i) => i.buyerSupplierRelationshipId),
      );
      const invitedProfileIds = new Set(
        eventInvites
          .map((i) => linkById.get(i.buyerSupplierRelationshipId)?.supplierProfileId)
          .filter(Boolean) as string[],
      );
      const linkIds = activeLinks
        .filter((l) => !invitedLinkIds.has(l.id))
        .map((l) => l.id);
      const profileIds = directory
        .filter(
          (entry) =>
            entry.status === 'approved' &&
            !linkedProfileIds.has(entry.id) &&
            !invitedProfileIds.has(entry.id),
        )
        .map((entry) => entry.id);
      if (linkIds.length + profileIds.length === 0) {
        setError(t('sourcingDetail.allSuppliersInvited'));
        return;
      }
      await inviteSuppliersToSourcingEvent(id, linkIds, profileIds);
      await load();
      setSearchParams({ tab: SourcingEventTab.Suppliers });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Send failed');
    } finally {
      setSendBusy(false);
    }
  }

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

  const prLineById = useMemo(() => {
    const map = new Map<string, PurchaseRequisitionDetail['lines'][number]>();
    for (const detail of Object.values(prDetails)) {
      for (const line of detail.lines) map.set(line.id, line);
    }
    return map;
  }, [prDetails]);

  const linkedPrs = useMemo(
    () =>
      [...new Set(event?.lines.map((l) => l.purchaseRequisitionId).filter(Boolean) as string[])].map(
        (prId) => ({ id: prId, detail: prDetails[prId] }),
      ),
    [event, prDetails],
  );

  // Delivery-charge lines are not sourced on the event (suppliers do
  // not quote them), but the PR's per-allocation delivery fees must
  // still be visible here: append any linked PR delivery lines that
  // are not already represented among the event lines.
  const displayEventLines = useMemo(() => {
    if (!event) return [];
    const existing = new Set(
      event.lines.map((l) => l.purchaseRequisitionLineId).filter(Boolean),
    );
    const extra: SourcingEventDetail['lines'] = [];
    for (const { id: prId, detail } of linkedPrs) {
      if (!detail) continue;
      for (const line of detail.lines) {
        if (line.lineType !== 'delivery' || existing.has(line.id)) continue;
        extra.push({
          id: line.id,
          purchaseRequisitionId: prId,
          purchaseRequisitionLineId: line.id,
          description: line.description ?? null,
          amount: line.amount,
        });
      }
    }
    return [...event.lines, ...extra];
  }, [event, linkedPrs]);

  const extraDeliveryTotal = useMemo(
    () =>
      displayEventLines
        .slice(event?.lines.length ?? 0)
        .reduce((sum, l) => sum + (Number(l.amount) || 0), 0),
    [displayEventLines, event],
  );

  const money = (v: string | null | undefined) =>
    v == null ? '—' : formatMoney(v, 'VND', locale);

  const eventLineColumns: TableColumnsType<SourcingEventDetail['lines'][number]> =
    useMemo(
      () => [
        {
          title: '#',
          key: 'index',
          width: 48,
          align: 'center',
          render: (_, __, index) => index + 1,
        },
        {
          title: t('sourcingDetail.col.pr'),
          key: 'pr',
          width: 150,
          render: (_, record) => {
            const pr = record.purchaseRequisitionId
              ? prDetails[record.purchaseRequisitionId]
              : undefined;
            if (!record.purchaseRequisitionId) return '—';
            return pr ? (
              <Link to={`/buyer/purchase-requisitions/${pr.id}`}>{pr.documentNumber}</Link>
            ) : (
              <Typography.Text type="secondary">
                {record.purchaseRequisitionId.slice(0, 8)}…
              </Typography.Text>
            );
          },
        },
        {
          title: t('sourcingDetail.col.description'),
          key: 'description',
          width: 240,
          render: (_, record) => {
            const prLine = record.purchaseRequisitionLineId
              ? prLineById.get(record.purchaseRequisitionLineId)
              : undefined;
            const base = prLine?.description || record.description || '—';
            if (prLine?.lineType === 'delivery' && prLine.deliveryLocationId) {
              const loc = deliveryLocationById[prLine.deliveryLocationId];
              const address = prLine.deliveryAddress || (loc
                ? [loc.addressLine1, loc.addressLine2, loc.city, loc.postalCode, loc.country]
                    .filter(Boolean)
                    .join(', ')
                : '');
              return address ? `${base} — ${address}` : base;
            }
            return base;
          },
        },
        {
          title: t('sourcingDetail.col.item'),
          key: 'item',
          width: 190,
          render: (_, record) => {
            const prLine = record.purchaseRequisitionLineId
              ? prLineById.get(record.purchaseRequisitionLineId)
              : undefined;
            if (prLine?.lineType === 'delivery') {
              return <Tag color="processing">{t('pr.field.deliveryCharge')}</Tag>;
            }
            const item = prLine?.itemMasterId ? itemById[prLine.itemMasterId] : undefined;
            return item ? `${item.itemCode} · ${item.name}` : '—';
          },
        },
        {
          title: t('sourcingDetail.col.qty'),
          key: 'quantity',
          width: 100,
          align: 'right',
          render: (_, record) => {
            const prLine = record.purchaseRequisitionLineId
              ? prLineById.get(record.purchaseRequisitionLineId)
              : undefined;
            return prLine?.quantity ?? '—';
          },
        },
        {
          title: t('sourcingDetail.col.unitPrice'),
          key: 'unitPrice',
          width: 140,
          align: 'right',
          render: (_, record) => {
            const prLine = record.purchaseRequisitionLineId
              ? prLineById.get(record.purchaseRequisitionLineId)
              : undefined;
            return money(prLine?.unitPrice);
          },
        },
        {
          title: t('sourcingDetail.col.budget'),
          key: 'budget',
          width: 200,
          render: (_, record) => {
            const prLine = record.purchaseRequisitionLineId
              ? prLineById.get(record.purchaseRequisitionLineId)
              : undefined;
            const budget = prLine?.budgetAccountId
              ? budgetById[prLine.budgetAccountId]
              : undefined;
            if (budget) return `${budget.code} · ${budget.name}`;
            return prLine?.budgetAccountId
              ? `${prLine.budgetAccountId.slice(0, 8)}…`
              : '—';
          },
        },
        {
          title: t('sourcingDetail.col.neededBy'),
          key: 'neededBy',
          width: 130,
          render: (_, record) => {
            const prLine = record.purchaseRequisitionLineId
              ? prLineById.get(record.purchaseRequisitionLineId)
              : undefined;
            return prLine?.neededByDate ? formatDate(prLine.neededByDate, locale) : '—';
          },
        },
        {
          title: t('sourcingDetail.col.amount'),
          dataIndex: 'amount',
          width: 150,
          align: 'right',
          render: (v: string) => (
            <Typography.Text strong>{money(v)}</Typography.Text>
          ),
        },
      ],
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [prDetails, prLineById, budgetById, itemById, deliveryLocationById, t, locale],
    );

  const evalColumns: TableColumnsType<SourcingEvaluationResult> = useMemo(
    () => [
      {
        title: t('sourcingDetail.col.rank'),
        key: 'rank',
        width: 72,
        render: (_, __, index) => index + 1,
      },
      { title: t('sourcingDetail.col.quote'), dataIndex: 'documentNumber' },
      {
        title: t('sourcingDetail.col.score'),
        dataIndex: 'weightedTotal',
        align: 'right',
      },
    ],
    [t],
  );

  if (loading) {
    return (
      <LoadingSkeleton variant="detail" back={false} tabs={7} summaryItems={4} tableRows={4} tableColumns={4} sections={1} />
    );
  }

  if (!event) {
    return (
      <Result
        status="error"
        title={t('sourcingDetail.loadFailed')}
        subTitle={error ?? 'Not found'}
        extra={
          <Link to="/buyer/rfq">
            <Button type="primary">{t('sourcing.backRfq')}</Button>
          </Link>
        }
      />
    );
  }

  const linkedPrColumns: TableColumnsType<{ id: string; detail?: PurchaseRequisitionDetail }> = [
    {
      title: t('sourcingDetail.documentNumber'),
      key: 'documentNumber',
      width: 160,
      render: (_, record) =>
        record.detail ? (
          <Link to={`/buyer/purchase-requisitions/${record.detail.id}`}>
            {record.detail.documentNumber}
          </Link>
        ) : (
          <Typography.Text type="secondary">{record.id.slice(0, 8)}…</Typography.Text>
        ),
    },
    {
      title: t('pr.field.title'),
      key: 'title',
      render: (_, record) => record.detail?.title || '—',
    },
    {
      title: t('common.status'),
      key: 'status',
      width: 150,
      render: (_, record) =>
        record.detail ? <StatusTag status={record.detail.status} /> : '—',
    },
    {
      title: t('sourcingDetail.col.revision'),
      key: 'revision',
      width: 110,
      align: 'center',
      render: (_, record) =>
        record.detail ? `v${record.detail.revisionNumber}` : '—',
    },
    {
      title: t('common.total'),
      key: 'total',
      width: 170,
      align: 'right',
      render: (_, record) =>
        record.detail
          ? money(
            record.detail.lines
              .reduce((sum, l) => sum + Number(l.amount || 0), 0)
              .toFixed(2),
          )
          : '—',
    },
    {
      title: t('common.created'),
      key: 'createdAt',
      width: 180,
      render: (_, record) =>
        record.detail?.createdAt ? formatDate(record.detail.createdAt, locale, true) : '—',
    },
  ];

  const overviewPanel = (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Card title={t('sourcingDetail.summary')} size="small" variant="borderless">
        <Descriptions column={{ xs: 1, sm: 2, lg: 3 }} size="small" bordered>
          <Descriptions.Item label={t('sourcingDetail.documentNumber')}>
            {event.documentNumber}
          </Descriptions.Item>
          <Descriptions.Item label={t('sourcingDetail.type')}>
            {event.eventType.toUpperCase()}
          </Descriptions.Item>
          <Descriptions.Item label={t('common.status')}>
            <StatusTag status={event.status} />
          </Descriptions.Item>
          <Descriptions.Item label={t('pr.field.title')}>
            {event.title || '—'}
          </Descriptions.Item>
          <Descriptions.Item label={t('rfq.field.deadline')}>
            {formatDate(event.responseDeadline, locale, true)}
          </Descriptions.Item>
          <Descriptions.Item label={t('sourcingDetail.openedAt')}>
            {event.quotationsOpenedAt
              ? formatDate(event.quotationsOpenedAt, locale, true)
              : '—'}
          </Descriptions.Item>
          <Descriptions.Item label={t('common.total')}>
            <Typography.Text strong>{money((Number(event.totalAmount || 0) + extraDeliveryTotal).toFixed(2))}</Typography.Text>
          </Descriptions.Item>
          <Descriptions.Item label={t('common.created')}>
            {formatDate(event.createdAt, locale, true)}
          </Descriptions.Item>
          <Descriptions.Item label={t('common.updated')}>
            {formatDate(event.updatedAt, locale, true)}
          </Descriptions.Item>
          <Descriptions.Item label={t('sourcingDetail.createdBy')} span={3}>
            {event.createdBy ? (
              <Space size="small">
                <Avatar
                  size="small"
                  style={{ background: 'var(--color-primary)' }}
                >
                  {(event.createdBy.name ?? event.createdBy.email)
                    .slice(0, 1)
                    .toUpperCase()}
                </Avatar>
                <span>
                  <Typography.Text strong>
                    {event.createdBy.name ?? event.createdBy.email}
                  </Typography.Text>
                  {event.createdBy.name ? (
                    <Typography.Text type="secondary">
                      {' '}
                      · {event.createdBy.email}
                    </Typography.Text>
                  ) : null}
                  {event.createdBy.jobTitle ? (
                    <Typography.Text type="secondary">
                      {' '}
                      · {event.createdBy.jobTitle}
                    </Typography.Text>
                  ) : null}
                </span>
              </Space>
            ) : event.createdByUserId ? (
              <Typography.Text
                copyable={{ text: event.createdByUserId }}
                title={event.createdByUserId}
              >
                {event.createdByUserId.slice(0, 8)}…
              </Typography.Text>
            ) : (
              '—'
            )}
          </Descriptions.Item>
          {event.sourcingCriteria ? (
            <Descriptions.Item
              label={t('sourcingDetail.sourcingCriteria')}
              span={3}
            >
              <Typography.Paragraph style={{ marginBottom: 0, whiteSpace: 'pre-line' }}>
                {event.sourcingCriteria}
              </Typography.Paragraph>
            </Descriptions.Item>
          ) : null}
          {event.evaluationCriteria ? (
            <Descriptions.Item label={t('rfq.field.criteria')} span={3}>
              <Typography.Paragraph style={{ marginBottom: 0, whiteSpace: 'pre-line' }}>
                {event.evaluationCriteria}
              </Typography.Paragraph>
            </Descriptions.Item>
          ) : null}
        </Descriptions>
      </Card>

      {linkedPrs.length > 0 ? (
        <Card title={t('sourcingDetail.linkedPrs')} variant="borderless">
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            columns={linkedPrColumns}
            dataSource={linkedPrs}
            scroll={{ x: 'max-content' }}
          />
        </Card>
      ) : null}

      <Card title={t('sourcingDetail.lines')} variant="borderless">
        <Table
          rowKey="id"
          size="middle"
          pagination={false}
          columns={eventLineColumns}
          dataSource={displayEventLines}
          scroll={{ x: 'max-content' }}
          summary={() => (
            <Table.Summary.Row>
              <Table.Summary.Cell index={0} colSpan={8} align="right">
                <Typography.Text strong>{t('common.total')}</Typography.Text>
              </Table.Summary.Cell>
              <Table.Summary.Cell index={1} align="right">
                <Typography.Text strong>{money((Number(event.totalAmount || 0) + extraDeliveryTotal).toFixed(2))}</Typography.Text>
              </Table.Summary.Cell>
            </Table.Summary.Row>
          )}
        />
      </Card>
      {eventPos.length > 0 ? (
        <Card title={t('sourcingDetail.posFromEvent')} variant="borderless">
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            scroll={{ x: 'max-content' }}
            columns={[
              {
                title: t('po.col.number'),
                dataIndex: 'documentNumber',
                render: (v: string, po: PurchaseOrderListItem) => (
                  <Link to={`/buyer/purchase-orders/${po.id}`}>{v}</Link>
                ),
              },
              {
                title: t('common.status'),
                dataIndex: 'status',
                width: 160,
                render: (v: string) => <StatusTag status={v} />,
              },
              {
                title: t('common.total'),
                dataIndex: 'totalAmount',
                width: 180,
                align: 'right',
                render: (v: string) => money(v),
              },
              {
                title: t('po.col.ack'),
                dataIndex: 'supplierConfirmationStatus',
                width: 180,
                render: (v: string) => <StatusTag status={v} />,
              },
            ]}
            dataSource={eventPos}
          />
        </Card>
      ) : null}
    </Space>
  );

  const trendQty =
    trendData?.quantity != null ? Number(trendData.quantity) : null;
  const compareRows = buildCompareRows(trendData, trendSuppliers, trendRound);
  const trendMaxRound = maxRound(trendData?.series ?? []);
  const selectedTrendItemLabel = (() => {
    const lineId = trendData?.sourcingEventLineId;
    const idx = event.lines.findIndex((l) => l.id === lineId);
    if (idx < 0) return '';
    const desc = event.lines[idx]?.purchaseRequisitionLineId
      ? prLineById.get(event.lines[idx].purchaseRequisitionLineId)?.description
      : undefined;
    return `#${idx + 1} ${desc ?? ''}`;
  })();
  const statusByQuote: Record<string, string> = Object.fromEntries(
    supplierQuotes.map((q) => [
      q.id,
      q.negotiationStatus === 'negotiating'
        ? 'negotiating'
        : q.negotiationStatus === 'negotiated'
          ? 'negotiated'
          : q.status,
    ]),
  );
  const resetTrendFilters = () => {
    setTrendSuppliers(undefined);
    setTrendRound('all');
    setTrendMetric('split');
    setTrendScale('linear');
  };

  const quotesPanel = (
    <>
    <Card variant="borderless">
      {!comparison?.quotationsOpenedAt ? (
        <Typography.Text type="secondary">
          {t('sourcingDetail.quotesNotOpened')}
        </Typography.Text>
      ) : (
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Space wrap>
            <Select
              value={trendData?.sourcingEventLineId ?? undefined}
              onChange={(v) => setTrendLineId(v)}
              options={event.lines.map((l, idx) => ({
                value: l.id,
                label: `#${idx + 1} ${
                  (l.purchaseRequisitionLineId
                    ? prLineById.get(l.purchaseRequisitionLineId)
                    : undefined)?.description ?? ''
                }`,
              }))}
              style={{ minWidth: 280 }}
            />
            <Select
              mode="multiple"
              allowClear
              placeholder={t('sourcingDetail.col.supplier')}
              value={trendSuppliers}
              onChange={(v) =>
                setTrendSuppliers(v?.length ? (v as string[]) : undefined)
              }
              options={(trendData?.series ?? []).map((srs) => ({
                value: srs.quotationId,
                label: `${srs.documentNumber} · ${getSupplierLabel(srs.supplierTenantId)}`,
              }))}
              style={{ minWidth: 260 }}
            />
            <Select
              value={trendRound}
              onChange={(v) => setTrendRound(v as number | 'all')}
              options={[
                { label: t('sourcingDetail.trend.roundAll'), value: 'all' },
                ...Array.from({ length: trendMaxRound }, (_, i) => ({
                  label: `${t('sourcingDetail.trend.roundAxis')} ${i + 1}`,
                  value: i + 1,
                })),
              ]}
              style={{ width: 160 }}
            />
            <Segmented
              size="small"
              value={trendMetric}
              onChange={(v) => setTrendMetric(v as PriceMetric)}
              options={[
                {
                  label: t('sourcingDetail.trend.modeSplit'),
                  value: 'split',
                },
                { label: t('sourcingDetail.trend.modeUnit'), value: 'unit' },
                {
                  label: t('sourcingDetail.trend.metricAmount'),
                  value: 'amount',
                },
                {
                  label: t('sourcingDetail.supplierQuotes.deliveryFeePrice'),
                  value: 'shipping',
                },
                { label: t('sourcingDetail.trend.modeTotal'), value: 'total' },
                {
                  label: t('sourcingDetail.trend.metricEffective'),
                  value: 'effective',
                },
              ]}
            />
            <Segmented
              size="small"
              value={trendScale}
              onChange={(v) => setTrendScale(v as 'linear' | 'log')}
              options={[
                { label: t('sourcingDetail.trend.scaleLinear'), value: 'linear' },
                { label: t('sourcingDetail.trend.scaleLog'), value: 'log' },
              ]}
            />
            <Button
              icon={<FullscreenOutlined />}
              onClick={() => setTrendFullscreen(true)}
            >
              {t('sourcingDetail.trend.fullscreen')}
            </Button>
            <Button onClick={resetTrendFilters}>
              {t('sourcingDetail.trend.reset')}
            </Button>
          </Space>
          <NegotiationSummaryCards
            rows={compareRows}
            qty={trendQty}
            itemLabel={selectedTrendItemLabel}
            getSupplierLabel={getSupplierLabel}
          />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
            <div style={{ flex: '2 1 600px', minWidth: 0 }}>
              <NegotiationTrendChart
                trend={trendData}
                metric={trendMetric}
                scale={trendScale}
                supplierIds={trendSuppliers}
                round={trendRound}
                height={380}
                getSupplierLabel={getSupplierLabel}
                onSeriesClick={setDrawerQuoteId}
              />
            </div>
            <div style={{ flex: '1 1 340px', minWidth: 0 }}>
              <SupplierCostBreakdownChart
                trend={trendData}
                supplierIds={trendSuppliers}
                round={trendRound}
                getSupplierLabel={getSupplierLabel}
              />
            </div>
          </div>
          <SupplierComparisonTable
            rows={compareRows}
            statusByQuote={statusByQuote}
            getSupplierLabel={getSupplierLabel}
            onOpen={setDrawerQuoteId}
          />
        </Space>
      )}
    </Card>
    <Modal
      open={trendFullscreen}
      onCancel={() => setTrendFullscreen(false)}
      footer={null}
      width="100vw"
      style={{ top: 0, paddingBottom: 0, maxWidth: '100vw' }}
      styles={{
        body: { height: 'calc(100vh - 110px)', overflowY: 'auto' },
      }}
      title={t('sourcingDetail.trend.title')}
      destroyOnHidden
    >
      {trendData ? (
        <NegotiationTrendChart
          trend={trendData}
          metric={trendMetric}
          scale={trendScale}
          supplierIds={trendSuppliers}
          round={trendRound}
          height={Math.max(440, window.innerHeight - 170)}
          getSupplierLabel={getSupplierLabel}
          onSeriesClick={(qid) => {
            setTrendFullscreen(false);
            setDrawerQuoteId(qid);
          }}
        />
      ) : null}
    </Modal>
    <SupplierNegotiationDrawer
      open={drawerQuoteId != null}
      onClose={() => setDrawerQuoteId(null)}
      quoteDetail={
        supplierQuotes.find((q) => q.id === drawerQuoteId) ?? null
      }
      series={trendData?.series.find((s) => s.quotationId === drawerQuoteId)}
      lineId={trendData?.sourcingEventLineId ?? null}
      qty={trendQty}
      itemLabel={selectedTrendItemLabel}
    />
    </>
  );

  const evaluationPanel = (
    <Card variant="borderless">
      {results.length === 0 ? (
        <Typography.Text type="secondary">{t('sourcingDetail.noScored')}</Typography.Text>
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

  const renderHistoryPriceChange = (
    before: string | null | undefined,
    after: string | null | undefined,
    cur: string,
  ) => {
    if (!before || !after || Number(before) === 0) return '—';
    const b = Number(before);
    const a = Number(after);
    const pct = ((a - b) / b) * 100;
    if (pct === 0) {
      return <Tag>{t('sourcingDetail.supplierQuotes.priceUnchanged')}</Tag>;
    }
    const pctText = new Intl.NumberFormat(
      locale === 'vi' ? 'vi-VN' : 'en-US',
      { minimumFractionDigits: 1, maximumFractionDigits: 1 },
    ).format(Math.abs(pct));
    return (
      <span>
        <Tag color={pct < 0 ? 'success' : 'warning'}>
          {pct < 0
            ? `↓ ${t('sourcingDetail.supplierQuotes.priceDown')} ${pctText}%`
            : `↑ ${t('sourcingDetail.supplierQuotes.priceUp')} ${pctText}%`}
        </Tag>
        <span style={{ display: 'block' }}>
          <Typography.Text type="secondary">
            {formatMoney(Math.abs(a - b), cur, locale)}
          </Typography.Text>
        </span>
      </span>
    );
  };

  type NegotiationHistoryRow = {
    key: string;
    quote: SupplierQuotationDetail;
    h: QuotationNegotiationHistoryEntry;
    round: number;
  };

  const historyBeforeOf = (row: NegotiationHistoryRow) =>
    row.h.currentUnitPrice ??
    row.quote.lines.find(
      (l) => l.sourcingEventLineId === row.h.sourcingEventLineId,
    )?.unitPrice ??
    null;

  const historyAgreedOf = (row: NegotiationHistoryRow) => {
    const resp = row.h.supplierResponse;
    if (!resp) return null;
    return resp.acceptedTarget
      ? row.h.targetUnitPrice
      : (resp.counterUnitPrice ?? historyBeforeOf(row));
  };

  const negotiationHistoryColumns: TableColumnsType<NegotiationHistoryRow> = [
    {
      title: t('sourcingDetail.trend.roundAxis'),
      key: 'round',
      width: 80,
      align: 'center',
      render: (_, row) => row.round,
    },
    {
      title: t('sourcingDetail.negotiationHistory.col.time'),
      key: 'time',
      width: 170,
      render: (_, row) => formatDate(row.h.createdAt, locale, true),
    },
    {
      title: t('sourcingDetail.col.quote'),
      key: 'quote',
      width: 130,
      render: (_, row) => (
        <Typography.Text strong>{row.quote.documentNumber}</Typography.Text>
      ),
    },
    {
      title: t('sourcingDetail.col.supplier'),
      key: 'supplier',
      width: 220,
      render: (_, row) => getSupplierLabel(row.quote.supplierTenantId),
    },
    {
      title: t('sourcingDetail.supplierQuotes.negotiateItem'),
      key: 'item',
      width: 220,
      render: (_, row) =>
        (row.quote.lines ?? []).find(
          (l) => l.sourcingEventLineId === row.h.sourcingEventLineId,
        )?.description ??
        row.h.sourcingEventLineId.slice(0, 8),
    },
    {
      title: t('supplier.quote.priceBefore'),
      key: 'priceBefore',
      width: 150,
      align: 'right',
      render: (_, row) => {
        const before = historyBeforeOf(row);
        return before != null
          ? formatMoney(before, row.quote.currency, locale)
          : '—';
      },
    },
    {
      title: t('sourcingDetail.supplierQuotes.targetUnitPrice'),
      key: 'targetUnitPrice',
      width: 150,
      align: 'right',
      render: (_, row) =>
        row.h.targetUnitPrice != null
          ? formatMoney(row.h.targetUnitPrice, row.quote.currency, locale)
          : '—',
    },
    {
      title: t('sourcingDetail.negotiationHistory.col.targetChange'),
      key: 'targetChange',
      width: 150,
      align: 'right',
      render: (_, row) =>
        renderHistoryPriceChange(
          historyBeforeOf(row),
          row.h.targetUnitPrice,
          row.quote.currency,
        ),
    },
    {
      title: t('sourcingDetail.negotiationResponded'),
      key: 'response',
      width: 220,
      render: (_, row) => {
        const resp = row.h.supplierResponse;
        if (!resp) {
          return <Tag>{t('sourcingDetail.negotiationPending')}</Tag>;
        }
        return (
          <span>
            {resp.acceptedTarget ? (
              <Tag color="success">
                {t('sourcingDetail.negotiationAcceptedTarget')}
              </Tag>
            ) : (
              <span>
                {t('sourcingDetail.negotiationCountered')}
                {resp.counterUnitPrice != null
                  ? `: ${formatMoney(resp.counterUnitPrice, row.quote.currency, locale)}`
                  : ''}
              </span>
            )}
            <span style={{ display: 'block' }}>
              <Typography.Text type="secondary">
                {formatDate(resp.createdAt, locale, true)}
              </Typography.Text>
            </span>
          </span>
        );
      },
    },
    {
      title: t('supplier.quote.priceAfter'),
      key: 'priceAfter',
      width: 150,
      align: 'right',
      render: (_, row) => {
        const agreed = historyAgreedOf(row);
        return agreed != null
          ? formatMoney(agreed, row.quote.currency, locale)
          : '—';
      },
    },
    {
      title: t('sourcingDetail.negotiationHistory.col.afterChange'),
      key: 'afterChange',
      width: 160,
      align: 'right',
      render: (_, row) =>
        row.h.supplierResponse
          ? renderHistoryPriceChange(
              historyBeforeOf(row),
              historyAgreedOf(row),
              row.quote.currency,
            )
          : '—',
    },
    {
      title: t('sourcingDetail.supplierQuotes.noteLabel'),
      key: 'note',
      width: 220,
      render: (_, row) => (
        <span>
          {row.h.note ? <span style={{ display: 'block' }}>{row.h.note}</span> : null}
          {row.h.supplierResponse?.note ? (
            <span style={{ display: 'block' }}>
              <Typography.Text type="secondary">
                {row.h.supplierResponse.note}
              </Typography.Text>
            </span>
          ) : null}
          {!row.h.note && !row.h.supplierResponse?.note ? '—' : null}
        </span>
      ),
    },
  ];

  const negotiationHistoryRows: NegotiationHistoryRow[] = supplierQuotes
    .flatMap((q) => {
      const byLine = new Map<string, QuotationNegotiationHistoryEntry[]>();
      for (const h of q.negotiationHistory ?? []) {
        const list = byLine.get(h.sourcingEventLineId) ?? [];
        list.push(h);
        byLine.set(h.sourcingEventLineId, list);
      }
      return [...byLine.values()].flatMap((list) =>
        [...list]
          .sort(
            (a, b) =>
              new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
          )
          .map((h, i) => ({ key: h.id, quote: q, h, round: i + 1 })),
      );
    })
    .sort(
      (a, b) =>
        new Date(a.h.createdAt).getTime() - new Date(b.h.createdAt).getTime(),
    );

  const negotiationHistoryPanel = (
    <Card variant="borderless">
      {!supplierQuotesOpenedAt ? (
        <Typography.Text type="secondary">
          {t('sourcingDetail.quotesNotOpened')}
        </Typography.Text>
      ) : negotiationHistoryRows.length === 0 ? (
        <Typography.Text type="secondary">
          {t('sourcingDetail.negotiationHistoryEmpty')}
        </Typography.Text>
      ) : (
        <Table<NegotiationHistoryRow>
          rowKey="key"
          size="small"
          pagination={false}
          columns={negotiationHistoryColumns}
          dataSource={negotiationHistoryRows}
          scroll={{ x: 'max-content' }}
        />
      )}
    </Card>
  );

  const tabItems: TabsProps['items'] = [
    { key: SourcingEventTab.Overview, label: t('dash.tab.overview'), children: overviewPanel },
    {
      key: SourcingEventTab.Suppliers,
      label: t('sourcingDetail.tab.suppliers'),
      children:
        session?.token != null ? (
          <SourcingSuppliersPanel
            token={session.token}
            eventId={event.id}
            onError={setError}
          />
        ) : null,
    },
    {
      key: SourcingEventTab.SupplierQuotes,
      label: t('sourcingDetail.tab.supplierQuotes'),
      children: (
        <SourcingSupplierQuotesPanel
          eventId={event.id}
          quotationsOpenedAt={event.quotationsOpenedAt}
          onError={setError}
          onChanged={() => void load()}
        />
      ),
    },
    {
      key: SourcingEventTab.NegotiationHistory,
      label: t('sourcingDetail.tab.negotiationHistory'),
      children: negotiationHistoryPanel,
    },
    { key: SourcingEventTab.Quotes, label: t('sourcingDetail.tab.quotes'), children: quotesPanel },
    { key: SourcingEventTab.Evaluation, label: t('sourcingDetail.tab.evaluation'), children: evaluationPanel },
    {
      key: SourcingEventTab.Award,
      label: t('sourcingDetail.tab.award'),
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
        status={<StatusTag status={event.status} />}
        actions={
          <Space wrap>
            {event.status === 'draft' ? (
              <Button icon={<SendOutlined />} loading={sendBusy} disabled={sendBusy} onClick={() => void sendToSuppliers()}>
                {t('sourcingDetail.sendToSuppliers')}
              </Button>
            ) : null}
            {!event.quotationsOpenedAt ? (
              <Button type="primary" loading={openBusy} onClick={() => void openQuotations()}>
                {t('sourcingDetail.openQuotations')}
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