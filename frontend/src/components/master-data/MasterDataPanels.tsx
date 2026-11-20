import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import {
  createBudgetAccount,
  listBudgetAccounts,
} from '../../api/budget-accounts';
import {
  createCompanyProfile,
  getCompanyProfile,
  updateCompanyProfile,
} from '../../api/company-profile';
import { createCostCenter, listCostCenters } from '../../api/cost-centers';
import {
  createDeliveryLocation,
  listDeliveryLocations,
} from '../../api/delivery-locations';
import { createFiscalYear, listFiscalYears } from '../../api/fiscal';
import { createOrgUnit, listOrgUnits } from '../../api/organization';
import {
  getProcurementConfig,
  patchProcurementConfig,
} from '../../api/procurement-config';
import {
  createUnitOfMeasure,
  createUomConversion,
  listUomConversions,
  listUnitsOfMeasure,
  updateUnitOfMeasure,
} from '../../api/units-of-measure';
import {
  createApprovalDelegation,
  listApprovalDelegations,
} from '../../api/employees';
import {
  getApprovalWorkflow,
  matchApprovalWorkflow,
  newVersionApprovalWorkflow,
} from '../../api/approval-workflows';
import {
  inviteBuyerSupplier,
  updateBuyerSupplierStatus,
} from '../../api/buyer-suppliers';
import {
  APPROVAL_DOCUMENT_TYPES,
  activateApprovalWorkflow,
  createApprovalWorkflow,
  listApprovalWorkflows,
} from '../../api/approval-workflows';
import { listBuyerSuppliers } from '../../api/buyer-suppliers';
import {
  listEmployeeDirectoryUsers,
  listEmployeeProfiles,
  setEmployeeAccountStatus,
  upsertEmployeeProfile,
} from '../../api/employees';
import {
  Alert,
  Button,
  Card,
  Empty,
  Flex,
  Form,
  Input,
  InputNumber,
  Select,
  Space,
  Table,
  Typography,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../ui/Badge';

function useToken() {
  const { session } = useAuth();
  return session?.token;
}

export function MasterDataUomPanel() {
  const token = useToken();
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
      listUnitsOfMeasure(token),
      listUomConversions(token),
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
      await createUnitOfMeasure(token, { code: code.trim(), name: name.trim() });
      setCode('');
      setName('');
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
      await createUomConversion(token, {
        fromUomId,
        toUomId,
        factor: Number(factor),
      });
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
      await updateUnitOfMeasure(token, id, { status: next });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <MasterPanel title="Units of measure (PMS-28)" error={error}>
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
        <Input placeholder="Code" value={code} onChange={(e) => setCode(e.target.value)} required style={{ minWidth: 120 }} />
        <Input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required style={{ minWidth: 120 }} />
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
        <Select value={fromUomId} onChange={setFromUomId} style={{ minWidth: 100 }} options={rows.map((r) => ({ value: r.id, label: r.code }))} />
        <Select value={toUomId} onChange={setToUomId} style={{ minWidth: 100 }} options={rows.map((r) => ({ value: r.id, label: r.code }))} />
        <InputNumber min={0} placeholder="Factor" value={Number(factor) || 0} onChange={(v) => setFactor(v != null ? String(v) : '1')} style={{ minWidth: 100 }} />
        <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>Add conversion</Button>
      </MiniForm>
    </MasterPanel>
  );
}

export function MasterDataLocationsPanel() {
  const token = useToken();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listDeliveryLocations>>>([]);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setRows(await listDeliveryLocations(token));
  }, [token]);

  useEffect(() => {
    void load().catch((e) => setError(String(e)));
  }, [load]);

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      await createDeliveryLocation(token, {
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
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <MasterPanel title="Delivery locations (PMS-29)" error={error}>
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
        <Input placeholder="Code" value={code} onChange={(e) => setCode(e.target.value)} required style={{ minWidth: 120 }} />
        <Input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required style={{ minWidth: 120 }} />
        <Input placeholder="Address" value={address} onChange={(e) => setAddress(e.target.value)} required style={{ minWidth: 120 }} />
        <Input placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} required style={{ minWidth: 120 }} />
        <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>Add location</Button>
      </MiniForm>
    </MasterPanel>
  );
}

export function MasterDataCostCentersPanel() {
  const token = useToken();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listCostCenters>>>([]);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setRows(await listCostCenters(token));
  }, [token]);

  useEffect(() => {
    void load().catch((e) => setError(String(e)));
  }, [load]);

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      await createCostCenter(token, { code: code.trim(), name: name.trim() });
      setCode('');
      setName('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <MasterPanel title="Cost centers (PMS-32)" error={error}>
      <DataTable
        headers={['Code', 'Name', 'Status']}
        rows={rows.map((r) => [r.code, r.name, <Badge key={r.id} status={r.status} />])}
      />
      <MiniForm onSubmit={submit} busy={busy}>
        <Input placeholder="Code" value={code} onChange={(e) => setCode(e.target.value)} required style={{ minWidth: 120 }} />
        <Input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required style={{ minWidth: 120 }} />
        <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>Add cost center</Button>
      </MiniForm>
    </MasterPanel>
  );
}

export function MasterDataOrgPanel() {
  const token = useToken();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listOrgUnits>>['data']>([]);
  const [type, setType] = useState<'department' | 'branch'>('department');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    const res = await listOrgUnits(token, { limit: 100 });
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
      await createOrgUnit(token, { type, code: code.trim(), name: name.trim() });
      setCode('');
      setName('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <MasterPanel title="Organization units (PMS-21)" error={error}>
      <DataTable
        headers={['Type', 'Code', 'Name']}
        rows={rows.map((r) => [r.type, r.code, r.name])}
      />
      <MiniForm onSubmit={submit} busy={busy}>
        <Select value={type} onChange={(v) => setType(v as typeof type)} style={{ minWidth: 140 }} options={[{ value: 'department', label: 'Department' }, { value: 'branch', label: 'Branch' }]} />
        <Input placeholder="Code" value={code} onChange={(e) => setCode(e.target.value)} required style={{ minWidth: 120 }} />
        <Input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required style={{ minWidth: 120 }} />
        <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>Add unit</Button>
      </MiniForm>
    </MasterPanel>
  );
}

export function MasterDataFiscalBudgetPanel() {
  const token = useToken();
  const [years, setYears] = useState<Awaited<ReturnType<typeof listFiscalYears>>>([]);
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
    const y = await listFiscalYears(token);
    setYears(y);
    const open = y.flatMap((yr) => yr.periods.filter((p) => p.status === 'open'));
    if (open[0]) setPeriodId(open[0].id);
  }, [token]);

  useEffect(() => {
    void reloadYears().catch((e) => setError(String(e)));
  }, [reloadYears]);

  useEffect(() => {
    if (!token || !periodId) return;
    void listBudgetAccounts(token, periodId)
      .then(setAccounts)
      .catch((e) => setError(String(e)));
  }, [token, periodId]);

  async function submitYear(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      await createFiscalYear(token, {
        code: fyCode.trim(),
        startsOn: fyStart,
        endsOn: fyEnd,
      });
      setFyCode('');
      setFyStart('');
      setFyEnd('');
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
      await createBudgetAccount(token, {
        fiscalPeriodId: periodId,
        code: code.trim(),
        name: name.trim(),
        approvalThresholdAmount: threshold,
        overspendPolicy: 'block',
      });
      setCode('');
      setName('');
      setAccounts(await listBudgetAccounts(token, periodId));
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
    <MasterPanel title="Fiscal periods & budget accounts (PMS-31, PMS-33)" error={error}>
      <DataTable
        headers={['Fiscal year', 'Periods']}
        rows={years.map((y) => [
          y.code,
          String(y.periods.length),
        ])}
      />
      <MiniForm onSubmit={submitYear} busy={busy}>
        <Input placeholder="Year code (FY2026)" value={fyCode} onChange={(e) => setFyCode(e.target.value)} required style={{ minWidth: 120 }} />
        <Input type="date" value={fyStart} onChange={(e) => setFyStart(e.target.value)} required />
        <Input type="date" value={fyEnd} onChange={(e) => setFyEnd(e.target.value)} required />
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
        <Input placeholder="Budget code" value={code} onChange={(e) => setCode(e.target.value)} required style={{ minWidth: 120 }} />
        <Input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required style={{ minWidth: 120 }} />
        <Input placeholder="Threshold" value={threshold} onChange={(e) => setThreshold(e.target.value)} style={{ minWidth: 120 }} />
        <Button type="primary" htmlType="submit" disabled={busy || !periodId} loading={busy}>Add budget account</Button>
      </MiniForm>
    </MasterPanel>
  );
}

export function MasterDataCompanyPanel() {
  const token = useToken();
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
    void getCompanyProfile(token)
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
      const updated = await updateCompanyProfile(token, profile.id, {
        legalName: legalName.trim(),
        taxId: taxId.trim(),
        legalAddressLine1: address.trim(),
        legalCity: city.trim(),
      });
      setProfile(updated);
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
      const created = await createCompanyProfile(token, {
        legalName: legalName.trim(),
        taxId: taxId.trim(),
        legalAddressLine1: address.trim(),
        legalCity: city.trim(),
        legalCountry: 'VN',
      });
      setProfile(created);
      setMissing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <MasterPanel title="Company profile (PMS-20)" error={error}>
      {missing && !profile ? (
        <form onSubmit={(e) => void createProfile(e)} style={{ maxWidth: 480 }}>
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
        <form onSubmit={(e) => void save(e)} style={{ maxWidth: 480 }}>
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
  const token = useToken();
  const [cfg, setCfg] = useState<Awaited<ReturnType<typeof getProcurementConfig>> | null>(null);
  const [currency, setCurrency] = useState('VND');
  const [paymentDays, setPaymentDays] = useState('30');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    void getProcurementConfig(token)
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
      const next = await patchProcurementConfig(token, {
        defaultCurrency: currency,
        defaultPaymentTermsDays: Number(paymentDays),
      });
      setCfg(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <MasterPanel title="Procurement config (PMS-30)" error={error}>
      {cfg ? (
        <form onSubmit={(e) => void save(e)} style={{ maxWidth: 480 }}>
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
  const token = useToken();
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
      listEmployeeProfiles(token),
      listEmployeeDirectoryUsers(token),
      listApprovalDelegations(token),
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
      await upsertEmployeeProfile(token, {
        userId,
        employeeCode: employeeCode.trim(),
        fullName: fullName.trim(),
        jobTitle: jobTitle.trim() || undefined,
      });
      setEmployeeCode('');
      setFullName('');
      setJobTitle('');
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
      await setEmployeeAccountStatus(token, uid, next);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <MasterPanel title="Employees (directory)" error={error}>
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
            disabled={busy}
            onClick={() => void toggleStatus(r.userId, r.accountStatus)}
          >
            {r.accountStatus === 'active' ? 'Deactivate' : 'Activate'}
          </Button>,
        ])}
      />
      <MiniForm onSubmit={submit} busy={busy}>
        <Form.Item label="User" style={{ marginBottom: 0 }}>
          <Select value={userId} onChange={setUserId} style={{ minWidth: 220 }} options={users.map((u) => ({ value: u.id, label: `${u.email} (${u.role})` }))} />
        </Form.Item>
        <Input placeholder="Employee code" value={employeeCode} onChange={(e) => setEmployeeCode(e.target.value)} required style={{ minWidth: 140 }} />
        <Input placeholder="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} required style={{ minWidth: 140 }} />
        <Input placeholder="Job title (optional)" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} style={{ minWidth: 140 }} />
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
            await createApprovalDelegation(token, {
              delegatorUserId: delegatorId,
              delegateUserId: delegateId,
              startsAt: new Date(delegationStart).toISOString(),
              endsAt: new Date(delegationEnd).toISOString(),
              scope: 'approval',
            });
            setDelegationStart('');
            setDelegationEnd('');
            await load();
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Delegation failed');
          } finally {
            setBusy(false);
          }
        }}
        busy={busy}
      >
        <Select value={delegatorId} onChange={setDelegatorId} style={{ minWidth: 200 }} options={users.map((u) => ({ value: u.id, label: `Delegator: ${u.email}` }))} />
        <Select value={delegateId} onChange={setDelegateId} style={{ minWidth: 200 }} options={users.map((u) => ({ value: u.id, label: `Delegate: ${u.email}` }))} />
        <Input type="datetime-local" value={delegationStart} onChange={(e) => setDelegationStart(e.target.value)} required />
        <Input type="datetime-local" value={delegationEnd} onChange={(e) => setDelegationEnd(e.target.value)} required />
        <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>Add delegation</Button>
      </MiniForm>
    </MasterPanel>
  );
}

export function MasterDataApprovalWorkflowsPanel() {
  const token = useToken();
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
    setRows(await listApprovalWorkflows(token));
  }, [token]);

  useEffect(() => {
    void load().catch((e) => setError(String(e)));
  }, [load]);

  useEffect(() => {
    if (!token || !detailId) {
      setDetail(null);
      return;
    }
    void getApprovalWorkflow(token, detailId)
      .then(setDetail)
      .catch((e) => setError(String(e)));
  }, [token, detailId]);

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      await createApprovalWorkflow(token, {
        documentType,
        name: name.trim(),
        steps: steps.map((s) => ({
          stepIndex: s.stepIndex,
          approverRole: s.approverRole.trim(),
        })),
      });
      setName('');
      setSteps([{ stepIndex: 1, approverRole: 'buyer' }]);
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
      await activateApprovalWorkflow(token, id);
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
      await newVersionApprovalWorkflow(token, id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'New version failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <MasterPanel title="Approval workflows" error={error}>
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
        <Input placeholder="Workflow name" value={name} onChange={(e) => setName(e.target.value)} required style={{ minWidth: 120 }} />
        {steps.map((step, idx) => (
          <Flex key={idx} gap="small" wrap="wrap" style={{ width: "100%" }}>
            <InputNumber min={1} value={step.stepIndex} onChange={(v) => { const next = [...steps]; next[idx] = { ...next[idx], stepIndex: v ?? 1 }; setSteps(next); }} />
            <Input placeholder="Approver role" value={step.approverRole} onChange={(e) => { const next = [...steps]; next[idx] = { ...next[idx], approverRole: e.target.value }; setSteps(next); }} required style={{ minWidth: 140 }} />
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
            const hit = await matchApprovalWorkflow(token, {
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
        <Input value={matchAmount} onChange={(e) => setMatchAmount(e.target.value)} placeholder="Amount" style={{ minWidth: 120 }} />
        <Button type="default" htmlType="submit" disabled={busy}>Run match</Button>
        {matchResult ? <Typography.Text type="secondary">Result: {matchResult}</Typography.Text> : null}
      </MiniForm>
    </MasterPanel>
  );
}

export function MasterDataSuppliersPanel() {
  const token = useToken();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listBuyerSuppliers>>>([]);
  const [supplierTenantId, setSupplierTenantId] = useState('');
  const [supplierTaxId, setSupplierTaxId] = useState('');
  const [categories, setCategories] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setRows(await listBuyerSuppliers(token));
  }, [token]);

  useEffect(() => {
    void load().catch((e) => setError(String(e)));
  }, [load]);

  async function invite(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      await inviteBuyerSupplier(token, {
        supplierTenantId: supplierTenantId.trim() || undefined,
        supplierTaxId: supplierTaxId.trim() || undefined,
        categories: categories
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
      });
      setSupplierTenantId('');
      setSupplierTaxId('');
      setCategories('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invite failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <MasterPanel title="Buyer–supplier links (PMS-24)" error={error}>
      <DataTable
        headers={['Supplier tenant', 'Status', 'Categories', '']}
        rows={rows.map((r) => [
          `${r.supplierTenantId.slice(0, 8)}…`,
          <Badge key={r.id} status={r.status} />,
          r.categories.join(', ') || '—',
          r.status === 'suspended' ? (
            <Button
              key={`${r.id}-on`}
              type="default"
              disabled={busy}
              onClick={() =>
                void (async () => {
                  if (!token) return;
                  setBusy(true);
                  try {
                    await updateBuyerSupplierStatus(token, r.id, 'activate');
                    await load();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Update failed');
                  } finally {
                    setBusy(false);
                  }
                })()
              }
            >
              Activate
            </Button>
          ) : (
            <Button
              key={`${r.id}-off`}
              type="default"
              disabled={busy}
              onClick={() =>
                void (async () => {
                  if (!token) return;
                  setBusy(true);
                  try {
                    await updateBuyerSupplierStatus(token, r.id, 'suspend');
                    await load();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Update failed');
                  } finally {
                    setBusy(false);
                  }
                })()
              }
            >
              Suspend
            </Button>
          ),
        ])}
      />
      <MiniForm onSubmit={invite} busy={busy}>
        <Input placeholder="Supplier tenant UUID (optional)" value={supplierTenantId} onChange={(e) => setSupplierTenantId(e.target.value)} style={{ minWidth: 180 }} />
        <Input placeholder="Supplier tax ID (optional)" value={supplierTaxId} onChange={(e) => setSupplierTaxId(e.target.value)} style={{ minWidth: 180 }} />
        <Input placeholder="Categories (comma-separated)" value={categories} onChange={(e) => setCategories(e.target.value)} style={{ minWidth: 180 }} />
        <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>Invite supplier</Button>
      </MiniForm>
    </MasterPanel>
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
    <Card title={title} bordered={false} style={{ marginBottom: 16 }}>
      {error ? (
        <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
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
    <Table<DataTableRow>
      columns={columns}
      dataSource={dataSource}
      pagination={false}
      size="small"
      locale={{ emptyText: <Empty description="No rows yet." /> }}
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
      <Flex wrap gap="small" align="flex-end">
        {children}
      </Flex>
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