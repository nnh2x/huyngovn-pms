import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  App as AntApp,
  Button,
  Checkbox,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Select,
  Space,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import dayjs from 'dayjs';
import { useBudgetAccountsApi, type BudgetAccount } from '../../api/budget-accounts';
import { useFiscalApi, type FiscalPeriod } from '../../api/fiscal';
import { useItemsApi } from '../../api/items';
import { useItemCategoriesApi } from '../../api/item-categories';
import { usePurchaseRequisitionsApi } from '../../api/purchase-requisitions';
import { useCurrenciesApi, type Currency } from '../../api/currencies';
import { useProcurementConfigApi } from '../../api/procurement-config';
import { useOrganizationApi, type OrgUnit } from '../../api/organization';
import { useBudgetReportsApi, type BudgetReportRow } from '../../api/budget-reports';
import { FormSection, FormWorkspace } from '../../components/layout/workspaces';
import { EnterpriseTable } from '../../components/ui/EnterpriseTable';
import { ErrorState } from '../../components/ui/ErrorState';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/LocaleProvider';
import type { ItemCategory, ItemMaster } from '../../types/item';

type LineDraft = {
  lineNumber: number;
  budgetAccountId: string;
  itemMasterId: string;
  quantity: string;
  amount: string;
  description: string;
  neededByDate: string;
};

export function BuyerCreatePurchaseRequisitionPage() {
  const { createPurchaseRequisition, submitPurchaseRequisition } =
    usePurchaseRequisitionsApi();
  const { listBudgetAccounts } = useBudgetAccountsApi();
  const { listFiscalYears } = useFiscalApi();
  const { listItems } = useItemsApi();
  const { listItemCategories } = useItemCategoriesApi();
  const { list: listCurrencies, listRates } = useCurrenciesApi();
  const { getProcurementConfig } = useProcurementConfigApi();
  const { listOrgUnits } = useOrganizationApi();
  const { getBudgetReportSummary } = useBudgetReportsApi();
  const { message } = AntApp.useApp();

  const { session } = useAuth();
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const [periods, setPeriods] = useState<FiscalPeriod[]>([]);
  const [fiscalPeriodId, setFiscalPeriodId] = useState('');
  const [accounts, setAccounts] = useState<(BudgetAccount & { label: string })[]>([]);
  const [catalogItems, setCatalogItems] = useState<ItemMaster[]>([]);
  const [categories, setCategories] = useState<ItemCategory[]>([]);
  const [requisitionType, setRequisitionType] = useState<'goods' | 'service' | 'mixed'>('goods');
  const [title, setTitle] = useState('');
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [currency, setCurrency] = useState('VND');
  const [baseCurrency, setBaseCurrency] = useState('VND');
  const [exchangeRate, setExchangeRate] = useState<number | null>(1);
  const [orgUnits, setOrgUnits] = useState<OrgUnit[]>([]);
  const [orgUnitId, setOrgUnitId] = useState('');
  const [budgetRows, setBudgetRows] = useState<BudgetReportRow[]>([]);
  const [expiresAt, setExpiresAt] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([
    {
      lineNumber: 1,
      budgetAccountId: '',
      itemMasterId: '',
      quantity: '1',
      amount: '1000.00',
      description: 'Line 1',
      neededByDate: '',
    },
  ]);
  const [alsoSubmit, setAlsoSubmit] = useState(false);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [accountsLoading, setAccountsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!session?.token) return;
    void Promise.all([listItems(), listItemCategories()])
      .then(([items, categoryRows]) => { setCatalogItems(items); setCategories(categoryRows); })
      .catch(() => setCatalogItems([]))
      .finally(() => setOptionsLoading(false));
  }, [session?.token, listItems, listItemCategories]);

  useEffect(() => {
    if (!session?.token) return;
    void Promise.all([listCurrencies({ page: 1, limit: 200 }), getProcurementConfig(), listOrgUnits({ page: 1, limit: 200 })])
      .then(([result, config, orgResult]) => {
        const active = result.data.filter((row) => row.status === 'active');
        setCurrencies(active);
        const base = config.defaultCurrency || 'VND';
        setBaseCurrency(base);
        setCurrency(active.some((row) => row.code === base) ? base : active[0]?.code ?? base);
        const departments = orgResult.data.filter((unit) => unit.type === 'department' && unit.status === 'active');
        setOrgUnits(departments);
      })
      .catch(() => setCurrencies([]));
  }, [session?.token, listCurrencies, getProcurementConfig, listOrgUnits]);

  useEffect(() => {
    if (!session?.token || !currency || !baseCurrency) return;
    const selected = currencies.find((row) => row.code === currency);
    const base = currencies.find((row) => row.code === baseCurrency);
    if (currency === baseCurrency) { setExchangeRate(1); return; }
    if (!selected || !base) { setExchangeRate(null); return; }
    setExchangeRate(null);
    void listRates({ currencyId: selected.id, page: 1, limit: 200 })
      .then(({ data }) => {
        const direct = data.find((row) => row.fromCurrencyId === selected.id && row.toCurrencyId === base.id);
        const inverse = data.find((row) => row.fromCurrencyId === base.id && row.toCurrencyId === selected.id);
        setExchangeRate(direct ? Number(direct.rate) : inverse ? 1 / Number(inverse.rate) : null);
      })
      .catch(() => setExchangeRate(null));
  }, [session?.token, currency, baseCurrency, currencies, listRates]);

  useEffect(() => {
    if (!session?.token) return;
    void (async () => {
      try {
        const years = await listFiscalYears();
        const open = years.flatMap((y) =>
          y.periods.filter((p) => p.status === 'open'),
        );
        setPeriods(open);
        if (open[0]) setFiscalPeriodId(open[0].id);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load fiscal');
      }
    })();
  }, [session?.token, listFiscalYears]);

  useEffect(() => {
    if (!session?.token || !fiscalPeriodId) return;
    setAccountsLoading(true);
    void (async () => {
      try {
        const [rows, report] = await Promise.all([
          listBudgetAccounts(fiscalPeriodId),
          getBudgetReportSummary({ fiscalPeriodId }),
        ]);
        setBudgetRows(report);
        setAccounts(
          rows.map((a) => ({
            ...a,
            id: a.id,
            label: `${a.code} — ${a.name}`,
          })),
        );
        if (rows[0]) {
          setLines((prev) =>
            prev.map((l) => ({
              ...l,
              budgetAccountId: l.budgetAccountId || rows[0]!.id,
            })),
          );
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load budgets');
      } finally {
        setAccountsLoading(false);
      }
    })();
  }, [session?.token, fiscalPeriodId, listBudgetAccounts, getBudgetReportSummary]);

  function addLine(): void {
    setLines((prev) => [
      ...prev,
      {
        lineNumber: prev.length + 1,
        budgetAccountId: accounts[0]?.id ?? '',
        itemMasterId: '',
        quantity: '1',
        amount: '500.00',
        description: `Line ${prev.length + 1}`,
        neededByDate: '',
      },
    ]);
  }

  function removeLine(index: number): void {
    setLines((prev) =>
      prev
        .filter((_, i) => i !== index)
        .map((line, i) => ({ ...line, lineNumber: i + 1 })),
    );
  }

  function onItemPick(index: number, itemId: string): void {
    const item = catalogItems.find((i) => i.id === itemId);
    const itemCategoryIds = item?.categoryIds?.length ? item.categoryIds : item?.categoryId ? [item.categoryId] : [];
    const categoryAccount = accounts.find((account) => account.itemCategoryId && itemCategoryIds.includes(account.itemCategoryId));
    setLines((prev) =>
      prev.map((l, i) =>
        i === index
          ? {
              ...l,
              itemMasterId: itemId,
              budgetAccountId: categoryAccount?.id ?? l.budgetAccountId,
              description: item ? `${item.itemCode} — ${item.name}` : l.description,
            }
          : l,
      ),
    );
  }

  const budgetSummary = useMemo(() => {
    const grouped = new Map<string, number>();
    for (const line of lines) {
      if (!line.itemMasterId || !line.budgetAccountId) continue;
      grouped.set(line.budgetAccountId, (grouped.get(line.budgetAccountId) ?? 0) + (Number(line.amount) || 0));
    }
    return [...grouped].map(([accountId, amount]) => {
      const account = accounts.find((row) => row.id === accountId);
      const budget = budgetRows.find((row) => row.budgetAccountId === accountId);
      const requested = exchangeRate === null ? null : amount * exchangeRate;
      const available = budget ? Number(budget.availability.availableAmount) : null;
      return { accountId, label: account?.label ?? accountId, requested, available, remaining: requested !== null && available !== null ? available - requested : null };
    });
  }, [lines, accounts, budgetRows, exchangeRate]);

  async function onSubmit(): Promise<void> {
    if (!session?.token || !fiscalPeriodId) return;
    if (!orgUnitId) {
      setError('Chọn phòng ban yêu cầu để định tuyến phê duyệt.');
      return;
    }
    if (expiresAt && lines.some((line) => line.neededByDate && expiresAt < line.neededByDate)) {
      setError('Ngày hết hạn phải sau ngày cần nhận hàng.');
      return;
    }
    if (lines.some((l) => !l.budgetAccountId || !l.amount)) {
      setError('Each line needs a budget account and amount.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      let pr = await createPurchaseRequisition({
        fiscalPeriodId,
        requisitionType,
        currency,
        orgUnitId,
        neededByDate: lines.map((line) => line.neededByDate).filter(Boolean).sort()[0],
        expiresAt: expiresAt || undefined,
        title: title.trim() || undefined,
        lines: lines.map((l) => ({
          lineNumber: l.lineNumber,
          budgetAccountId: l.budgetAccountId,
          amount: l.amount,
          quantity: l.quantity || undefined,
          description: l.description.trim() || undefined,
          itemMasterId: l.itemMasterId || undefined,
          neededByDate: l.neededByDate || undefined,
        })),
      });
      if (alsoSubmit) {
        pr = await submitPurchaseRequisition(pr.id);
        message.success(t('common.submittedSuccess'));
      } else {
        message.success(t('common.createdSuccess'));
      }
      void navigate(`/buyer/purchase-requisitions/${pr.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed');
    } finally {
      setBusy(false);
    }
  }

  const activeCatalog = useMemo(
    () => catalogItems.filter((i) => i.status === 'active'),
    [catalogItems],
  );

  const lineColumns: TableColumnsType<LineDraft> = useMemo(
    () => [
      { title: '#', dataIndex: 'lineNumber', width: 56 },
      {
        title: t('pr.col.item'),
        key: 'item',
        width: 220,
        render: (_, line, index) => (
          <Select
            loading={optionsLoading}
            aria-label={`${t('pr.col.item')} #${line.lineNumber}`}
            value={line.itemMasterId || undefined}
            onChange={(v) => onItemPick(index, v ?? '')}
            allowClear
            placeholder={t('pr.field.optional')}
            options={[
              { value: '', label: '—' },
              ...activeCatalog.map((i) => ({
                value: i.id,
                label: `${i.itemCode} — ${i.name}`,
              })),
            ]}
            style={{ width: '100%' }}
          />
        ),
      },
      {
        title: 'Ngành hàng',
        key: 'categories',
        width: 200,
        render: (_, line) => {
          const item = activeCatalog.find((row) => row.id === line.itemMasterId);
          const ids = item?.categoryIds?.length ? item.categoryIds : item?.categoryId ? [item.categoryId] : [];
          return ids.map((id) => categories.find((category) => category.id === id)?.name).filter(Boolean).join(', ') || '—';
        },
      },
      {
        title: 'Số lượng',
        key: 'quantity',
        width: 150,
        render: (_, line, index) => {
          const item = activeCatalog.find((row) => row.id === line.itemMasterId);
          return (
            <Space direction="vertical" size={2}>
              <InputNumber
                min={0.0001}
                precision={4}
                value={Number(line.quantity) || undefined}
                onChange={(value) => setLines((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, quantity: value?.toString() ?? '' } : row))}
                aria-label={`Số lượng dòng ${line.lineNumber}`}
              />
              <Typography.Text type="secondary" style={{ fontSize: 11 }}>{item?.defaultUomCode ?? 'đơn vị'}</Typography.Text>
            </Space>
          );
        },
      },
      {
        title: t('pr.col.budget'),
        key: 'budget',
        width: 220,
        render: (_, line, index) => (
          <Space direction="vertical" size={4} style={{ width: '100%' }}>
            <Select
              loading={accountsLoading}
              aria-label={`${t('pr.col.budget')} #${line.lineNumber}`}
              value={line.budgetAccountId || undefined}
              onChange={(v) =>
                setLines((prev) =>
                  prev.map((r, i) =>
                    i === index ? { ...r, budgetAccountId: v } : r,
                  ),
                )
              }
              options={accounts.map((a) => ({ value: a.id, label: a.label }))}
              style={{ width: '100%' }}
            />
          </Space>
        ),
      },
      {
        title: t('pr.col.amount'),
        key: 'amount',
        width: 140,
        render: (_, line, index) => (
          <Input
            aria-label={`${t('pr.col.amount')} #${line.lineNumber}`}
            value={line.amount}
            onChange={(e) =>
              setLines((prev) =>
                prev.map((r, i) =>
                  i === index ? { ...r, amount: e.target.value } : r,
                ),
              )
            }
          />
        ),
      },
      {
        title: 'Description',
        key: 'description',
        render: (_, line, index) => (
          <Input
            aria-label={`Description #${line.lineNumber}`}
            value={line.description}
            onChange={(e) =>
              setLines((prev) =>
                prev.map((r, i) =>
                  i === index ? { ...r, description: e.target.value } : r,
                ),
              )
            }
          />
        ),
      },
      {
        title: '',
        key: 'actions',
        width: 80,
        render: (_, __, index) =>
          lines.length > 1 ? (
            <Button
              type="text"
              danger
              size="small"
              onClick={() => removeLine(index)}
            >
              {t('pr.removeLine')}
            </Button>
          ) : null,
      },
    ],
    [accounts, activeCatalog, categories, lines.length, optionsLoading, accountsLoading, t],
  );

  return (
    <FormWorkspace
      kicker={t('kicker.buyer')}
      title={t('pr.newTitle')}
      description={t('pr.newDesc')}
      actions={
        <Link to="/buyer/master/items">
          <Button>{t('pr.catalog')}</Button>
        </Link>
      }
      alert={error ? <ErrorState message={error} /> : null}
    >
      <Form layout="vertical" onFinish={() => void onSubmit()}>
        <FormSection title={t('pr.header')}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: 16,
            }}
          >
            <Form.Item label={t('pr.field.fiscalPeriod')} required>
              <Select
                value={fiscalPeriodId || undefined}
                loading={periods.length === 0}
                onChange={setFiscalPeriodId}
                options={periods.map((p) => ({
                  value: p.id,
                  label: `Period ${p.periodNumber} (${p.startDate} → ${p.endDate})`,
                }))}
              />
            </Form.Item>
            <Form.Item label="Phòng ban yêu cầu" required>
              <Select showSearch optionFilterProp="label" value={orgUnitId || undefined} onChange={setOrgUnitId} options={orgUnits.map((unit) => ({ value: unit.id, label: `${unit.code} · ${unit.name}` }))} placeholder="Chọn phòng ban để định tuyến phê duyệt" />
            </Form.Item>
            <Form.Item label="Loại yêu cầu mua hàng" required>
              <Select value={requisitionType} onChange={setRequisitionType} options={[{ value: 'goods', label: 'Hàng hóa' }, { value: 'service', label: 'Dịch vụ' }, { value: 'mixed', label: 'Hàng hóa và dịch vụ' }]} />
            </Form.Item>
            <Form.Item label="Người yêu cầu">
              <Input value={session?.email ?? ''} readOnly />
            </Form.Item>
            <Form.Item label="Ngày tạo yêu cầu">
              <DatePicker disabled value={dayjs()} format="YYYY-MM-DD" style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item label="Thời gian yêu cầu (ngày cần nhận)">
              <DatePicker format="YYYY-MM-DD" value={lines.find((line) => line.neededByDate)?.neededByDate ? dayjs(lines.find((line) => line.neededByDate)!.neededByDate) : null} onChange={(value) => setLines((current) => current.map((line) => ({ ...line, neededByDate: value?.format('YYYY-MM-DD') ?? '' })))} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item label="Ngày hết hạn yêu cầu">
              <DatePicker format="YYYY-MM-DD" value={expiresAt ? dayjs(expiresAt) : null} onChange={(value) => setExpiresAt(value?.format('YYYY-MM-DD') ?? '')} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item label={t('pr.field.title')}>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('pr.field.optional')}
              />
            </Form.Item>
            <Form.Item label="Currency" required>
              <Select showSearch optionFilterProp="label" value={currency} onChange={setCurrency} options={[{ value: currency, label: currency }, ...currencies.filter((row) => row.code !== currency).map((row) => ({ value: row.code, label: `${row.code} · ${row.name}` }))]} />
            </Form.Item>
            <Form.Item label="Tỷ giá quy đổi ngân sách">
              <Input readOnly value={exchangeRate === null ? 'Chưa có tỷ giá' : `1 ${currency} = ${exchangeRate.toLocaleString(locale, { maximumSignificantDigits: 10 })} ${baseCurrency}`} />
            </Form.Item>
          </div>
          <div style={{ marginTop: 12, padding: 12, background: '#fafafa', borderRadius: 6 }}>
            <Typography.Text strong>Kiểm tra ngân sách</Typography.Text>
            {budgetSummary.length === 0 ? <Typography.Paragraph type="secondary" style={{ margin: '6px 0 0' }}>Chọn item để xem ngân sách liên quan.</Typography.Paragraph> : budgetSummary.map((row) => (
              <Typography.Paragraph key={row.accountId} type={row.remaining !== null && row.remaining < 0 ? 'danger' : 'secondary'} style={{ margin: '6px 0 0' }}>
                {row.label}: {row.available === null ? 'Chưa có dữ liệu ngân sách' : `còn ${row.available.toLocaleString()} ${baseCurrency}`}
                {row.requested === null ? ` · Chưa có tỷ giá ${currency} → ${baseCurrency}` : ` · Đề nghị ${row.requested.toLocaleString()} ${baseCurrency} · Sau đề nghị ${Math.max(row.remaining ?? 0, 0).toLocaleString()} ${baseCurrency}`}
              </Typography.Paragraph>
            ))}
          </div>
        </FormSection>

        <FormSection title={t('pr.lines')}>
          <EnterpriseTable<LineDraft>
            rowKey="lineNumber"
            pagination={false}
            columns={lineColumns}
            dataSource={lines}
          />
          <Button style={{ marginTop: 12 }} onClick={addLine}>
            {t('pr.addLine')}
          </Button>
        </FormSection>

        <div className="ws-form__actions">
          <Space wrap>
            <Link to="/buyer/purchase-requisitions">
              <Button>{t('common.cancel')}</Button>
            </Link>
            <Checkbox
              checked={alsoSubmit}
              onChange={(e) => setAlsoSubmit(e.target.checked)}
            >
              {t('pr.submitAfter')}
            </Checkbox>
          </Space>
          <Button
            type="primary"
            htmlType="submit"
            loading={busy}
            disabled={periods.length === 0}
          >
            {t('pr.create')}
          </Button>
        </div>
      </Form>
    </FormWorkspace>
  );
}
