import {
  useBudgetAccountsApi,
} from '../../api/budget-accounts';
import {
  useCompanyProfileApi,
} from '../../api/company-profile';
import {
  useCostCentersApi,
} from '../../api/cost-centers';
import {
  useDeliveryLocationsApi,
} from '../../api/delivery-locations';
import {
  useFiscalApi,
} from '../../api/fiscal';
import {
  useOrganizationApi,
} from '../../api/organization';
import {
  useProcurementConfigApi,
} from '../../api/procurement-config';
import {
  useUnitsOfMeasureApi,
} from '../../api/units-of-measure';
import {
  useEmployeesApi,
} from '../../api/employees';
import {
  useApprovalWorkflowsApi,
  APPROVAL_DOCUMENT_TYPES,
} from '../../api/approval-workflows';
import {
  useBuyerSuppliersApi,
  type BuyerSupplierLink,
} from '../../api/buyer-suppliers';
import {
  useBuyerSupplierDirectoryApi,
  type BuyerSupplierDirectoryEntry,
} from '../../api/buyer-supplier-directory';
import { useItemCategoriesApi } from '../../api/item-categories';
import type { ItemCategory } from '../../types/item';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import {
  App as AntApp,
  Button,
  Card,
  Drawer,
  Flex,
  Form,
  Input,
  InputNumber,
  Select,
  Space,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/LocaleProvider';
import { formatDate } from '../../utils/format';
import { FilterBar } from '../layout/FilterBar';
import { StatusTag } from '../layout/StatusTag';
import { Badge } from '../ui/Badge';
import { confirmDialog } from '../ui/ConfirmDialog';
import { EnterpriseTable } from '../ui/EnterpriseTable';
import { ErrorState } from '../ui/ErrorState';
import { PageHeader } from '../ui/PageHeader';

function useToken() {
  const { session } = useAuth();
  return session?.token;
}

export function MasterDataUomPanel() {
  const { listUnitsOfMeasure, createUnitOfMeasure, updateUnitOfMeasure, listUomConversions, createUomConversion } = useUnitsOfMeasureApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listUnitsOfMeasure>>>([]);
  const [conversions, setConversions] = useState<Awaited<ReturnType<typeof listUomConversions>>>([]);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [fromUomId, setFromUomId] = useState('');
  const [toUomId, setToUomId] = useState('');
  const [factor, setFactor] = useState('1');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    const [units, conv] = await Promise.all([
      listUnitsOfMeasure(),
      listUomConversions(),
    ]);
    setRows(units);
    setConversions(conv);
  }, [token]);

  useEffect(() => {
    void load().catch((e) => setError(String(e)));
  }, [load]);

  useEffect(() => {
    if (!fromUomId && rows[0]) setFromUomId(rows[0].id);
    if (!toUomId && rows[1]) setToUomId(rows[1].id);
  }, [rows, fromUomId, toUomId]);

  const codeById = (id: string) => rows.find((r) => r.id === id)?.code ?? id.slice(0, 8);

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      await createUnitOfMeasure({ code: code.trim(), name: name.trim() });
      setCode('');
      setName('');
      message.success(t('common.createdSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  async function submitConversion(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token || !fromUomId || !toUomId) return;
    setBusy(true);
    try {
      await createUomConversion({
        fromUomId,
        toUomId,
        factor: Number(factor),
      });
      message.success(t('common.createdSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Conversion failed');
    } finally {
      setBusy(false);
    }
  }

  async function toggleUom(id: string, status: string): Promise<void> {
    if (!token) return;
    const next = status === 'active' ? 'inactive' : 'active';
    setBusy(true);
    try {
      await updateUnitOfMeasure(id, { status: next });
      message.success(t('common.updatedSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <MasterPanel title={t('master.uom')} error={error}>
      <DataTable
        headers={['Code', 'Name', 'Status', '']}
        rows={rows.map((r) => [
          r.code,
          r.name,
          <Badge key={r.id} status={r.status} />,
          <Button
            key={`${r.id}-t`}
            type="default"
            disabled={busy}
            onClick={() => void toggleUom(r.id, r.status)}
          >
            {r.status === 'active' ? 'Inactivate' : 'Activate'}
          </Button>,
        ])}
      />
      <MiniForm onSubmit={submit} busy={busy}>
        <Form.Item label={t('master.field.code')} required style={{ marginBottom: 0 }}>
          <Input value={code} onChange={(e) => setCode(e.target.value)} required style={{ minWidth: 120 }} />
        </Form.Item>
        <Form.Item label={t('master.field.name')} required style={{ marginBottom: 0 }}>
          <Input value={name} onChange={(e) => setName(e.target.value)} required style={{ minWidth: 160 }} />
        </Form.Item>
        <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>Add UOM</Button>
      </MiniForm>
      <SectionTitle>Conversions</SectionTitle>
      <DataTable
        headers={['From', 'To', 'Factor']}
        rows={conversions.map((c) => [
          codeById(c.fromUomId),
          codeById(c.toUomId),
          c.factor,
        ])}
      />
      <MiniForm onSubmit={submitConversion} busy={busy}>
        <Form.Item label={t('master.field.fromUom')} style={{ marginBottom: 0 }}>
          <Select value={fromUomId} onChange={setFromUomId} style={{ minWidth: 110 }} options={rows.map((r) => ({ value: r.id, label: r.code }))} />
        </Form.Item>
        <Form.Item label={t('master.field.toUom')} style={{ marginBottom: 0 }}>
          <Select value={toUomId} onChange={setToUomId} style={{ minWidth: 110 }} options={rows.map((r) => ({ value: r.id, label: r.code }))} />
        </Form.Item>
        <Form.Item label={t('master.field.factor')} style={{ marginBottom: 0 }}>
          <InputNumber min={0} value={Number(factor) || 0} onChange={(v) => setFactor(v != null ? String(v) : '1')} style={{ minWidth: 110 }} />
        </Form.Item>
        <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>Add conversion</Button>
      </MiniForm>
    </MasterPanel>
  );
}

export function MasterDataLocationsPanel() {
  const { listDeliveryLocations, createDeliveryLocation } = useDeliveryLocationsApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listDeliveryLocations>>>([]);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setRows(await listDeliveryLocations());
  }, [token]);

  useEffect(() => {
    void load().catch((e) => setError(String(e)));
  }, [load]);

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      await createDeliveryLocation({
        code: code.trim(),
        name: name.trim(),
        addressLine1: address.trim(),
        city: city.trim(),
        country: 'VN',
      });
      setCode('');
      setName('');
      setAddress('');
      setCity('');
      message.success(t('common.createdSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <MasterPanel title={t('master.locations')} error={error}>
      <DataTable
        headers={['Code', 'Name', 'City', 'Status']}
        rows={rows.map((r) => [
          r.code ?? '—',
          r.name,
          r.city ?? '—',
          <Badge key={r.id} status={r.status} />,
        ])}
      />
      <MiniForm onSubmit={submit} busy={busy}>
        <Form.Item label={t('master.field.code')} required style={{ marginBottom: 0 }}>
          <Input value={code} onChange={(e) => setCode(e.target.value)} required style={{ minWidth: 120 }} />
        </Form.Item>
        <Form.Item label={t('master.field.name')} required style={{ marginBottom: 0 }}>
          <Input value={name} onChange={(e) => setName(e.target.value)} required style={{ minWidth: 140 }} />
        </Form.Item>
        <Form.Item label={t('master.field.address')} required style={{ marginBottom: 0 }}>
          <Input value={address} onChange={(e) => setAddress(e.target.value)} required style={{ minWidth: 160 }} />
        </Form.Item>
        <Form.Item label={t('master.field.city')} required style={{ marginBottom: 0 }}>
          <Input value={city} onChange={(e) => setCity(e.target.value)} required style={{ minWidth: 120 }} />
        </Form.Item>
        <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>Add location</Button>
      </MiniForm>
    </MasterPanel>
  );
}

export function MasterDataCostCentersPanel() {
  const { listCostCenters, createCostCenter } = useCostCentersApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listCostCenters>>>([]);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setRows(await listCostCenters());
  }, [token]);

  useEffect(() => {
    void load().catch((e) => setError(String(e)));
  }, [load]);

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      await createCostCenter({ code: code.trim(), name: name.trim() });
      setCode('');
      setName('');
      message.success(t('common.createdSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <MasterPanel title={t('master.costCenters')} error={error}>
      <DataTable
        headers={['Code', 'Name', 'Status']}
        rows={rows.map((r) => [r.code, r.name, <Badge key={r.id} status={r.status} />])}
      />
      <MiniForm onSubmit={submit} busy={busy}>
        <Form.Item label={t('master.field.code')} required style={{ marginBottom: 0 }}>
          <Input value={code} onChange={(e) => setCode(e.target.value)} required style={{ minWidth: 120 }} />
        </Form.Item>
        <Form.Item label={t('master.field.name')} required style={{ marginBottom: 0 }}>
          <Input value={name} onChange={(e) => setName(e.target.value)} required style={{ minWidth: 160 }} />
        </Form.Item>
        <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>Add cost center</Button>
      </MiniForm>
    </MasterPanel>
  );
}

export function MasterDataOrgPanel() {
  const { listOrgUnits, createOrgUnit } = useOrganizationApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listOrgUnits>>['data']>([]);
  const [type, setType] = useState<'department' | 'branch'>('department');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    const res = await listOrgUnits({ limit: 100 });
    setRows(res.data);
  }, [token]);

  useEffect(() => {
    void load().catch((e) => setError(String(e)));
  }, [load]);

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      await createOrgUnit({ type, code: code.trim(), name: name.trim() });
      setCode('');
      setName('');
      message.success(t('common.createdSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <MasterPanel title={t('master.org')} error={error}>
      <DataTable
        headers={['Type', 'Code', 'Name']}
        rows={rows.map((r) => [r.type, r.code, r.name])}
      />
      <MiniForm onSubmit={submit} busy={busy}>
        <Form.Item label="Type" style={{ marginBottom: 0 }}>
          <Select value={type} onChange={(v) => setType(v as typeof type)} style={{ minWidth: 140 }} options={[{ value: 'department', label: 'Department' }, { value: 'branch', label: 'Branch' }]} />
        </Form.Item>
        <Form.Item label={t('master.field.code')} required style={{ marginBottom: 0 }}>
          <Input value={code} onChange={(e) => setCode(e.target.value)} required style={{ minWidth: 120 }} />
        </Form.Item>
        <Form.Item label={t('master.field.name')} required style={{ marginBottom: 0 }}>
          <Input value={name} onChange={(e) => setName(e.target.value)} required style={{ minWidth: 160 }} />
        </Form.Item>
        <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>Add unit</Button>
      </MiniForm>
    </MasterPanel>
  );
}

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

  const reloadYears = useCallback(async () => {
    if (!token) return;
    const y = await listFiscalYears();
    setYears(y);
    const open = y.flatMap((yr) => yr.periods.filter((p) => p.status === 'open'));
    if (open[0]) setPeriodId(open[0].id);
  }, [token]);

  useEffect(() => {
    void reloadYears().catch((e) => setError(String(e)));
  }, [reloadYears]);

  useEffect(() => {
    if (!token || !periodId) return;
    void listBudgetAccounts(periodId)
      .then(setAccounts)
      .catch((e) => setError(String(e)));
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
          <Input type="date" value={fyStart} onChange={(e) => setFyStart(e.target.value)} required />
        </Form.Item>
        <Form.Item label="End" required style={{ marginBottom: 0 }}>
          <Input type="date" value={fyEnd} onChange={(e) => setFyEnd(e.target.value)} required />
        </Form.Item>
        <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>Create fiscal year</Button>
      </MiniForm>
      <Form.Item label="Open period" style={{ marginTop: 16, maxWidth: 320 }}>
        <Select value={periodId} onChange={setPeriodId} options={openPeriods.map((p) => ({ value: p.id, label: p.label }))} />
      </Form.Item>
      <DataTable
        headers={['Code', 'Name']}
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

export function MasterDataCompanyPanel() {
  const { getCompanyProfile, createCompanyProfile, updateCompanyProfile } = useCompanyProfileApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [profile, setProfile] = useState<Awaited<ReturnType<typeof getCompanyProfile>> | null>(null);
  const [missing, setMissing] = useState(false);
  const [legalName, setLegalName] = useState('');
  const [taxId, setTaxId] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    void getCompanyProfile()
      .then((p) => {
        setProfile(p);
        setMissing(false);
        setLegalName(p.legalName);
        setTaxId(p.taxId);
        setAddress(p.legalAddressLine1);
        setCity(p.legalCity);
      })
      .catch(() => {
        setMissing(true);
        setProfile(null);
      });
  }, [token]);

  async function save(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token || !profile) return;
    setBusy(true);
    try {
      const updated = await updateCompanyProfile(profile.id, {
        legalName: legalName.trim(),
        taxId: taxId.trim(),
        legalAddressLine1: address.trim(),
        legalCity: city.trim(),
      });
      setProfile(updated);
      message.success(t('common.saved'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  async function createProfile(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      const created = await createCompanyProfile({
        legalName: legalName.trim(),
        taxId: taxId.trim(),
        legalAddressLine1: address.trim(),
        legalCity: city.trim(),
        legalCountry: 'VN',
      });
      setProfile(created);
      setMissing(false);
      message.success(t('common.createdSuccess'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <MasterPanel title={t('master.company')} error={error}>
      {missing && !profile ? (
        <form onSubmit={(e) => void createProfile(e)} className="form-span">
          <Form layout="vertical" component={false}>
            <Typography.Text type="secondary">No company profile yet — create one for this tenant.</Typography.Text>
            <Form.Item label="Legal name" required><Input value={legalName} onChange={(e) => setLegalName(e.target.value)} /></Form.Item>
            <Form.Item label="Tax ID" required><Input value={taxId} onChange={(e) => setTaxId(e.target.value)} /></Form.Item>
            <Form.Item label="Address" required><Input value={address} onChange={(e) => setAddress(e.target.value)} /></Form.Item>
            <Form.Item label="City" required><Input value={city} onChange={(e) => setCity(e.target.value)} /></Form.Item>
            <Button type="primary" htmlType="submit" loading={busy} disabled={busy}>Create company profile</Button>
          </Form>
        </form>
      ) : !profile ? (
        <Typography.Text type="secondary">Loading…</Typography.Text>
      ) : (
        <form onSubmit={(e) => void save(e)} className="form-span">
          <Form layout="vertical" component={false}>
            <Form.Item label="Legal name"><Input value={legalName} onChange={(e) => setLegalName(e.target.value)} /></Form.Item>
            <Form.Item label="Tax ID"><Input value={taxId} onChange={(e) => setTaxId(e.target.value)} /></Form.Item>
            <Form.Item label="Address"><Input value={address} onChange={(e) => setAddress(e.target.value)} /></Form.Item>
            <Form.Item label="City"><Input value={city} onChange={(e) => setCity(e.target.value)} /></Form.Item>
            <Button type="primary" htmlType="submit" loading={busy} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
          </Form>
        </form>
      )}
    </MasterPanel>
  );
}

export function MasterDataProcurementConfigPanel() {
  const { getProcurementConfig, patchProcurementConfig } = useProcurementConfigApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [cfg, setCfg] = useState<Awaited<ReturnType<typeof getProcurementConfig>> | null>(null);
  const [currency, setCurrency] = useState('VND');
  const [paymentDays, setPaymentDays] = useState('30');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    void getProcurementConfig()
      .then((c) => {
        setCfg(c);
        setCurrency(c.defaultCurrency);
        setPaymentDays(String(c.defaultPaymentTermsDays));
      })
      .catch((e) => setError(String(e)));
  }, [token]);

  async function save(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      const next = await patchProcurementConfig({
        defaultCurrency: currency,
        defaultPaymentTermsDays: Number(paymentDays),
      });
      setCfg(next);
      message.success(t('common.saved'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <MasterPanel title={t('master.procurement')} error={error}>
      {cfg ? (
        <form onSubmit={(e) => void save(e)} className="form-span">
          <Form layout="vertical" component={false}>
            <Form.Item label="Default currency"><Input maxLength={3} value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} /></Form.Item>
            <Form.Item label="Payment terms (days)"><InputNumber min={0} value={Number(paymentDays)} onChange={(v) => setPaymentDays(v != null ? String(v) : '0')} style={{ width: '100%' }} /></Form.Item>
            <Typography.Text type="secondary">Incoterm: {cfg.defaultIncoterm}</Typography.Text>
            <Button type="primary" htmlType="submit" loading={busy} disabled={busy} style={{ marginTop: 16 }}>Save defaults</Button>
          </Form>
        </form>
      ) : (
        <Typography.Text type="secondary">Loading…</Typography.Text>
      )}
    </MasterPanel>
  );
}

export function MasterDataEmployeesPanel() {
  const { listEmployeeProfiles, listEmployeeDirectoryUsers, upsertEmployeeProfile, listApprovalDelegations, createApprovalDelegation, setEmployeeAccountStatus } = useEmployeesApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listEmployeeProfiles>>>([]);
  const [users, setUsers] = useState<Awaited<ReturnType<typeof listEmployeeDirectoryUsers>>>([]);
  const [userId, setUserId] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [delegations, setDelegations] = useState<Awaited<ReturnType<typeof listApprovalDelegations>>>([]);
  const [delegatorId, setDelegatorId] = useState('');
  const [delegateId, setDelegateId] = useState('');
  const [delegationStart, setDelegationStart] = useState('');
  const [delegationEnd, setDelegationEnd] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    const [profiles, directory, deleg] = await Promise.all([
      listEmployeeProfiles(),
      listEmployeeDirectoryUsers(),
      listApprovalDelegations(),
    ]);
    setRows(profiles);
    setUsers(directory);
    setDelegations(deleg);
  }, [token]);

  useEffect(() => {
    void load().catch((e) => setError(String(e)));
  }, [load]);

  useEffect(() => {
    if (!userId && users[0]) setUserId(users[0].id);
    if (!delegatorId && users[0]) setDelegatorId(users[0].id);
    if (!delegateId && users[1]) setDelegateId(users[1].id);
  }, [users, userId, delegatorId, delegateId]);

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token || !userId) return;
    setBusy(true);
    try {
      await upsertEmployeeProfile({
        userId,
        employeeCode: employeeCode.trim(),
        fullName: fullName.trim(),
        jobTitle: jobTitle.trim() || undefined,
      });
      setEmployeeCode('');
      setFullName('');
      setJobTitle('');
      message.success(t('common.saved'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  async function toggleStatus(uid: string, current: 'active' | 'inactive'): Promise<void> {
    if (!token) return;
    const next = current === 'active' ? 'inactive' : 'active';
    setBusy(true);
    try {
      await setEmployeeAccountStatus(uid, next);
      message.success(t('common.updatedSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <MasterPanel title={t('master.employees')} error={error}>
      <DataTable
        headers={['Code', 'Name', 'Email', 'Job title', 'Account', '']}
        rows={rows.map((r) => [
          r.employeeCode,
          r.fullName,
          r.email,
          r.jobTitle ?? '—',
          <Badge key={`${r.id}-st`} status={r.accountStatus} />,
          <Button
            key={`${r.id}-btn`}
            type="default"
            danger={r.accountStatus === 'active'}
            disabled={busy}
            onClick={() => {
              if (r.accountStatus === 'active') {
                confirmDialog({
                  title: 'Deactivate employee account?',
                  content: `${r.fullName} (${r.email})`,
                  okText: 'Deactivate',
                  cancelText: t('common.cancel'),
                  danger: true,
                  onOk: () => toggleStatus(r.userId, r.accountStatus),
                });
              } else {
                void toggleStatus(r.userId, r.accountStatus);
              }
            }}
          >
            {r.accountStatus === 'active' ? 'Deactivate' : 'Activate'}
          </Button>,
        ])}
      />
      <MiniForm onSubmit={submit} busy={busy}>
        <Form.Item label="User" style={{ marginBottom: 0 }}>
          <Select value={userId} onChange={setUserId} style={{ minWidth: 220 }} options={users.map((u) => ({ value: u.id, label: `${u.email} (${u.role})` }))} />
        </Form.Item>
        <Form.Item label={t('master.field.employeeCode')} required style={{ marginBottom: 0 }}>
          <Input value={employeeCode} onChange={(e) => setEmployeeCode(e.target.value)} required style={{ minWidth: 140 }} />
        </Form.Item>
        <Form.Item label={t('master.field.fullName')} required style={{ marginBottom: 0 }}>
          <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required style={{ minWidth: 160 }} />
        </Form.Item>
        <Form.Item label={t('master.field.jobTitle')} style={{ marginBottom: 0 }}>
          <Input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} style={{ minWidth: 140 }} />
        </Form.Item>
        <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>Save profile</Button>
      </MiniForm>
      <SectionTitle>Approval delegations</SectionTitle>
      <DataTable
        headers={['Delegator', 'Delegate', 'Start', 'End', 'Scope']}
        rows={delegations.map((d) => [
          d.delegatorEmail,
          d.delegateEmail,
          d.startsAt.slice(0, 10),
          d.endsAt.slice(0, 10),
          d.scope,
        ])}
      />
      <MiniForm
        onSubmit={async (e) => {
          e.preventDefault();
          if (!token || !delegatorId || !delegateId || !delegationStart || !delegationEnd) return;
          setBusy(true);
          try {
            await createApprovalDelegation({
              delegatorUserId: delegatorId,
              delegateUserId: delegateId,
              startsAt: new Date(delegationStart).toISOString(),
              endsAt: new Date(delegationEnd).toISOString(),
              scope: 'approval',
            });
            setDelegationStart('');
            setDelegationEnd('');
            message.success(t('common.createdSuccess'));
            await load();
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Delegation failed');
          } finally {
            setBusy(false);
          }
        }}
        busy={busy}
      >
        <Form.Item label="Delegator" style={{ marginBottom: 0 }}>
          <Select value={delegatorId} onChange={setDelegatorId} style={{ minWidth: 200 }} options={users.map((u) => ({ value: u.id, label: u.email }))} />
        </Form.Item>
        <Form.Item label="Delegate" style={{ marginBottom: 0 }}>
          <Select value={delegateId} onChange={setDelegateId} style={{ minWidth: 200 }} options={users.map((u) => ({ value: u.id, label: u.email }))} />
        </Form.Item>
        <Form.Item label="Start" required style={{ marginBottom: 0 }}>
          <Input type="datetime-local" value={delegationStart} onChange={(e) => setDelegationStart(e.target.value)} required />
        </Form.Item>
        <Form.Item label="End" required style={{ marginBottom: 0 }}>
          <Input type="datetime-local" value={delegationEnd} onChange={(e) => setDelegationEnd(e.target.value)} required />
        </Form.Item>
        <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>Add delegation</Button>
      </MiniForm>
    </MasterPanel>
  );
}

export function MasterDataApprovalWorkflowsPanel() {
  const { listApprovalWorkflows, createApprovalWorkflow, activateApprovalWorkflow, getApprovalWorkflow, newVersionApprovalWorkflow, matchApprovalWorkflow } = useApprovalWorkflowsApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listApprovalWorkflows>>>([]);
  const [name, setName] = useState('');
  const [documentType, setDocumentType] =
    useState<(typeof APPROVAL_DOCUMENT_TYPES)[number]>('purchase_requisition');
  const [steps, setSteps] = useState([{ stepIndex: 1, approverRole: 'buyer' }]);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Awaited<ReturnType<typeof getApprovalWorkflow>> | null>(
    null,
  );
  const [matchAmount, setMatchAmount] = useState('1000.00');
  const [matchResult, setMatchResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setRows(await listApprovalWorkflows());
  }, [token]);

  useEffect(() => {
    void load().catch((e) => setError(String(e)));
  }, [load]);

  useEffect(() => {
    if (!token || !detailId) {
      setDetail(null);
      return;
    }
    void getApprovalWorkflow(detailId)
      .then(setDetail)
      .catch((e) => setError(String(e)));
  }, [token, detailId]);

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      await createApprovalWorkflow({
        documentType,
        name: name.trim(),
        steps: steps.map((s) => ({
          stepIndex: s.stepIndex,
          approverRole: s.approverRole.trim(),
        })),
      });
      setName('');
      setSteps([{ stepIndex: 1, approverRole: 'buyer' }]);
      message.success(t('common.createdSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  async function activate(id: string): Promise<void> {
    if (!token) return;
    setBusy(true);
    try {
      await activateApprovalWorkflow(id);
      message.success(t('common.updatedSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Activate failed');
    } finally {
      setBusy(false);
    }
  }

  async function bumpVersion(id: string): Promise<void> {
    if (!token) return;
    setBusy(true);
    try {
      await newVersionApprovalWorkflow(id);
      message.success(t('common.createdSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'New version failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <MasterPanel title={t('master.workflows')} error={error}>
      <DataTable
        headers={['Document', 'Name', 'Ver', 'Status', 'Actions']}
        rows={rows.map((r) => [
          r.documentType.replace(/_/g, ' '),
          r.name,
          String(r.version),
          <Badge key={r.id} status={r.status} />,
          <Space key={`${r.id}-actions`} wrap size="small">
            <Button type="default" onClick={() => setDetailId(r.id)}>
              Steps
            </Button>
            {r.status === 'draft' ? (
              <Button type="primary" disabled={busy} onClick={() => void activate(r.id)}>
                Activate
              </Button>
            ) : null}
            {r.status === 'active' || r.status === 'retired' ? (
              <Button type="default" disabled={busy} onClick={() => void bumpVersion(r.id)}>
                New version
              </Button>
            ) : null}
          </Space>,
        ])}
      />
      {detail ? (
        <Typography.Text type="secondary" style={{ marginTop: '0.75rem' }}>
          Steps for v{detail.version}:{' '}
          {detail.steps
            .sort((a, b) => a.stepIndex - b.stepIndex)
            .map((s) => `${s.stepIndex}:${s.approverRole}`)
            .join(' → ')}
        </Typography.Text>
      ) : null}
      <MiniForm onSubmit={submit} busy={busy}>
        <Form.Item label="Document type" style={{ marginBottom: 0 }}>
          <Select
            value={documentType}
            onChange={(v) => setDocumentType(v as (typeof APPROVAL_DOCUMENT_TYPES)[number])}
            style={{ minWidth: 200 }}
            options={APPROVAL_DOCUMENT_TYPES.map((d) => ({ value: d, label: d.replace(/_/g, ' ') }))}
          />
        </Form.Item>
        <Form.Item label={t('master.field.workflowName')} required style={{ marginBottom: 0 }}>
          <Input value={name} onChange={(e) => setName(e.target.value)} required style={{ minWidth: 160 }} />
        </Form.Item>
        {steps.map((step, idx) => (
          <Flex key={idx} gap="small" wrap="wrap" align="flex-end" style={{ width: '100%' }}>
            <Form.Item label={t('approvals.col.step')} style={{ marginBottom: 0 }}>
              <InputNumber min={1} value={step.stepIndex} onChange={(v) => { const next = [...steps]; next[idx] = { ...next[idx], stepIndex: v ?? 1 }; setSteps(next); }} />
            </Form.Item>
            <Form.Item label={t('master.field.approverRole')} required style={{ marginBottom: 0 }}>
              <Input value={step.approverRole} onChange={(e) => { const next = [...steps]; next[idx] = { ...next[idx], approverRole: e.target.value }; setSteps(next); }} required style={{ minWidth: 140 }} />
            </Form.Item>
          </Flex>
        ))}
        <Button
          type="default"
          onClick={() =>
            setSteps((s) => [...s, { stepIndex: s.length + 1, approverRole: 'buyer' }])
          }
        >
          + Step
        </Button>
        <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>Create draft</Button>
      </MiniForm>
      <SectionTitle>Match tester</SectionTitle>
      <MiniForm
        onSubmit={async (e) => {
          e.preventDefault();
          if (!token) return;
          setBusy(true);
          try {
            const hit = await matchApprovalWorkflow({
              documentType,
              amount: matchAmount.trim(),
            });
            setMatchResult(hit ? `${hit.name} v${hit.version}` : 'No matching workflow');
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Match failed');
          } finally {
            setBusy(false);
          }
        }}
        busy={busy}
      >
        <Form.Item label={t('master.field.amount')} style={{ marginBottom: 0 }}>
          <Input value={matchAmount} onChange={(e) => setMatchAmount(e.target.value)} style={{ minWidth: 140 }} />
        </Form.Item>
        <Button type="default" htmlType="submit" disabled={busy}>Run match</Button>
        {matchResult ? <Typography.Text type="secondary">Result: {matchResult}</Typography.Text> : null}
      </MiniForm>
    </MasterPanel>
  );
}

export function MasterDataSuppliersPanel() {
  const { listBuyerSuppliers, inviteBuyerSupplier, updateBuyerSupplierCategories, updateBuyerSupplierStatus } = useBuyerSuppliersApi();
  const { listBuyerSupplierDirectory, createBuyerSupplierDirectoryEntry } = useBuyerSupplierDirectoryApi();
  const { listItemCategories } = useItemCategoriesApi();

  const token = useToken();
  const { t, locale } = useI18n();
  const { message } = AntApp.useApp();
  const [rows, setRows] = useState<BuyerSupplierLink[]>([]);
  const [directoryEntries, setDirectoryEntries] = useState<BuyerSupplierDirectoryEntry[]>([]);
  const [categories, setCategories] = useState<ItemCategory[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [drawer, setDrawer] = useState<'create' | 'invite' | 'edit' | null>(null);
  const [editing, setEditing] = useState<BuyerSupplierLink | null>(null);
  const [form] = Form.useForm<{
    supplierTenantId?: string;
    supplierTaxId?: string;
    categories?: string[];
    legalName?: string;
    legalAddress?: string;
    contactName?: string;
    contactEmail?: string;
    contactPhone?: string;
    bankName?: string;
    bankAccountNumber?: string;
    bankAccountName?: string;
  }>();

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [links, directory] = await Promise.all([
        listBuyerSuppliers(),
        listBuyerSupplierDirectory(),
      ]);
      setRows(links);
      setDirectoryEntries(directory);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [token, listBuyerSuppliers, listBuyerSupplierDirectory]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!token) return;
    void listItemCategories()
      .then(setCategories)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load categories'));
  }, [token, listItemCategories]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => {
      const haystack = [
        row.legalName,
        row.taxId,
        row.supplierTenantId,
        row.categories.join(' '),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [rows, search]);

  function openCreate(): void {
    setEditing(null);
    form.resetFields();
    setDrawer('create');
  }

  function openInvite(): void {
    setEditing(null);
    form.resetFields();
    setDrawer('invite');
  }

  function openEdit(row: BuyerSupplierLink): void {
    setEditing(row);
    const selectedCategories = categories
      .filter((category) =>
        row.categories.includes(category.id) ||
        row.categories.includes(category.code) ||
        row.categories.includes(category.name),
      )
      .map((category) => category.id);
    form.setFieldsValue({
      supplierTenantId: row.supplierTenantId,
      supplierTaxId: row.taxId,
      categories: selectedCategories,
    });
    setDrawer('edit');
  }

  function closeDrawer(): void {
    setDrawer(null);
    setEditing(null);
    form.resetFields();
  }

  async function onSave(): Promise<void> {
    if (!token) return;
    const values = await form.validateFields();
    const selectedCategories = values.categories ?? [];
    const bankValues = [values.bankName, values.bankAccountNumber, values.bankAccountName];
    if (drawer === 'create' && bankValues.some(Boolean) && bankValues.some((value) => !value?.trim())) {
      setError(t('suppliers.completeBankDetails'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (drawer === 'create') {
        await createBuyerSupplierDirectoryEntry({
          legalName: values.legalName?.trim() ?? '',
          taxId: values.supplierTaxId?.trim() ?? '',
          legalAddress: values.legalAddress?.trim() ?? '',
          contactName: values.contactName?.trim() ?? '',
          contactEmail: values.contactEmail?.trim() ?? '',
          contactPhone: values.contactPhone?.trim() ?? '',
          bankName: values.bankName?.trim() || undefined,
          bankAccountNumber: values.bankAccountNumber?.trim() || undefined,
          bankAccountName: values.bankAccountName?.trim() || undefined,
          categories: selectedCategories,
        });
      } else if (drawer === 'invite') {
        await inviteBuyerSupplier({
          supplierTaxId: values.supplierTaxId?.trim(),
          categories: selectedCategories,
        });
      } else if (editing) {
        await updateBuyerSupplierCategories(editing.id, selectedCategories);
      }
      closeDrawer();
      message.success(t('common.saved'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(
    action: 'activate' | 'suspend',
  ): Promise<void> {
    if (!token || !editing) return;
    setBusy(true);
    setError(null);
    try {
      await updateBuyerSupplierStatus(editing.id, action);
      closeDrawer();
      message.success(t('common.updatedSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setBusy(false);
    }
  }

  const columns: TableColumnsType<BuyerSupplierLink> = [
    {
      title: t('suppliers.col.name'),
      key: 'name',
      render: (_, row) => (
        <div>
          <strong>{row.legalName || row.supplierTenantName || `#${row.supplierTenantId.slice(0, 8)}`}</strong>
          <div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {[row.supplierTenantName, row.supplierTenantSlug].filter(Boolean).join(' · ') || row.taxId || ''}
            </Typography.Text>
          </div>
        </div>
      ),
    },
    {
      title: t('suppliers.col.tax'),
      dataIndex: 'taxId',
      key: 'tax',
      render: (tax: string | undefined) => tax || '—',
    },
    {
      title: t('suppliers.col.categories'),
      dataIndex: 'categories',
      key: 'categories',
      render: (ids: string[]) => ids
        .map((id) => categories.find((category) => category.id === id)?.name ?? id)
        .join(', ') || '—',
    },
    {
      title: t('pr.col.status'),
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => <StatusTag status={status} />,
    },
    {
      title: t('suppliers.col.updated'),
      dataIndex: 'updatedAt',
      key: 'updated',
      render: (iso: string) => formatDate(iso, locale),
    },
    {
      title: '',
      key: 'actions',
      width: 96,
      render: (_, row) => (
        <Button type="link" size="small" onClick={() => openEdit(row)}>
          {t('suppliers.edit')}
        </Button>
      ),
    },
  ];

  const directoryColumns: TableColumnsType<BuyerSupplierDirectoryEntry> = [
    { title: t('suppliers.col.name'), dataIndex: 'legalName', key: 'legalName' },
    { title: t('suppliers.col.tax'), dataIndex: 'taxId', key: 'taxId' },
    { title: t('suppliers.legalAddress'), dataIndex: 'legalAddress', key: 'legalAddress' },
    {
      title: t('suppliers.contactName'),
      key: 'contact',
      render: (_, row) => `${row.contactName} · ${row.contactEmail} · ${row.contactPhone}`,
    },
    {
      title: t('suppliers.bankDetails'),
      key: 'bank',
      render: (_, row) => row.bankName
        ? `${row.bankName} · ${row.bankAccountNumber} · ${row.bankAccountName}`
        : '—',
    },
    {
      title: t('suppliers.field.categories'),
      dataIndex: 'categories',
      key: 'categories',
      render: (ids: string[]) => ids
        .map((id) => categories.find((category) => category.id === id)?.name ?? id)
        .join(', ') || '—',
    },
    { title: t('pr.col.status'), dataIndex: 'status', key: 'status' },
  ];
  const categoryOptions = categories
    .filter((category) =>
      category.status === 'active' || editing?.categories.includes(category.id),
    )
    .map((category) => ({
      value: category.id,
      label: `${category.code} · ${category.name}`,
      disabled: category.status !== 'active',
    }));

  return (
    <div className="ws-list">
      <PageHeader
        kicker={t('kicker.suppliers')}
        title={t('nav.suppliers')}
        description={t('suppliers.desc')}
        actions={(
          <Space>
            <Button type="primary" onClick={openCreate}>{t('suppliers.create')}</Button>
            <Button onClick={openInvite}>{t('suppliers.linkExisting')}</Button>
          </Space>
        )}
      />

      {error && !drawer ? (
        <ErrorState message={error} onRetry={() => void load()} style={{ marginBottom: 16 }} />
      ) : null}

      <Card variant="borderless">
        <FilterBar>
          <Input.Search
            allowClear
            placeholder={t('suppliers.search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 240, maxWidth: 360 }}
          />
          <Button onClick={() => void load()}>{t('common.refresh')}</Button>
        </FilterBar>
        <EnterpriseTable<BuyerSupplierLink>
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={filtered}
          emptyText={t('suppliers.empty')}
        />
      </Card>

      <Card title={t('suppliers.directoryTitle')} variant="borderless" style={{ marginTop: 16 }}>
        <EnterpriseTable<BuyerSupplierDirectoryEntry>
          rowKey="id"
          loading={loading}
          columns={directoryColumns}
          dataSource={directoryEntries}
          pagination={{ pageSize: 10 }}
        />
      </Card>

      <Drawer
        title={drawer === 'edit' ? t('suppliers.edit') : drawer === 'invite' ? t('suppliers.linkExisting') : t('suppliers.create')}
        open={drawer !== null}
        onClose={closeDrawer}
        width={560}
        destroyOnClose
        extra={
          <Space>
            <Button onClick={closeDrawer}>{t('common.cancel')}</Button>
            <Button type="primary" loading={busy} onClick={() => void onSave()}>
              {drawer === 'edit' || drawer === 'create' ? t('suppliers.save') : t('suppliers.invite')}
            </Button>
          </Space>
        }
      >
        {error && drawer ? (
          <ErrorState message={error} style={{ marginBottom: 16 }} />
        ) : null}
        {drawer === 'edit' && editing ? (
          <Space style={{ marginBottom: 16, justifyContent: "space-between", display: "flex", flex: 1 }}>
            <Space direction="vertical" size={4} >
              <Typography.Text strong >
                {editing.legalName}
              </Typography.Text>
            </Space>
            <StatusTag status={editing.status} />
          </Space>
        ) : null}
        <Form form={form} layout="vertical" requiredMark>
          {drawer === 'create' ? (
            <>
              <Form.Item name="legalName" label={t('suppliers.legalName')} rules={[{ required: true }]}>
                <Input maxLength={255} />
              </Form.Item>
              <Form.Item name="supplierTaxId" label={t('suppliers.field.tax')} rules={[{ required: true ,  message:"Vui lòng nhập"  }]}>
                <Input maxLength={64} />
              </Form.Item>
              <Form.Item name="legalAddress" label={t('suppliers.legalAddress')} rules={[{ required: true , message:"Vui lòng nhập " + t('suppliers.legalAddress') }]}>
                <Input.TextArea maxLength={512} rows={2} />
              </Form.Item>
              <Form.Item name="contactName" label={t('suppliers.contactName')} rules={[{ required: true }]}>
                <Input maxLength={255} />
              </Form.Item>
              <Form.Item name="contactEmail" label={t('suppliers.contactEmail')} rules={[{ required: true, type: 'email' }]}>
                <Input maxLength={320} />
              </Form.Item>
              <Form.Item name="contactPhone" label={t('suppliers.contactPhone')} rules={[{ required: true }]}>
                <Input maxLength={32} />
              </Form.Item>
              <SectionTitle>{t('suppliers.bankDetails')}</SectionTitle>
              <Form.Item name="bankName" label={t('suppliers.bankName')}>
                <Input maxLength={128} />
              </Form.Item>
              <Form.Item name="bankAccountNumber" label={t('suppliers.bankAccountNumber')}>
                <Input maxLength={64} />
              </Form.Item>
              <Form.Item name="bankAccountName" label={t('suppliers.bankAccountName')}>
                <Input maxLength={255} />
              </Form.Item>
              <Form.Item name="categories" label={t('suppliers.field.categories')} rules={[{ required: false }]}>
                <Select mode="multiple" optionFilterProp="label" options={categoryOptions} />
              </Form.Item>
              {categoryOptions.length === 0 ? (
                <Typography.Text type="secondary">{t('suppliers.noCategories')}</Typography.Text>
              ) : null}
            </>
          ) : drawer === 'invite' ? (
            <>
              <Form.Item name="supplierTaxId" label={t('suppliers.field.tax')} rules={[{ required: true }]}>
                <Input maxLength={64} />
              </Form.Item>
              <Form.Item name="categories" label={t('suppliers.field.categories')}>
                <Select mode="multiple" optionFilterProp="label" options={categoryOptions} />
              </Form.Item>
            </>
          ) : (
            <>
              {/* <Form.Item
                name="supplierTenantId"
                label={t('suppliers.field.tenant')}
                extra={
                  editing
                    ? tenantLabel({
                        name: editing?.supplierTenantName,
                        slug: editing?.supplierTenantSlug,
                      })
                    : undefined
                }
              >
                <Input disabled />
              </Form.Item> */}
              <Form.Item name="supplierTaxId" label={t('suppliers.field.tax')}>
                <Input disabled />
              </Form.Item>
            </>
          )}
          {drawer === 'edit' ? (
            <Form.Item name="categories" label={t('suppliers.field.categories')}>
              <Select mode="multiple" optionFilterProp="label" options={categoryOptions} />
            </Form.Item>
          ) : null}
        </Form>
        {drawer === 'edit' && editing?.status === 'active' ? (
          <Button
            danger
            disabled={busy}
            onClick={() =>
              confirmDialog({
                title: t('suppliers.confirmSuspendTitle'),
                content: t('suppliers.confirmSuspendDesc'),
                okText: t('suppliers.suspend'),
                cancelText: t('common.cancel'),
                danger: true,
                onOk: () => changeStatus('suspend'),
              })
            }
          >
            {t('suppliers.suspend')}
          </Button>
        ) : null}
        {drawer === 'edit' && editing?.status === 'suspended' ? (
          <Button disabled={busy} onClick={() => void changeStatus('activate')}>
            {t('suppliers.activate')}
          </Button>
        ) : null}
      </Drawer>
    </div>
  );
}

function MasterPanel({
  title,
  error,
  children,
}: {
  title: string;
  error: string | null;
  children: ReactNode;
}) {
  return (
    <Card title={title} variant="borderless" style={{ marginBottom: 16 }}>
      {error ? (
        <ErrorState message={error} style={{ marginBottom: 16 }} />
      ) : null}
      {children}
    </Card>
  );
}

type DataTableRow = Record<string, ReactNode> & { key: string };

function DataTable({
  headers,
  rows,
}: {
  headers: string[];
  rows: (string | ReactNode)[][];
}) {
  const { t } = useI18n();
  const columns: TableColumnsType<DataTableRow> = headers.map((h, j) => ({
    title: h || ' ',
    key: h || `col-${j}`,
    dataIndex: `c${j}`,
    render: (_, record) => record[`c${j}`],
  }));
  const dataSource: DataTableRow[] = rows.map((cells, i) => {
    const row: DataTableRow = { key: String(i) };
    cells.forEach((cell, j) => {
      row[`c${j}`] = cell;
    });
    return row;
  });
  return (
    <EnterpriseTable<DataTableRow>
      columns={columns}
      dataSource={dataSource}
      pagination={dataSource.length > 20 ? { pageSize: 20 } : false}
      size="small"
      emptyText={t('master.empty')}
    />
  );
}

function MiniForm({
  children,
  onSubmit,
}: {
  children: ReactNode;
  onSubmit: (e: FormEvent) => void;
  busy: boolean;
}) {
  return (
    <form style={{ marginTop: 16 }} onSubmit={(e) => void onSubmit(e)}>
      <Form layout="vertical" component={false}>
        <Flex wrap gap="middle" align="flex-end">
          {children}
        </Flex>
      </Form>
    </form>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <Typography.Title level={5} style={{ marginTop: 24 }}>
      {children}
    </Typography.Title>
  );
}
