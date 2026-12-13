import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  App as AntApp,
  Button,
  Card,
  Collapse,
  Descriptions,
  Result,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { useItemsApi } from '../../api/items';
import { useOrganizationApi, type OrgUnit } from '../../api/organization';
import { useDeliveryLocationsApi, type DeliveryLocationListItem } from '../../api/delivery-locations';
import { useEmployeesApi, type TenantDirectoryUser } from '../../api/employees';
import { usePurchaseRequisitionsApi } from '../../api/purchase-requisitions';
import { useInformationSurveyApi } from '../../api/information-survey';
import { PrLineRfqRequirementsDrawer, type PrLineOption } from '../../components/information-survey/PrLineRfqRequirementsDrawer';
import { RequirementLevelTag, summarizePrRequirements } from '../../components/information-survey/rfq-requirement-shared';
import type { PrLineRequirement } from '../../types/information-survey';
import { StatusTag } from '../../components/layout/StatusTag';
import { ApprovalProgress } from '../../components/ApprovalProgress';
import { DetailWorkspace } from '../../components/layout/workspaces';
import { EnterpriseTable } from '../../components/ui/EnterpriseTable';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/LocaleProvider';
import type { ItemMaster } from '../../types/item';
import type { PurchaseRequisitionDetail } from '../../types/purchase-requisition';
import { formatDate, formatMoney } from '../../utils/format';

type LineRow = PurchaseRequisitionDetail['lines'][number];

export function BuyerPurchaseRequisitionDetailPage() {
  const { getPurchaseRequisition, submitPurchaseRequisition } =
    usePurchaseRequisitionsApi();
  const infoApi = useInformationSurveyApi();
  const { listItems } = useItemsApi();
  const { listOrgUnits } = useOrganizationApi();
  const { listEmployeeDirectoryUsers } = useEmployeesApi();
  const { listDeliveryLocations } = useDeliveryLocationsApi();
  const { message } = AntApp.useApp();

  const { id } = useParams<{ id: string }>();
  const { session } = useAuth();
  const { t, locale } = useI18n();
  const [pr, setPr] = useState<PurchaseRequisitionDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitBusy, setSubmitBusy] = useState(false);
  const [catalog, setCatalog] = useState<ItemMaster[]>([]);
  const [orgUnits, setOrgUnits] = useState<OrgUnit[]>([]);
  const [users, setUsers] = useState<TenantDirectoryUser[]>([]);
  const [deliveryLocations, setDeliveryLocations] = useState<DeliveryLocationListItem[]>([]);
  const [reqByLine, setReqByLine] = useState<Record<string, PrLineRequirement[]>>({});
  const [drawerLineId, setDrawerLineId] = useState<string | null>(null);
  const [initialApplyTo, setInitialApplyTo] = useState<string[]>([]);
  const [selectedLineIds, setSelectedLineIds] = useState<string[]>([]);

  useEffect(() => {
    if (!session?.token) return;
    void listItems()
      .then(setCatalog)
      .catch(() => setCatalog([]));
    void listOrgUnits({ page: 1, limit: 200 })
      .then((result) => setOrgUnits(result.data))
      .catch(() => setOrgUnits([]));
    void listEmployeeDirectoryUsers()
      .then(setUsers)
      .catch(() => setUsers([]));
    void listDeliveryLocations()
      .then(setDeliveryLocations)
      .catch(() => setDeliveryLocations([]));
  }, [session?.token, listItems, listOrgUnits, listEmployeeDirectoryUsers, listDeliveryLocations]);

  const load = useCallback(async () => {
    if (!session?.token || !id) return;
    setLoading(true);
    setError(null);
    try {
      const row = await getPurchaseRequisition(id);
      setPr(row);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load failed');
    } finally {
      setLoading(false);
    }
  }, [session?.token, id, getPurchaseRequisition]);

  useEffect(() => {
    void load();
  }, [load]);

  const refreshRequirements = useCallback(
    async (prId: string) => {
      try {
        const rows = await infoApi.listPrRequirements(prId);
        const map: Record<string, PrLineRequirement[]> = {};
        for (const row of rows) map[row.purchaseRequisitionLineId] = row.requirements;
        setReqByLine(map);
      } catch {
        setReqByLine({});
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [infoApi],
  );

  useEffect(() => {
    if (pr?.id) void refreshRequirements(pr.id);
  }, [pr?.id, refreshRequirements]);

  const prLineOptions: PrLineOption[] = useMemo(() => {
    if (!pr) return [];
    return pr.lines
      .filter((l) => l.lineType !== 'delivery')
      .map((l) => {
        const item = catalog.find((i) => i.id === l.itemMasterId);
        return {
          id: l.id,
          lineNumber: l.lineNumber,
          label: item
            ? `${item.itemCode} \u2014 ${item.name}`
            : l.description ?? `#${l.id.slice(0, 8)}`,
        };
      });
  }, [pr, catalog]);

  const lineTotal = useMemo(() => {
    if (!pr) return 0;
    return pr.lines.reduce((sum, line) => sum + Number(line.amount ?? 0), 0);
  }, [pr]);

  const lineColumns: TableColumnsType<LineRow> = useMemo(
    () => [
      { title: '#', dataIndex: 'lineNumber', width: 56 },
      {
        title: t('pr.col.item'),
        key: 'item',
        render: (_, line) => {
          if (line.lineType === 'delivery') {
            return <Tag color="processing">{t('pr.field.deliveryCharge')}</Tag>;
          }
          const item = catalog.find((i) => i.id === line.itemMasterId);
          if (item) return `${item.itemCode} \u2014 ${item.name}`;
          if (line.itemMasterId) return `#${line.itemMasterId.slice(0, 8)}`;
          return '\u2014';
        },
      },
      {
        title: t('pr.col.qty'),
        dataIndex: 'quantity',
        render: (v) => {
          if (v == null) return '\u2014';
          const n = Number(v);
          return Number.isFinite(n) ? String(Math.trunc(n)) : String(v);
        },
      },
      {
        title: t('pr.field.deliveryPoint'),
        key: 'deliveryAllocations',
        width: 340,
        render: (_, line) => {
          const resolveLocation = (
            locId: string | null | undefined,
            snapCode?: string | null,
            snapName?: string | null,
            snapAddress?: string | null,
          ) => {
            const snapLabel = [snapCode, snapName].filter(Boolean).join(' \u00b7 ');
            if (snapLabel || snapAddress) {
              return { label: snapLabel, address: snapAddress ?? '' };
            }
            const loc = locId ? deliveryLocations.find((l) => l.id === locId) : undefined;
            if (!loc) {
              return { label: locId ? `${locId.slice(0, 8)}\u2026` : '\u2014', address: '' };
            }
            return {
              label: [loc.code, loc.name].filter(Boolean).join(' \u00b7 '),
              address: [loc.addressLine1, loc.addressLine2, loc.city, loc.postalCode, loc.country]
                .filter(Boolean)
                .join(', '),
            };
          };
          const pointCell = (label: string, address: string) => (
            <span>
              <Typography.Text strong style={{ fontSize: 12 }}>
                {label}
              </Typography.Text>
              {address ? (
                <>
                  <br />
                  <Typography.Text type="secondary" style={{ fontSize: 11 }}>
                    {address}
                  </Typography.Text>
                </>
              ) : null}
            </span>
          );
          if (line.lineType === 'delivery') {
            if (!line.deliveryLocationId) return '\u2014';
            const { label, address } = resolveLocation(
              line.deliveryLocationId,
              line.deliveryLocationCode,
              line.deliveryLocationName,
              line.deliveryAddress,
            );
            return pointCell(label, address);
          }
          if (line.deliveryAllocations?.length) {
            return (
              <Table
                className="pr-delivery-mini-table"
                size="small"
                bordered
                tableLayout="fixed"
                style={{ width: '100%' }}
                pagination={false}
                rowKey="key"
                columns={[
                  {
                    title: t('pr.field.deliveryPoint'),
                    key: 'point',
                    width: 200,
                    render: (_, row) => pointCell(row.label, row.address),
                  },
                  {
                    title: t('pr.col.qty'),
                    key: 'quantity',
                    align: 'right',
                    width: 56,
                    render: (_, row) => row.quantity,
                  },
                ]}
                dataSource={line.deliveryAllocations.map((a) => {
                  const { label, address } = resolveLocation(
                    a.deliveryLocationId,
                    a.deliveryLocationCode,
                    a.deliveryLocationName,
                    a.deliveryAddress,
                  );
                  const qty = Number(a.quantity);
                  return {
                    key: a.deliveryLocationId,
                    label,
                    address,
                    quantity: Number.isFinite(qty) ? String(qty) : a.quantity,
                  };
                })}
              />
            );
          }
          if (pr?.deliveryLocationId) {
            const { label, address } = resolveLocation(pr.deliveryLocationId, null, null, null);
            return pointCell(label, address);
          }
          return '\u2014';
        },
      },
      {
        title: t('pr.col.unitPrice'),
        dataIndex: 'unitPrice',
        align: 'right',
        render: (v) => (v ? formatMoney(String(v), pr?.currency ?? 'VND', locale) : '—'),
      },
      {
        title: t('pr.col.amount'),
        dataIndex: 'amount',
        align: 'right',
        render: (v) => formatMoney(String(v), pr?.currency ?? 'VND', locale),
      },
      {
        title: t('infoSurvey.rfq.column'),
        key: 'rfqRequirements',
        width: 300,
        render: (_, line) => {
          if (line.lineType === 'delivery') return '\u2014';
          const reqs = reqByLine[line.id] ?? [];
          const summary = summarizePrRequirements(reqs);
          const editable = pr?.status === 'draft';
          return (
            <Space wrap size={6}>
              {summary.kind === 'none' ? (
                <Tag>{t('infoSurvey.rfq.notConfigured')}</Tag>
              ) : summary.kind === 'mixed' ? (
                <Tag color="purple">{t('infoSurvey.rfq.mixed')}</Tag>
              ) : (
                <RequirementLevelTag level={summary.kind} />
              )}
              {summary.count > 0 ? (
                <Tag>
                  {t('infoSurvey.rfq.templatesCount').replace('{n}', String(summary.count))}
                </Tag>
              ) : null}
              <Button
                size="small"
                onClick={() => {
                  setInitialApplyTo([]);
                  setDrawerLineId(line.id);
                }}
              >
                {editable ? t('infoSurvey.rfq.configure') : t('infoSurvey.rfq.viewRequirements')}
              </Button>
            </Space>
          );
        },
      },
    ],
    [catalog, t, locale, pr?.currency, pr?.deliveryLocationId, pr?.status, deliveryLocations, reqByLine],
  );

  async function submit(): Promise<void> {
    if (!session?.token || !id) return;
    setSubmitBusy(true);
    setError(null);
    try {
      const updated = await submitPurchaseRequisition(id);
      setPr(updated);
      message.success(t('common.submittedSuccess'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submit failed');
    } finally {
      setSubmitBusy(false);
    }
  }

  if (loading) {
    return (
      <LoadingSkeleton variant="detail" summaryItems={7} tableRows={5} tableColumns={5} />
    );
  }

  if (error && !pr) {
    return (
      <Result
        status="error"
        title="Could not load purchase requisition"
        subTitle={error}
        extra={
          <Link to="/buyer/purchase-requisitions">
            <Button type="primary">{t('pr.all')}</Button>
          </Link>
        }
      />
    );
  }

  if (!pr) {
    return (
      <Result
        status="404"
        title={t('common.notFound')}
        extra={
          <Link to="/buyer/purchase-requisitions">
            <Button type="primary">{t('pr.all')}</Button>
          </Link>
        }
      />
    );
  }

  return (
    <DetailWorkspace
      backTo="/buyer/purchase-requisitions"
      backLabel={t('pr.all')}
      kicker={t('kicker.buyer')}
      title={pr.documentNumber}
      description={pr.title ?? t('pr.detailDesc')}
      actions={
        <Space wrap>
          <StatusTag status={pr.status} />
          {pr.status === 'approved' ? (
            <Link to={`/buyer/rfq/new?prId=${pr.id}`}>
              <Button type="primary">{t('rfq.create')}</Button>
            </Link>
          ) : null}
        </Space>
      }
      summary={
        <>
        <Card title={t('pr.summary')} size="small" variant="borderless">
          <Descriptions column={{ xs: 1, md: 2 }} size="small">
            <Descriptions.Item label={t('pr.detail.status')}>
              <StatusTag status={pr.status} />
            </Descriptions.Item>
            <Descriptions.Item label="Loại yêu cầu mua hàng">
              {{ goods: 'Hàng hóa', service: 'Dịch vụ', mixed: 'Hàng hóa và dịch vụ' }[pr.requisitionType] ?? pr.requisitionType}
            </Descriptions.Item>
            <Descriptions.Item label={t('pr.detail.approval')}>
              <StatusTag status={pr.approvalStatus} />
            </Descriptions.Item>
            <Descriptions.Item label={t('pr.detail.revision')}>
              Rev {pr.revisionNumber}
            </Descriptions.Item>
            <Descriptions.Item label={t('pr.detail.neededBy')}>
              {formatDate(pr.neededByDate, locale)}
            </Descriptions.Item>
            <Descriptions.Item label={t('pr.detail.department')}>
              {orgUnits.find((unit) => unit.id === pr.orgUnitId)?.name ?? '—'}
            </Descriptions.Item>
            <Descriptions.Item label={t('pr.field.deliveryPoint')}>
              {pr.deliveryLocationId
                ? (() => {
                    const loc = deliveryLocations.find((l) => l.id === pr.deliveryLocationId);
                    return loc
                      ? [loc.code, loc.name].filter(Boolean).join(' · ')
                      : `${pr.deliveryLocationId.slice(0, 8)}…`;
                  })()
                : pr.requireDelivery ||
                    pr.lines.some((l) => l.deliveryAllocations?.length)
                  ? t('pr.field.deliveryAtSpecifiedPoint')
                  : '—'}
            </Descriptions.Item>
            <Descriptions.Item label={t('pr.field.expiresAt')}>
              {formatDate(pr.expiresAt, locale)}
            </Descriptions.Item>
            <Descriptions.Item label={t('pr.field.requester')}>
              {users.find((user) => user.id === (pr.requestedByUserId ?? pr.createdByUserId))?.email ?? '—'}
            </Descriptions.Item>
            <Descriptions.Item label={t('pr.detail.total')}>
              {formatMoney(String(lineTotal), pr.currency, locale)}
            </Descriptions.Item>
            <Descriptions.Item label={t('pr.field.currency')}>
              {(pr.quotationCurrencies?.length ? pr.quotationCurrencies : [pr.currency]).join(' · ')}
            </Descriptions.Item>

            <Descriptions.Item label={t('pr.detail.lineCount')}>
              {pr.lines.length}
            </Descriptions.Item>
            <Descriptions.Item label={t('pr.detail.notes')} span={2}>
              {pr.notes ?? '—'}
            </Descriptions.Item>
          </Descriptions>
        </Card>
        {pr.quotationExchangeRates && pr.quotationExchangeRates.length > 0 ? (
        <Collapse
          defaultActiveKey={[]}
          items={[
            {
              key: 'rates',
              label: t('pr.detail.quotationRates'),
              children: (
          <Table
            rowKey="currency"
            size="small"
            pagination={false}
            dataSource={pr.quotationExchangeRates}
            columns={[
              { title: t('pr.field.currency'), dataIndex: 'currency', key: 'currency' },
              {
                title: t('pr.field.exchangeRate'),
                key: 'rate',
                align: 'right',
                render: (_, row) =>
                  row.rate === null
                    ? t('pr.field.noExchangeRate')
                    : `1 ${row.currency} = ${Number(row.rate).toLocaleString(locale, { maximumSignificantDigits: 10 })} ${row.baseCurrency}`,
              },
              {
                title: t('pr.field.exchangeRateDate'),
                dataIndex: 'rateDate',
                key: 'rateDate',
                render: (v: string | null) => v ?? '—',
              },
              {
                title: t('pr.field.exchangeRateSource'),
                dataIndex: 'source',
                key: 'source',
                render: (v: string | null) => v ?? '—',
              },
            ]}
          />
              ),
            },
          ]}
        />
        ) : null}
        </>
      }
      aside={
        pr.status === 'draft' ? (
          <Card title={t('pr.submitCard')} size="small" variant="borderless">
            <Typography.Paragraph type="secondary">
              {t('pr.submitBody')}
            </Typography.Paragraph>
            <Button type="primary" loading={submitBusy} onClick={() => void submit()}>
              {t('pr.submit')}
            </Button>
          </Card>
        ) : null
      }
    >
      {error ? <ErrorState message={error} onRetry={() => void load()} /> : null}
      <ApprovalProgress documentType="purchase_requisition" documentId={pr.id} defaultCollapsed />
      <Card title={t('pr.lineItems')} variant="borderless">
        {pr.status === 'draft' ? (
          <Space wrap style={{ marginBottom: 12 }}>
            <Typography.Text type="secondary">{t('infoSurvey.rfq.bulkHint')}</Typography.Text>
            <Button
              disabled={selectedLineIds.length < 2}
              onClick={() => {
                const [first, ...rest] = selectedLineIds;
                if (!first) return;
                setInitialApplyTo(rest);
                setDrawerLineId(first);
              }}
            >
              {t('infoSurvey.rfq.configureSelected')} ({selectedLineIds.length})
            </Button>
          </Space>
        ) : null}
        <EnterpriseTable<LineRow>
          rowKey="id"
          columns={lineColumns}
          dataSource={pr.lines}
          pagination={false}
          rowSelection={{
            selectedRowKeys: selectedLineIds,
            onChange: (keys) => setSelectedLineIds(keys.map(String)),
            getCheckboxProps: (record: LineRow) => ({
              disabled: record.lineType === 'delivery',
            }),
          }}
        />
      </Card>
      <PrLineRfqRequirementsDrawer
        open={Boolean(drawerLineId)}
        onClose={() => setDrawerLineId(null)}
        line={prLineOptions.find((l) => l.id === drawerLineId) ?? null}
        allLines={prLineOptions}
        editable={pr.status === 'draft'}
        initialApplyTo={initialApplyTo}
        onChanged={() => void refreshRequirements(pr.id)}
      />
    </DetailWorkspace>
  );
}
