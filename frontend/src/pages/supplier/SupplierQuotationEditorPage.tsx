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
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Skeleton,
  Space,
  Table,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import dayjs from 'dayjs';
import {
  useSourcingInvitationsApi,
} from '../../api/sourcing-invitations';
import {
  useSupplierQuotationsApi,
} from '../../api/supplier-quotations';
import { useAuth } from '../../context/AuthContext';
import { StatusTag } from '../../components/layout/StatusTag';
import { PageHeader } from '../../components/ui/PageHeader';
import type { QuoteFormContext, SupplierQuotationDetail } from '../../types/sourcing';

type LineInput = {
  sourcingEventLineId: string;
  lineNumber: number;
  amount: string;
  unitPrice: string;
};

export function SupplierQuotationEditorPage() {
  const { getSupplierQuotation, createSupplierQuotation, updateSupplierQuotationDraft, submitSupplierQuotation } = useSupplierQuotationsApi();
  const { getInvitationQuoteForm } = useSourcingInvitationsApi();

  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const invitationId = searchParams.get('invitationId');
  const isCreate = id === 'new';
  const { session } = useAuth();
  const navigate = useNavigate();

  const [quote, setQuote] = useState<SupplierQuotationDetail | null>(null);
  const [formCtx, setFormCtx] = useState<QuoteFormContext | null>(null);
  const [currency, setCurrency] = useState('VND');
  const [validityDate, setValidityDate] = useState('2030-12-31');
  const [leadTimeDays, setLeadTimeDays] = useState(14);
  const [lines, setLines] = useState<LineInput[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<'save' | 'submit' | null>(null);

  const editable = quote?.status === 'draft' || isCreate;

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
        })),
      };
      if (isCreate && invitationId) {
        const created = await createSupplierQuotation({
          sourcingEventSupplierInvitationId: invitationId,
          ...payload,
        });
        void navigate(`/supplier/quotations/${created.id}`, { replace: true });
      } else if (id) {
        const updated = await updateSupplierQuotationDraft(id,
          payload,
        );
        setQuote(updated);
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
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submit failed');
    } finally {
      setBusy(null);
    }
  }

  const lineColumns: TableColumnsType<LineInput> = useMemo(
    () => [
      { title: '#', dataIndex: 'lineNumber', key: 'lineNumber', width: 56 },
      {
        title: 'Event line budget',
        dataIndex: 'amount',
        key: 'amount',
      },
      {
        title: 'Unit price',
        key: 'unitPrice',
        render: (_, line) => (
          <Input
            value={line.unitPrice}
            onChange={(e) =>
              setLines((prev) =>
                prev.map((r) =>
                  r.sourcingEventLineId === line.sourcingEventLineId
                    ? { ...r, unitPrice: e.target.value }
                    : r,
                ),
              )
            }
            disabled={!editable}
            aria-label={`Unit price line ${line.lineNumber}`}
          />
        ),
      },
    ],
    [editable],
  );

  if (loading) {
    return <Skeleton active paragraph={{ rows: 10 }} />;
  }

  const title = quote?.documentNumber ?? formCtx?.documentNumber ?? 'New quotation';
  const description =
    formCtx?.title ??
    (quote ? `Event ${quote.sourcingEventId.slice(0, 8)}…` : 'Compose quote lines before deadline');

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
          </Space>
        }
      />

      {error ? (
        <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
      ) : null}

      {quote ? (
        <Space style={{ marginBottom: 16 }}>
          <StatusTag status={quote.status} />
          <Typography.Text>Total: {quote.totalAmount}</Typography.Text>
        </Space>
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

          <Table
            rowKey="sourcingEventLineId"
            size="middle"
            pagination={false}
            columns={lineColumns}
            dataSource={lines}
            style={{ marginTop: 16 }}
            scroll={{ x: 'max-content' }}
          />

          {editable ? (
            <div className="ws-form__actions">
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