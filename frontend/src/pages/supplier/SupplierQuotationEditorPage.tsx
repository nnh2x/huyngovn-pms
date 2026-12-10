import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Alert,
  App as AntApp,
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Space,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import dayjs from 'dayjs';
import { useSourcingInvitationsApi } from '../../api/sourcing-invitations';
import { useSupplierQuotationsApi } from '../../api/supplier-quotations';
import { StatusTag } from '../../components/layout/StatusTag';
import { EnterpriseTable } from '../../components/ui/EnterpriseTable';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/LocaleProvider';
import type { QuoteFormContext, SupplierQuotationDetail, DeliveryLocationRef, AllocationLocationRef, QuotationLatestNegotiation } from '../../types/sourcing';
import { formatMoney } from '../../utils/format';

function formatIntQty(value?: string | null): string {
  if (value == null) return '\u2014';
  const n = Number(value);
  return Number.isFinite(n) ? String(Math.trunc(n)) : String(value);
}

function moneyInputFormatter(
  value: string | number | undefined,
  locale: 'vi' | 'en',
): string {
  if (value == null || value === '') return '';
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US', {
    maximumFractionDigits: 2,
  }).format(n);
}

function moneyInputParser(
  value: string | undefined,
  locale: 'vi' | 'en',
): number {
  const cleaned =
    locale === 'vi'
      ? String(value ?? '').replace(/\./g, '').replace(',', '.')
      : String(value ?? '').replace(/,/g, '');
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

type LineInput = {
  sourcingEventLineId: string;
  lineNumber: number;
  amount: string;
  unitPrice: string;
  description?: string | null;
  lineType?: string | null;
  deliveryLocation?: DeliveryLocationRef | null;
  deliveryLocations?: AllocationLocationRef[];
  /** Supplier-entered shipping fee per allocation, parallel to deliveryLocations. */
  deliveryFeeAmounts?: string[];
  /** Latest buyer negotiation proposal for this line, when present. */
  latestNegotiation?: QuotationLatestNegotiation | null;
};

export function SupplierQuotationEditorPage() {
  const { getSupplierQuotation, createSupplierQuotation, updateSupplierQuotationDraft, submitSupplierQuotation, reviseSupplierQuotation } = useSupplierQuotationsApi();
  const { getInvitationQuoteForm } = useSourcingInvitationsApi();

  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const invitationId = searchParams.get('invitationId');
  const isCreate = id === 'new';
  const { session } = useAuth();
  const { t, locale } = useI18n();
  const { message } = AntApp.useApp();
  const navigate = useNavigate();

  const [quote, setQuote] = useState<SupplierQuotationDetail | null>(null);
  const [formCtx, setFormCtx] = useState<QuoteFormContext | null>(null);
  const [currency, setCurrency] = useState('VND');
  const [validityDate, setValidityDate] = useState('2030-12-31');
  const [leadTimeDays, setLeadTimeDays] = useState(14);
  const [lines, setLines] = useState<LineInput[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<'save' | 'submit' | 'revise' | null>(null);

  const editable = quote?.status === 'draft' || isCreate;

  const liveTotal = useMemo(
    () =>
      lines.reduce((sum, l) => {
        const goods = parseFloat(l.unitPrice) || 0;
        const fees = (l.deliveryFeeAmounts ?? []).reduce(
          (acc, f) => acc + (parseFloat(f) || 0),
          0,
        );
        return sum + goods + fees;
      }, 0),
    [lines],
  );

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      if (isCreate) {
        if (!invitationId) {
          throw new Error('Missing invitationId query parameter.');
        }
        const ctx = await getInvitationQuoteForm(invitationId);
        setFormCtx(ctx);
        setLines(
          ctx.lines.map((l) => ({
            sourcingEventLineId: l.id,
            lineNumber: l.lineNumber,
            amount: l.amount,
            unitPrice: l.amount,
            description: l.description,
            lineType: l.lineType,
            deliveryLocation: l.deliveryLocation,
            deliveryLocations: l.deliveryLocations,
            deliveryFeeAmounts: (l.deliveryLocations ?? []).map(() => ''),
          })),
        );
        setQuote(null);
      } else if (id) {
        const detail = await getSupplierQuotation(id);
        setQuote(detail);
        setCurrency(detail.currency);
        setValidityDate(detail.validityDate.slice(0, 10));
        setLeadTimeDays(detail.leadTimeDays ?? 0);
        setLines(
          detail.lines.map((l, index) => ({
            sourcingEventLineId: l.sourcingEventLineId,
            lineNumber: index + 1,
            amount: l.lineTotal,
            unitPrice: l.unitPrice,
            description: l.description,
            lineType: l.lineType,
            deliveryLocation: l.deliveryLocation,
            deliveryLocations: l.deliveryLocations,
            latestNegotiation: l.latestNegotiation ?? null,
            deliveryFeeAmounts: (l.deliveryLocations ?? []).map((loc) => {
              const recorded = (l.deliveryFees ?? []).find(
                (fee) => fee.deliveryLocationId === loc.id,
              );
              return recorded && Number(recorded.feeAmount) > 0
                ? recorded.feeAmount
                : '';
            }),
          })),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load failed');
    } finally {
      setLoading(false);
    }
  }, [session?.token, id, isCreate, invitationId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveDraft(): Promise<void> {
    if (!session?.token) return;
    setBusy('save');
    setError(null);
    try {
      const payload = {
        currency,
        validityDate,
        leadTimeDays: Number(leadTimeDays) || 0,
        lines: lines.map((l) => ({
          sourcingEventLineId: l.sourcingEventLineId,
          unitPrice: l.unitPrice,
          lineTotal: l.unitPrice,
          deliveryFees: l.deliveryLocations?.length
            ? l.deliveryLocations.map((loc, i) => ({
                deliveryLocationId: loc.id,
                feeAmount: l.deliveryFeeAmounts?.[i] || '0',
              }))
            : undefined,
        })),
      };
      if (isCreate && invitationId) {
        const created = await createSupplierQuotation({
          sourcingEventSupplierInvitationId: invitationId,
          ...payload,
        });
        message.success(t('common.createdSuccess'));
        void navigate(`/supplier/quotations/${created.id}`, { replace: true });
      } else if (id) {
        const updated = await updateSupplierQuotationDraft(id,
          payload,
        );
        setQuote(updated);
        message.success(t('common.saved'));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(null);
    }
  }

  async function submitQuotation(): Promise<void> {
    if (!session?.token || !quote?.id) return;
    setBusy('submit');
    setError(null);
    try {
      await submitSupplierQuotation(quote.id);
      message.success(t('common.submittedSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submit failed');
    } finally {
      setBusy(null);
    }
  }

  async function reviseQuotation(): Promise<void> {
    if (!session?.token || !quote?.id) return;
    setBusy('revise');
    setError(null);
    try {
      await reviseSupplierQuotation(quote.id);
      message.success(t('common.updatedSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Revise failed');
    } finally {
      setBusy(null);
    }
  }

  const lineColumns: TableColumnsType<LineInput> = useMemo(
    () => [
      { title: '#', dataIndex: 'lineNumber', key: 'lineNumber', width: 56 },
      {
        title: 'Description',
        key: 'description',
        width: 260,
        render: (_, line) => line.description || '—',
      },
      {
        title: t('pr.field.deliveryPoint'),
        key: 'deliveryPoint',
        width: 300,
        render: (_, line) => {
          if (line.deliveryLocation) {
            return (
              <span>
                <strong>
                  {[line.deliveryLocation.code, line.deliveryLocation.name]
                    .filter(Boolean)
                    .join(' · ')}
                </strong>
                {line.deliveryLocation.address ? (
                  <>
                    <br />
                    <Typography.Text type="secondary">
                      {line.deliveryLocation.address}
                    </Typography.Text>
                  </>
                ) : null}
              </span>
            );
          }
          if (line.deliveryLocations?.length) {
            return (
              <span>
                {line.deliveryLocations.map((loc, i) => (
                  <span
                    key={`${loc.id}-${i}`}
                    style={{ display: 'block', marginBottom: 6 }}
                  >
                    <strong>
                      {[loc.code, loc.name].filter(Boolean).join(' · ')}
                    </strong>
                    {loc.address ? (
                      <>
                        <br />
                        <Typography.Text type="secondary">{loc.address}</Typography.Text>
                      </>
                    ) : null}
                  </span>
                ))}
              </span>
            );
          }
          return '\u2014';
        },
      },
      {
        title: t('pr.field.deliveryQty'),
        key: 'deliveryQty',
        width: 140,
        align: 'right',
        render: (_, line) => {
          if (!line.deliveryLocations?.length) return '\u2014';
          return (
            <span>
              {line.deliveryLocations.map((loc, i) => (
                <span
                  key={`${loc.id}-${i}`}
                  style={{ display: 'block', marginBottom: 6 }}
                >
                  <Typography.Text strong>{formatIntQty(loc.quantity)}</Typography.Text>
                </span>
              ))}
            </span>
          );
        },
      },
      {
        title: t('pr.field.deliveryCharge'),
        key: 'deliveryCharge',
        width: 190,
        render: (_, line) => {
          if (!line.deliveryLocations?.length) return '\u2014';
          return (
            <span>
              {line.deliveryLocations.map((loc, i) => (
                <span
                  key={`${loc.id}-${i}`}
                  style={{ display: 'block', marginBottom: 6 }}
                >
                  <InputNumber
                    min={0}
                    precision={2}
                    step={0.01}
                    formatter={(v) => moneyInputFormatter(v, locale)}
                    parser={(v) => moneyInputParser(v, locale)}
                    value={
                      line.deliveryFeeAmounts?.[i]
                        ? Number(line.deliveryFeeAmounts[i]) || undefined
                        : undefined
                    }
                    onChange={(v) =>
                      setLines((prev) =>
                        prev.map((r) =>
                          r.sourcingEventLineId === line.sourcingEventLineId
                            ? {
                                ...r,
                                deliveryFeeAmounts: (r.deliveryLocations ?? []).map(
                                  (_l, li) =>
                                    li === i
                                      ? (v?.toString() ?? '')
                                      : (r.deliveryFeeAmounts?.[li] ?? ''),
                                ),
                              }
                            : r,
                        ),
                      )
                    }
                    disabled={!editable}
                    placeholder="0"
                    aria-label={`Delivery fee line ${line.lineNumber} point ${i + 1}`}
                    style={{ width: '100%' }}
                  />
                </span>
              ))}
            </span>
          );
        },
      },
      {
        title: 'Unit price',
        key: 'unitPrice',
        render: (_, line) => (
          <InputNumber
            min={0}
            precision={2}
            step={0.01}
            formatter={(v) => moneyInputFormatter(v, locale)}
            parser={(v) => moneyInputParser(v, locale)}
            value={Number(line.unitPrice) || undefined}
            onChange={(v) =>
              setLines((prev) =>
                prev.map((r) =>
                  r.sourcingEventLineId === line.sourcingEventLineId
                    ? { ...r, unitPrice: v?.toString() ?? '' }
                    : r,
                ),
              )
            }
            disabled={!editable}
            aria-label={`Unit price line ${line.lineNumber}`}
            style={{ width: '100%' }}
          />
        ),
      },
    ],
    [editable, locale, t],
  );

  if (loading) {
    return (
      <LoadingSkeleton
        variant="form"
        formFields={3}
        formColumns={3}
        sections={1}
        tableRows={4}
        tableColumns={3}
      />
    );
  }

  const title = quote?.documentNumber ?? formCtx?.documentNumber ?? 'New quotation';
  const description =
    formCtx?.title ??
    (quote ? `Event #${quote.sourcingEventId.slice(0, 8)}` : 'Compose quote lines before deadline');

  return (
    <div className="ws-form">
      <PageHeader
        kicker="Supplier / Quotations"
        title={title}
        description={description}
        actions={
          <Space wrap>
            <Link to="/supplier/quotations">
              <Button>Back to list</Button>
            </Link>
            {quote?.status === 'draft' ? (
              <Button
                type="primary"
                loading={busy === 'submit'}
                disabled={busy !== null}
                onClick={() => void submitQuotation()}
              >
                Submit quotation
              </Button>
            ) : null}
            {quote?.status === 'submitted' ? (
              <Button
                loading={busy === 'revise'}
                disabled={busy !== null}
                onClick={() => void reviseQuotation()}
              >
                {t('supplier.quote.revise')}
              </Button>
            ) : null}
          </Space>
        }
      />

      {error ? (
        <ErrorState
          message={error}
          onRetry={() => void load()}
          style={{ marginBottom: 16 }}
        />
      ) : null}

      {quote ? (
        <Space style={{ marginBottom: 16 }}>
          <StatusTag
            status={
              quote.negotiationStatus === 'negotiating'
                ? 'negotiating'
                : quote.status
            }
          />
          <Typography.Text>
            {t('common.total')}: {formatMoney(quote.totalAmount, quote.currency, locale)}
          </Typography.Text>
        </Space>
      ) : null}

      {quote?.status === 'closed' ? (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={t('supplier.quote.closedTitle')}
          description={t('supplier.quote.closedHint')}
          action={
            quote.sourcingEventSupplierInvitationId ? (
              <Link
                to={`/supplier/quotations/new?invitationId=${quote.sourcingEventSupplierInvitationId}`}
              >
                <Button type="primary" size="small">
                  {t('supplier.quote.createNew')}
                </Button>
              </Link>
            ) : undefined
          }
        />
      ) : null}

      {lines.some((l) => l.latestNegotiation) ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={t('sourcingDetail.supplierQuotes.latestNegotiation')}
          description={
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {lines
                .filter((l) => l.latestNegotiation)
                .map((line) => {
                  const neg = line.latestNegotiation!;
                  return (
                    <li key={line.sourcingEventLineId}>
                      <strong>{line.description || `#${line.lineNumber}`}</strong>
                      {neg.targetUnitPrice != null ? (
                        <>
                          {' — '}
                          {t('sourcingDetail.supplierQuotes.targetUnitPrice')}:{' '}
                          <strong>
                            {formatMoney(neg.targetUnitPrice, currency, locale)}
                          </strong>
                        </>
                      ) : null}
                      {neg.deliveryFeeTargets.map((fee) => (
                        <span key={fee.deliveryLocationId}>
                          {' — '}
                          {t('sourcingDetail.supplierQuotes.targetDeliveryFee')}{' '}
                          {[fee.code, fee.name].filter(Boolean).join(' · ')}:{' '}
                          <strong>
                            {formatMoney(fee.targetFeeAmount, currency, locale)}
                          </strong>
                          {fee.currentFeeAmount != null
                            ? ` (${t('sourcingDetail.supplierQuotes.currentPrice')} ${formatMoney(fee.currentFeeAmount, currency, locale)})`
                            : ''}
                        </span>
                      ))}
                      {neg.note ? <span>{` — ${neg.note}`}</span> : null}
                    </li>
                  );
                })}
            </ul>
          }
        />
      ) : null}

      <Card variant="borderless">
        <Form layout="vertical" onFinish={() => void saveDraft()}>
          <FormFieldsGrid>
            <Form.Item label="Currency">
              <Input
                value={currency}
                maxLength={3}
                onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                disabled={!editable}
              />
            </Form.Item>
            <Form.Item label="Validity date">
              <DatePicker
                style={{ width: '100%' }}
                value={validityDate ? dayjs(validityDate) : null}
                onChange={(d) =>
                  setValidityDate(d ? d.format('YYYY-MM-DD') : '')
                }
                disabled={!editable}
              />
            </Form.Item>
            <Form.Item label="Lead time (days)">
              <InputNumber
                min={0}
                style={{ width: '100%' }}
                value={leadTimeDays}
                onChange={(v) => setLeadTimeDays(typeof v === 'number' ? v : 0)}
                disabled={!editable}
              />
            </Form.Item>
          </FormFieldsGrid>

          <EnterpriseTable
            rowKey="sourcingEventLineId"
            pagination={false}
            columns={lineColumns}
            dataSource={lines}
            style={{ marginTop: 16 }}
          />

          {editable ? (
            <div className="ws-form__actions">
              <Typography.Text strong style={{ marginRight: 'auto' }}>
                {t('common.total')}: {formatMoney(liveTotal.toFixed(2), currency, locale)}
              </Typography.Text>
              <Link to="/supplier/quotations">
                <Button>Cancel</Button>
              </Link>
              <Button
                type="primary"
                htmlType="submit"
                loading={busy === 'save'}
                disabled={busy !== null}
              >
                Save draft
              </Button>
            </div>
          ) : null}
        </Form>
      </Card>
    </div>
  );
}

function FormFieldsGrid({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: 16,
      }}
    >
      {children}
    </div>
  );
}