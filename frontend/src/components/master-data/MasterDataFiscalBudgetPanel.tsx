import { useBudgetAccountsApi, type BudgetAccount } from '../../api/budget-accounts';
import { useFiscalApi, type FiscalYear } from '../../api/fiscal';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { App as AntApp, Button, DatePicker, Drawer, Flex, Form, Input, Select } from 'antd';
import { AccountBookOutlined, CalendarOutlined, PlusOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useI18n } from '../../i18n/LocaleProvider';
import { formatMoney } from '../../utils/format';
import { TabStrip } from '../ui/TabStrip';
import { confirmDialog } from '../ui/ConfirmDialog';
import { useToken, MasterPanel, MasterToolbar, RowActions, DataTable } from './shared';

type OverspendPolicy = 'block' | 'warn' | 'allow_with_approval';
type FiscalTab = 'years' | 'accounts';

/**
 * Fiscal master data split into two tabs (template-style TabStrip):
 * fiscal years on one tab, budget accounts on the other — each with its
 * own toolbar create button, edit/delete row actions and Drawer form.
 */
export function MasterDataFiscalBudgetPanel() {
  const { listBudgetAccounts, createBudgetAccount, updateBudgetAccount, deleteBudgetAccount } = useBudgetAccountsApi();
  const { listFiscalYears, createFiscalYear, updateFiscalYear, deleteFiscalYear } = useFiscalApi();

  const token = useToken();
  const { t, locale } = useI18n();
  const { message } = AntApp.useApp();
  // Tab lives in the URL (?tab=years|accounts) so links/bookmarks open
  // the right tab, and each tab fetches its own data only when opened.
  const [searchParams, setSearchParams] = useSearchParams();
  const tab: FiscalTab = searchParams.get('tab') === 'accounts' ? 'accounts' : 'years';
  const setTab = (next: FiscalTab) =>
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        params.set('tab', next);
        return params;
      },
      { replace: true },
    );
  const yearsLoadedRef = useRef(false);
  const [years, setYears] = useState<Awaited<ReturnType<typeof listFiscalYears>>>(
    [] as Awaited<ReturnType<typeof listFiscalYears>>,
  );
  const [fyCode, setFyCode] = useState('');
  const [fyStart, setFyStart] = useState('');
  const [fyEnd, setFyEnd] = useState('');
  const [periodId, setPeriodId] = useState('');
  const [accounts, setAccounts] = useState<Awaited<ReturnType<typeof listBudgetAccounts>>>([]);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [threshold, setThreshold] = useState('1000.00');
  const [policy, setPolicy] = useState<OverspendPolicy>('block');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [accountsLoading, setAccountsLoading] = useState(true);
  const [yearDrawerOpen, setYearDrawerOpen] = useState(false);
  const [accountDrawerOpen, setAccountDrawerOpen] = useState(false);
  const [editingYear, setEditingYear] = useState<FiscalYear | null>(null);
  const [editingAccount, setEditingAccount] = useState<BudgetAccount | null>(null);

  const tabs = useMemo(
    () => [
      { id: 'years' as FiscalTab, label: t('fiscal.years'), icon: <CalendarOutlined /> },
      { id: 'accounts' as FiscalTab, label: t('fiscal.accounts'), icon: <AccountBookOutlined /> },
    ],
    [t],
  );

  const reloadYears = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const y = await listFiscalYears();
      setYears(y);
      const open = y.flatMap((yr) => yr.periods.filter((p) => p.status === 'open'));
      if (open[0]) setPeriodId(open[0].id);
    } finally {
      setLoading(false);
    }
  }, [token, listFiscalYears]);

  // Fetch fiscal years when the Years tab opens (and once on a direct
  // deep link into Accounts, which needs the period list).
  useEffect(() => {
    if (tab === 'years' || !yearsLoadedRef.current) {
      void reloadYears()
        .then(() => {
          yearsLoadedRef.current = true;
        })
        .catch((e) => setError(String(e)));
    }
  }, [tab, reloadYears]);

  // Budget accounts are fetched only while the Accounts tab is open.
  useEffect(() => {
    if (!token || !periodId || tab !== 'accounts') return;
    setAccountsLoading(true);
    void listBudgetAccounts(periodId)
      .then(setAccounts)
      .catch((e) => setError(String(e)))
      .finally(() => setAccountsLoading(false));
  }, [token, periodId, tab, listBudgetAccounts]);

  const reloadAccounts = useCallback(async () => {
    if (!token || !periodId) return;
    setAccounts(await listBudgetAccounts(periodId));
  }, [token, periodId, listBudgetAccounts]);

  function resetYearForm() {
    setEditingYear(null);
    setFyCode('');
    setFyStart('');
    setFyEnd('');
  }

  function openCreateYear() {
    resetYearForm();
    setYearDrawerOpen(true);
  }

  function openEditYear(year: FiscalYear) {
    setEditingYear(year);
    setFyCode(year.code);
    setFyStart(year.startsOn);
    setFyEnd(year.endsOn);
    setYearDrawerOpen(true);
  }

  function closeYearDrawer() {
    setYearDrawerOpen(false);
    resetYearForm();
  }

  async function submitYear(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      if (editingYear) {
        await updateFiscalYear(editingYear.id, {
          code: fyCode.trim(),
          startsOn: fyStart,
          endsOn: fyEnd,
        });
        message.success(t('common.updatedSuccess'));
      } else {
        await createFiscalYear({
          code: fyCode.trim(),
          startsOn: fyStart,
          endsOn: fyEnd,
        });
        message.success(t('common.createdSuccess'));
      }
      closeYearDrawer();
      await reloadYears();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fiscal year failed');
    } finally {
      setBusy(false);
    }
  }

  function removeYear(year: FiscalYear) {
    confirmDialog({
      title: t('master.deleteConfirmTitle'),
      content: `${year.code} — ${t('master.deleteConfirmDesc')}`,
      okText: t('suppliers.delete'),
      cancelText: t('common.cancel'),
      danger: true,
      onOk: async () => {
        await deleteFiscalYear(year.id);
        message.success(t('master.deletedSuccess'));
        await reloadYears();
      },
    });
  }

  function resetAccountForm() {
    setEditingAccount(null);
    setCode('');
    setName('');
    setThreshold('1000.00');
    setPolicy('block');
  }

  function openCreateAccount() {
    resetAccountForm();
    setAccountDrawerOpen(true);
  }

  function openEditAccount(account: BudgetAccount) {
    setEditingAccount(account);
    setCode(account.code);
    setName(account.name);
    setThreshold(account.approvalThresholdAmount ?? '1000.00');
    setPolicy(account.overspendPolicy ?? 'block');
    setAccountDrawerOpen(true);
  }

  function closeAccountDrawer() {
    setAccountDrawerOpen(false);
    resetAccountForm();
  }

  async function submitAccount(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token || !periodId) return;
    setBusy(true);
    try {
      if (editingAccount) {
        await updateBudgetAccount(editingAccount.id, {
          code: code.trim(),
          name: name.trim(),
          approvalThresholdAmount: threshold,
          overspendPolicy: policy,
        });
        message.success(t('common.updatedSuccess'));
      } else {
        await createBudgetAccount({
          fiscalPeriodId: periodId,
          code: code.trim(),
          name: name.trim(),
          approvalThresholdAmount: threshold,
          overspendPolicy: policy,
        });
        message.success(t('common.createdSuccess'));
      }
      closeAccountDrawer();
      await reloadAccounts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  function removeAccount(account: BudgetAccount) {
    confirmDialog({
      title: t('master.deleteConfirmTitle'),
      content: `${account.code} · ${account.name} — ${t('master.deleteConfirmDesc')}`,
      okText: t('suppliers.delete'),
      cancelText: t('common.cancel'),
      danger: true,
      onOk: async () => {
        await deleteBudgetAccount(account.id);
        message.success(t('master.deletedSuccess'));
        await reloadAccounts();
      },
    });
  }

  const openPeriods = years.flatMap((y) =>
    y.periods
      .filter((p) => p.status === 'open')
      .map((p) => ({ id: p.id, label: `${y.code} · P${p.periodNumber}` })),
  );

  const policyLabel = (value?: string) =>
    value === 'warn'
      ? t('fiscal.policyWarn')
      : value === 'allow_with_approval'
        ? t('fiscal.policyAllow')
        : t('fiscal.policyBlock');

  return (
    <>
      <TabStrip
        tabs={tabs}
        activeId={tab}
        onChange={(id) => setTab(id as FiscalTab)}
      />

      {tab === 'years' ? (
        <MasterPanel title={t('fiscal.years')} error={error}>
          <MasterToolbar count={years.length} onCreate={openCreateYear} createLabel={t('fiscal.addYear')} />
          <DataTable
            headers={[t('master.field.yearCode'), t('fiscal.periods'), '']}
            loading={loading}
            rows={years.map((y) => [
              y.code,
              String(y.periods.length),
              <RowActions
                key={`${y.id}-actions`}
                onEdit={() => openEditYear(y)}
                onDelete={() => removeYear(y)}
              />,
            ])}
          />
        </MasterPanel>
      ) : (
        <MasterPanel title={t('fiscal.accounts')} error={error}>
          <Flex align="flex-end" wrap="wrap" gap="middle" style={{ marginBottom: 16 }}>
            <Form.Item label={t('fiscal.openPeriod')} style={{ marginBottom: 0, minWidth: 260 }}>
              <Select value={periodId} onChange={setPeriodId} options={openPeriods.map((p) => ({ value: p.id, label: p.label }))} />
            </Form.Item>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              disabled={!periodId}
              onClick={openCreateAccount}
            >
              {t('fiscal.addAccount')}
            </Button>
          </Flex>
          <DataTable
            headers={[
              t('master.field.budgetCode'),
              t('master.field.name'),
              t('master.field.threshold'),
              t('fiscal.policy'),
              '',
            ]}
            loading={accountsLoading}
            rows={accounts.map((a) => [
              a.code,
              a.name,
              a.approvalThresholdAmount ? formatMoney(a.approvalThresholdAmount, 'VND', locale) : '—',
              policyLabel(a.overspendPolicy),
              <RowActions
                key={`${a.id}-actions`}
                onEdit={() => openEditAccount(a)}
                onDelete={() => removeAccount(a)}
              />,
            ])}
          />
        </MasterPanel>
      )}

      <Drawer
        title={editingYear ? t('fiscal.editYear') : t('fiscal.addYear')}
        open={yearDrawerOpen}
        onClose={closeYearDrawer}
        width={420}
      >
        <form onSubmit={(e) => void submitYear(e)}>
          <Form layout="vertical" component={false}>
            <Form.Item label={t('master.field.yearCode')} required>
              <Input placeholder="FY2026" value={fyCode} onChange={(e) => setFyCode(e.target.value)} required />
            </Form.Item>
            <Form.Item label={t('delegations.start')} required>
              <DatePicker
                format="YYYY-MM-DD"
                placeholder={t('delegations.start')}
                style={{ width: '100%' }}
                value={fyStart ? dayjs(fyStart) : null}
                onChange={(d) => setFyStart(d ? d.format('YYYY-MM-DD') : '')}
              />
            </Form.Item>
            <Form.Item label={t('delegations.end')} required>
              <DatePicker
                format="YYYY-MM-DD"
                placeholder={t('delegations.end')}
                style={{ width: '100%' }}
                value={fyEnd ? dayjs(fyEnd) : null}
                onChange={(d) => setFyEnd(d ? d.format('YYYY-MM-DD') : '')}
              />
            </Form.Item>
          </Form>
          <Flex justify="flex-end" gap="small">
            <Button onClick={closeYearDrawer} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>
              {editingYear ? t('common.save') : t('fiscal.addYear')}
            </Button>
          </Flex>
        </form>
      </Drawer>

      <Drawer
        title={editingAccount ? t('fiscal.editAccount') : t('fiscal.addAccount')}
        open={accountDrawerOpen}
        onClose={closeAccountDrawer}
        width={420}
      >
        <form onSubmit={(e) => void submitAccount(e)}>
          <Form layout="vertical" component={false}>
            <Form.Item label={t('master.field.budgetCode')} required>
              <Input value={code} onChange={(e) => setCode(e.target.value)} required />
            </Form.Item>
            <Form.Item label={t('master.field.name')} required>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </Form.Item>
            <Form.Item label={t('master.field.threshold')}>
              <Input value={threshold} onChange={(e) => setThreshold(e.target.value)} inputMode="decimal" />
            </Form.Item>
            <Form.Item label={t('fiscal.policy')}>
              <Select
                value={policy}
                onChange={(v) => setPolicy(v as OverspendPolicy)}
                style={{ width: '100%' }}
                options={[
                  { value: 'block', label: t('fiscal.policyBlock') },
                  { value: 'warn', label: t('fiscal.policyWarn') },
                  { value: 'allow_with_approval', label: t('fiscal.policyAllow') },
                ]}
              />
            </Form.Item>
          </Form>
          <Flex justify="flex-end" gap="small">
            <Button onClick={closeAccountDrawer} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>
              {editingAccount ? t('common.save') : t('fiscal.addAccount')}
            </Button>
          </Flex>
        </form>
      </Drawer>
    </>
  );
}
