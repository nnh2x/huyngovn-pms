import { useBudgetAccountsApi } from '../../api/budget-accounts';
import { useFiscalApi } from '../../api/fiscal';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { App as AntApp, Button, DatePicker, Form, Input, Select } from 'antd';
import dayjs from 'dayjs';
import { useI18n } from '../../i18n/LocaleProvider';
import { useToken, MasterPanel, DataTable, MiniForm } from './shared';

export function MasterDataFiscalBudgetPanel() {
  const { listBudgetAccounts, createBudgetAccount } = useBudgetAccountsApi();
  const { listFiscalYears, createFiscalYear } = useFiscalApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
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
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [accountsLoading, setAccountsLoading] = useState(true);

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
  }, [token]);

  useEffect(() => {
    void reloadYears().catch((e) => setError(String(e)));
  }, [reloadYears]);

  useEffect(() => {
    if (!token || !periodId) return;
    setAccountsLoading(true);
    void listBudgetAccounts(periodId)
      .then(setAccounts)
      .catch((e) => setError(String(e)))
      .finally(() => setAccountsLoading(false));
  }, [token, periodId]);

  async function submitYear(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      await createFiscalYear({
        code: fyCode.trim(),
        startsOn: fyStart,
        endsOn: fyEnd,
      });
      setFyCode('');
      setFyStart('');
      setFyEnd('');
      message.success(t('common.createdSuccess'));
      await reloadYears();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fiscal year failed');
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token || !periodId) return;
    setBusy(true);
    try {
      await createBudgetAccount({
        fiscalPeriodId: periodId,
        code: code.trim(),
        name: name.trim(),
        approvalThresholdAmount: threshold,
        overspendPolicy: 'block',
      });
      setCode('');
      setName('');
      message.success(t('common.createdSuccess'));
      setAccounts(await listBudgetAccounts(periodId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  const openPeriods = years.flatMap((y) =>
    y.periods
      .filter((p) => p.status === 'open')
      .map((p) => ({ id: p.id, label: `${y.code} · P${p.periodNumber}` })),
  );

  return (
    <MasterPanel title={t('master.fiscal')} error={error}>
      <DataTable
        headers={['Fiscal year', 'Periods']}
        loading={loading}
        rows={years.map((y) => [
          y.code,
          String(y.periods.length),
        ])}
      />
      <MiniForm onSubmit={submitYear} busy={busy}>
        <Form.Item label={t('master.field.yearCode')} required style={{ marginBottom: 0 }}>
          <Input placeholder="FY2026" value={fyCode} onChange={(e) => setFyCode(e.target.value)} required style={{ minWidth: 120 }} />
        </Form.Item>
        <Form.Item label="Start" required style={{ marginBottom: 0 }}>
          <DatePicker
            format="YYYY-MM-DD"
            placeholder="Start"
            style={{ minWidth: 160 }}
            value={fyStart ? dayjs(fyStart) : null}
            onChange={(d) => setFyStart(d ? d.format('YYYY-MM-DD') : '')}
          />
        </Form.Item>
        <Form.Item label="End" required style={{ marginBottom: 0 }}>
          <DatePicker
            format="YYYY-MM-DD"
            placeholder="End"
            style={{ minWidth: 160 }}
            value={fyEnd ? dayjs(fyEnd) : null}
            onChange={(d) => setFyEnd(d ? d.format('YYYY-MM-DD') : '')}
          />
        </Form.Item>
        <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>Create fiscal year</Button>
      </MiniForm>
      <Form.Item label="Open period" style={{ marginTop: 16, maxWidth: 320 }}>
        <Select value={periodId} onChange={setPeriodId} options={openPeriods.map((p) => ({ value: p.id, label: p.label }))} />
      </Form.Item>
      <DataTable
        headers={['Code', 'Name']}
        loading={accountsLoading}
        rows={accounts.map((a) => [a.code, a.name])}
      />
      <MiniForm onSubmit={submit} busy={busy}>
        <Form.Item label={t('master.field.budgetCode')} required style={{ marginBottom: 0 }}>
          <Input value={code} onChange={(e) => setCode(e.target.value)} required style={{ minWidth: 120 }} />
        </Form.Item>
        <Form.Item label={t('master.field.name')} required style={{ marginBottom: 0 }}>
          <Input value={name} onChange={(e) => setName(e.target.value)} required style={{ minWidth: 160 }} />
        </Form.Item>
        <Form.Item label={t('master.field.threshold')} style={{ marginBottom: 0 }}>
          <Input value={threshold} onChange={(e) => setThreshold(e.target.value)} style={{ minWidth: 120 }} />
        </Form.Item>
        <Button type="primary" htmlType="submit" disabled={busy || !periodId} loading={busy}>Add budget account</Button>
      </MiniForm>
    </MasterPanel>
  );
}
