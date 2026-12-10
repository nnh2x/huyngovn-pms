import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  App as AntApp,
  Button,
  Checkbox,
  Form,
  Input,
  Select,
  Space,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { useBudgetAccountsApi } from '../../api/budget-accounts';
import { useFiscalApi, type FiscalPeriod } from '../../api/fiscal';
import { useItemsApi } from '../../api/items';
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
import type { ItemMaster } from '../../types/item';

type LineDraft = {
  lineNumber: number;
  budgetAccountId: string;
  itemMasterId: string;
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
  const { list: listCurrencies } = useCurrenciesApi();
  const { getProcurementConfig } = useProcurementConfigApi();
  const { listOrgUnits } = useOrganizationApi();
  const { getBudgetReportSummary } = useBudgetReportsApi();
  const { message } = AntApp.useApp();

  const { session } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [periods, setPeriods] = useState<FiscalPeriod[]>([]);
  const [fiscalPeriodId, setFiscalPeriodId] = useState('');
  const [accounts, setAccounts] = useState<{ id: string; label: string }[]>([]);
  const [catalogItems, setCatalogItems] = useState<ItemMaster[]>([]);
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
    void listItems()
      .then(setCatalogItems)
      .catch(() => setCatalogItems([]))
      .finally(() => setOptionsLoading(false));
  }, [session?.token, listItems]);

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
        if (departments[0]) setOrgUnitId(departments[0].id);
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
    const categoryAccount = item?.categoryId
      ? accounts.find((account) => budgetRows.find((row) => row.budgetAccountId === account.id)?.itemCategoryId === item.categoryId)
      : undefined;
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

  function budgetCheck(line: LineDraft): string | null {
    if (!line.itemMasterId || !line.budgetAccountId) return null;
    const budget = budgetRows.find((row) => row.budgetAccountId === line.budgetAccountId);
    if (!budget) return 'Chưa có dữ liệu ngân sách cho tài khoản này.';
    if (exchangeRate === null) return `Chưa có tỷ giá ${currency} → ${baseCurrency}; chưa thể kiểm tra số dư quy đổi.`;
    const requested = lines
      .filter((row) => row.budgetAccountId === line.budgetAccountId)
      .reduce((sum, row) => sum + (Number(row.amount) || 0), 0) * exchangeRate;
    const available = Number(budget.availability.availableAmount);
    return requested > available
      ? `Vượt ngân sách còn ${available.toLocaleString()} ${baseCurrency} (đang yêu cầu ~${requested.toLocaleString()} ${baseCurrency}).`
      : `Còn ${available.toLocaleString()} ${baseCurrency} trước yêu cầu này.`;
  }

  async function onSubmit(): Promise<void> {
    if (!session?.token || !fiscalPeriodId || !orgUnitId) return;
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
        currency,
        orgUnitId,
        neededByDate: lines.map((line) => line.neededByDate).filter(Boolean).sort()[0],
        expiresAt: expiresAt || undefined,
        title: title.trim() || undefined,
        lines: lines.map((l) => ({
          lineNumber: l.lineNumber,
          budgetAccountId: l.budgetAccountId,
          amount: l.amount,
          description: l.description.trim() || undefined,
          itemMasterId: l.itemMasterId || undefined,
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
        title: t('pr.col.budget'),
        key: 'budget',
        width: 220,
        render: (_, line, index) => (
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
          {budgetCheck(line) ? <Typography.Text type="secondary">{budgetCheck(line)}</Typography.Text> : null}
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
    [accounts, activeCatalog, lines.length, t],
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
            <Form.Item label="Người yêu cầu">
              <Input value={session?.email ?? ''} readOnly />
            </Form.Item>
            <Form.Item label="Ngày tạo yêu cầu">
              <Input value={new Date().toLocaleDateString(locale)} readOnly />
            </Form.Item>
            <Form.Item label="Hạn cần nhận hàng">
              <Input type="date" value={lines.find((line) => line.neededByDate)?.neededByDate ?? ''} onChange={(event) => setLines((current) => current.map((line) => ({ ...line, neededByDate: event.target.value })))} />
            </Form.Item>
            <Form.Item label="Ngày hết hạn yêu cầu">
              <Input type="date" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} />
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
