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
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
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
  PriceTrendPoint,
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
  const [trendMode, setTrendMode] = useState<'unit' | 'total'>('unit');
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

  const quoteColumns: TableColumnsType<
    NonNullable<QuotationComparison>['quotations'][number]
  > = useMemo(
    () => [
      { title: t('sourcingDetail.col.quote'), dataIndex: 'documentNumber' },
      {
        title: t('common.total'),
        dataIndex: 'totalAmount',
        align: 'right',
        render: (v: string) => money(v),
      },
      {
        title: t('sourcingDetail.col.priceRank'),
        dataIndex: 'priceRank',
        render: (v) => v ?? '—',
      },
      {
        title: t('sourcingDetail.col.supplier'),
        dataIndex: 'supplierTenantId',
        render: (v: string) => getSupplierLabel(v),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [getSupplierLabel, t, locale],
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

  const trendKindLabel = (kind: PriceTrendPoint['kind']) =>
    kind === 'quoted'
      ? t('sourcingDetail.trend.quoted')
      : kind === 'target'
        ? t('sourcingDetail.trend.target')
        : kind === 'accepted'
          ? t('sourcingDetail.trend.accepted')
          : t('sourcingDetail.trend.counter');

  const trendRowsByTime = new Map<number, Record<string, unknown>>();
  (trendData?.series ?? []).forEach((srs, si) => {
    const key = `s${si}`;
    for (const pt of srs.points) {
      const ts = new Date(pt.at).getTime();
      const row = trendRowsByTime.get(ts) ?? { ts, at: pt.at };
      if (pt.kind === 'target') {
        row[`${key}Target`] = Number(pt.unitPrice);
        if (pt.totalCost != null) {
          row[`${key}TotalTarget`] = Number(pt.totalCost);
        }
      } else {
        row[key] = Number(pt.unitPrice);
        if (pt.totalCost != null) {
          row[`${key}Total`] = Number(pt.totalCost);
        }
      }
      row[`${key}_kind`] = pt.kind;
      trendRowsByTime.set(ts, row);
    }
  });
  const trendRows = [...trendRowsByTime.values()].sort(
    (a, b) => Number(a.ts) - Number(b.ts),
  );
  const trendColors = ['#1677ff', '#52c41a', '#fa8c16', '#722ed1', '#eb2f96', '#13c2c2'];

  const renderTrendChart = (height: number) => {
    if (!trendData) return null;
    return (
    <div>
              <ResponsiveContainer width="100%" height={height}>
                <LineChart
                  data={trendRows}
                  margin={{ top: 24, right: 24, bottom: 0, left: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="ts"
                    type="number"
                    domain={['dataMin', 'dataMax']}
                    tickFormatter={(ts: number) =>
                      new Intl.DateTimeFormat(
                        locale === 'vi' ? 'vi-VN' : 'en-US',
                        {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        },
                      ).format(new Date(ts))
                    }
                    tick={{ fontSize: 11 }}
                    interval="preserveStartEnd"
                    minTickGap={40}
                  />
                  <YAxis
                    scale={trendScale}
                    domain={
                      trendScale === 'log'
                        ? ['auto', 'auto']
                        : [
                            (dataMin: number) =>
                              Math.max(0, Math.floor(dataMin * 0.92)),
                            (dataMax: number) => Math.ceil(dataMax * 1.15),
                          ]
                    }
                    tickFormatter={(v: number) =>
                      formatMoney(
                        v,
                        trendData.series[0]?.currency ?? 'VND',
                        locale,
                      )
                    }
                    tick={{ fontSize: 11 }}
                    width={110}
                  />
                  <RechartsTooltip
                    content={({ active, payload, label }: any) => {
                      if (!active || !payload?.length) return null;
                      const row = payload[0].payload as Record<string, unknown>;
                      return (
                        <div
                          style={{
                            background: 'var(--color-bg-elevated, #fff)',
                            border: '1px solid #d9d9d9',
                            borderRadius: 8,
                            padding: '8px 12px',
                            fontSize: 12,
                          }}
                        >
                          <div style={{ marginBottom: 4 }}>
                            <Typography.Text strong>
                              {formatDate(
                                new Date(Number(label)).toISOString(),
                                locale,
                                true,
                              )}
                            </Typography.Text>
                          </div>
                          {payload.map((entry: any) => {
                            const k = String(entry.dataKey);
                            const isTarget = k.endsWith('Target');
                            const baseKey = k.replace(
                              /TotalTarget$|Target$|Total$/,
                              '',
                            );
                            const si = Number(baseKey.slice(1));
                            const kind = (
                              isTarget
                                ? 'target'
                                : row[`${k}_kind`]
                            ) as PriceTrendPoint['kind'] | undefined;
                            return (
                              <div key={k}>
                                <span
                                  style={{
                                    color: isTarget
                                      ? '#fa8c16'
                                      : trendColors[si % trendColors.length],
                                  }}
                                >
                                  ●
                                </span>
                                {` ${trendData.series[si]?.documentNumber ?? ''} · ${kind ? trendKindLabel(kind) : ''}: `}
                                <Typography.Text strong>
                                  {formatMoney(
                                    entry.value as number,
                                    trendData.series[si]?.currency ?? 'VND',
                                    locale,
                                  )}
                                </Typography.Text>
                              </div>
                            );
                          })}
                        </div>
                      );
                    }}
                  />
                  {trendData.series.map((srs, si) => {
                    const key = `s${si}`;
                    const color = trendColors[si % trendColors.length];
                    return [
                      <Line
                        key={`${srs.quotationId}-actual`}
                        type="linear"
                        dataKey={trendMode === 'unit' ? key : `${key}Total`}
                        stroke={color}
                        strokeWidth={2}
                        connectNulls
                        dot={(props: any) => {
                          const actualKey =
                            trendMode === 'unit' ? key : `${key}Total`;
                          if (props.payload?.[actualKey] == null) {
                            return <circle cx={-10} cy={-10} r={0} />;
                          }
                          const kind = props.payload?.[`${key}_kind`];
                          const cx = props.cx ?? 0;
                          const cy = props.cy ?? 0;
                          if (kind === 'counter') {
                            return (
                              <polygon
                                points={`${cx},${cy - 6} ${cx + 6},${cy} ${cx},${cy + 6} ${cx - 6},${cy}`}
                                fill="#722ed1"
                                stroke="#fff"
                                strokeWidth={1}
                              />
                            );
                          }
                          if (kind === 'accepted') {
                            return (
                              <circle
                                cx={cx}
                                cy={cy}
                                r={5}
                                fill={color}
                                stroke="#fff"
                                strokeWidth={1.5}
                              />
                            );
                          }
                          return (
                            <circle cx={cx} cy={cy} r={4} fill={color} />
                          );
                        }}
                      />,
                      <Line
                        key={`${srs.quotationId}-target`}
                        type="linear"
                        dataKey={
                          trendMode === 'unit'
                            ? `${key}Target`
                            : `${key}TotalTarget`
                        }
                        stroke="#fa8c16"
                        strokeWidth={1.5}
                        strokeDasharray="5 5"
                        connectNulls
                        dot={(props: any) =>
                          props.payload?.[
                            trendMode === 'unit'
                              ? `${key}Target`
                              : `${key}TotalTarget`
                          ] == null ? (
                            <circle cx={-10} cy={-10} r={0} />
                          ) : (
                            <circle
                              cx={props.cx ?? 0}
                              cy={props.cy ?? 0}
                              r={5}
                              fill="none"
                              stroke="#fa8c16"
                              strokeWidth={2}
                            />
                          )
                        }
                      />,
                    ];
                  })}
                </LineChart>
              </ResponsiveContainer>
              <Space wrap size="small" style={{ marginTop: 4 }}>
                {trendData.series.map((srs, si) => (
                  <span key={srs.quotationId}>
                    <span
                      style={{
                        display: 'inline-block',
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        background: trendColors[si % trendColors.length],
                        marginRight: 4,
                      }}
                    />
                    {`${srs.documentNumber} · ${getSupplierLabel(srs.supplierTenantId)}`}
                  </span>
                ))}
                <span>
                  <span style={{ color: '#fa8c16' }}>○</span>{' '}
                  {t('sourcingDetail.trend.target')}
                </span>
                <span>
                  <span
                    style={{
                      display: 'inline-block',
                      width: 10,
                      height: 10,
                      borderRadius: '50%',
                      border: '2px solid currentColor',
                      marginRight: 4,
                      verticalAlign: 'middle',
                    }}
                  />
                  {t('sourcingDetail.trend.accepted')}
                </span>
                <span>
                  <span style={{ color: '#722ed1' }}>◆</span>{' '}
                  {t('sourcingDetail.trend.counter')}
                </span>
                {trendCheapest ? (
                  <Typography.Text strong style={{ color: '#389e0d' }}>
                    {`${t('sourcingDetail.trend.cheapest')}: ${trendCheapest.srs.documentNumber} · ${formatMoney(trendCheapest.value as number, trendCheapest.srs.currency, locale)}`}
                  </Typography.Text>
                ) : null}
              </Space>
    </div>
    );
  };

  const trendLatestBySeries = (trendData?.series ?? [])
    .map((srs) => {
      const actual = srs.points.filter((p) => p.kind !== 'target');
      const last = actual[actual.length - 1];
      return {
        srs,
        value: last
          ? Number(
              trendMode === 'unit'
                ? last.unitPrice
                : (last.totalCost ?? last.unitPrice),
            )
          : null,
      };
    })
    .filter((x) => x.value != null);
  const trendCheapest = trendLatestBySeries.length
    ? trendLatestBySeries.reduce((a, b) => ((b.value as number) < (a.value as number) ? b : a))
    : null;

  const quotesPanel = (
    <>
    <Card variant="borderless">
      {!comparison?.quotationsOpenedAt ? (
        <Typography.Text type="secondary">
          {t('sourcingDetail.quotesNotOpened')}
        </Typography.Text>
      ) : (
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          {trendData && trendRows.length ? (
            <div>
              <Space wrap style={{ marginBottom: 8 }}>
                <Typography.Text strong>
                  {t('sourcingDetail.trend.title')}
                </Typography.Text>
                <Select
                  value={trendData.sourcingEventLineId ?? undefined}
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
                <Segmented
                  size="small"
                  value={trendMode}
                  onChange={(v) => setTrendMode(v as 'unit' | 'total')}
                  options={[
                    {
                      label: t('sourcingDetail.trend.modeUnit'),
                      value: 'unit',
                    },
                    {
                      label: t('sourcingDetail.trend.modeTotal'),
                      value: 'total',
                    },
                  ]}
                />
                <Segmented
                  size="small"
                  value={trendScale}
                  onChange={(v) => setTrendScale(v as 'linear' | 'log')}
                  options={[
                    {
                      label: t('sourcingDetail.trend.scaleLinear'),
                      value: 'linear',
                    },
                    {
                      label: t('sourcingDetail.trend.scaleLog'),
                      value: 'log',
                    },
                  ]}
                />
                <Button
                  icon={<FullscreenOutlined />}
                  onClick={() => setTrendFullscreen(true)}
                >
                  {t('sourcingDetail.trend.fullscreen')}
                </Button>
              </Space>
              {renderTrendChart(320)}
            </div>
          ) : null}
          <Table
            rowKey="quotationId"
            size="middle"
            pagination={false}
            columns={quoteColumns}
            dataSource={comparison.quotations}
            scroll={{ x: 'max-content' }}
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
      {trendData ? renderTrendChart(Math.max(420, window.innerHeight - 170)) : null}
    </Modal>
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
    .flatMap((q) =>
      (q.negotiationHistory ?? []).map((h) => ({ key: h.id, quote: q, h })),
    )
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