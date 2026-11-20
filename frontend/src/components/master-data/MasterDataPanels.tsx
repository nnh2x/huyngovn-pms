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
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../ui/Badge';
import '../../components/ui/ui.css';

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
          <button
            key={`${r.id}-t`}
            type="button"
            className="ui-btn ui-btn--ghost"
            disabled={busy}
            onClick={() => void toggleUom(r.id, r.status)}
          >
            {r.status === 'active' ? 'Inactivate' : 'Activate'}
          </button>,
        ])}
      />
      <MiniForm onSubmit={submit} busy={busy}>
        <input placeholder="Code" value={code} onChange={(e) => setCode(e.target.value)} required />
        <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required />
        <button type="submit" className="ui-btn ui-btn--primary" disabled={busy}>
          Add UOM
        </button>
      </MiniForm>
      <h3 className="ui-section-title" style={{ marginTop: '1.5rem' }}>
        Conversions
      </h3>
      <DataTable
        headers={['From', 'To', 'Factor']}
        rows={conversions.map((c) => [
          codeById(c.fromUomId),
          codeById(c.toUomId),
          c.factor,
        ])}
      />
      <MiniForm onSubmit={submitConversion} busy={busy}>
        <select value={fromUomId} onChange={(e) => setFromUomId(e.target.value)} required>
          {rows.map((r) => (
            <option key={r.id} value={r.id}>
              {r.code}
            </option>
          ))}
        </select>
        <select value={toUomId} onChange={(e) => setToUomId(e.target.value)} required>
          {rows.map((r) => (
            <option key={r.id} value={r.id}>
              {r.code}
            </option>
          ))}
        </select>
        <input
          type="number"
          step="any"
          min={0}
          placeholder="Factor"
          value={factor}
          onChange={(e) => setFactor(e.target.value)}
          required
        />
        <button type="submit" className="ui-btn ui-btn--primary" disabled={busy}>
          Add conversion
        </button>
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
        <input placeholder="Code" value={code} onChange={(e) => setCode(e.target.value)} required />
        <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required />
        <input placeholder="Address" value={address} onChange={(e) => setAddress(e.target.value)} required />
        <input placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} required />
        <button type="submit" className="ui-btn ui-btn--primary" disabled={busy}>
          Add location
        </button>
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
        <input placeholder="Code" value={code} onChange={(e) => setCode(e.target.value)} required />
        <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required />
        <button type="submit" className="ui-btn ui-btn--primary" disabled={busy}>
          Add cost center
        </button>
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
        <select value={type} onChange={(e) => setType(e.target.value as typeof type)}>
          <option value="department">Department</option>
          <option value="branch">Branch</option>
        </select>
        <input placeholder="Code" value={code} onChange={(e) => setCode(e.target.value)} required />
        <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required />
        <button type="submit" className="ui-btn ui-btn--primary" disabled={busy}>
          Add unit
        </button>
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
        <input placeholder="Year code (FY2026)" value={fyCode} onChange={(e) => setFyCode(e.target.value)} required />
        <input type="date" value={fyStart} onChange={(e) => setFyStart(e.target.value)} required />
        <input type="date" value={fyEnd} onChange={(e) => setFyEnd(e.target.value)} required />
        <button type="submit" className="ui-btn ui-btn--primary" disabled={busy}>
          Create fiscal year
        </button>
      </MiniForm>
      <label className="ui-field">
        Open period
        <select value={periodId} onChange={(e) => setPeriodId(e.target.value)}>
          {openPeriods.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <DataTable
        headers={['Code', 'Name']}
        rows={accounts.map((a) => [a.code, a.name])}
      />
      <MiniForm onSubmit={submit} busy={busy}>
        <input placeholder="Budget code" value={code} onChange={(e) => setCode(e.target.value)} required />
        <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required />
        <input placeholder="Threshold" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
        <button type="submit" className="ui-btn ui-btn--primary" disabled={busy || !periodId}>
          Add budget account
        </button>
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
        <form className="ui-form-grid" onSubmit={(e) => void createProfile(e)}>
          <p className="ui-muted">No company profile yet — create one for this tenant.</p>
          <label>
            Legal name
            <input value={legalName} onChange={(e) => setLegalName(e.target.value)} required />
          </label>
          <label>
            Tax ID
            <input value={taxId} onChange={(e) => setTaxId(e.target.value)} required />
          </label>
          <label>
            Address
            <input value={address} onChange={(e) => setAddress(e.target.value)} required />
          </label>
          <label>
            City
            <input value={city} onChange={(e) => setCity(e.target.value)} required />
          </label>
          <button type="submit" className="ui-btn ui-btn--primary" disabled={busy}>
            Create company profile
          </button>
        </form>
      ) : !profile ? (
        <p className="ui-muted">Loading…</p>
      ) : (
        <form className="ui-form-grid" onSubmit={(e) => void save(e)}>
          <label>
            Legal name
            <input value={legalName} onChange={(e) => setLegalName(e.target.value)} />
          </label>
          <label>
            Tax ID
            <input value={taxId} onChange={(e) => setTaxId(e.target.value)} />
          </label>
          <label>
            Address
            <input value={address} onChange={(e) => setAddress(e.target.value)} />
          </label>
          <label>
            City
            <input value={city} onChange={(e) => setCity(e.target.value)} />
          </label>
          <button type="submit" className="ui-btn ui-btn--primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </button>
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
        <form className="ui-form-grid" onSubmit={(e) => void save(e)}>
          <label>
            Default currency
            <input
              maxLength={3}
              value={currency}
              onChange={(e) => setCurrency(e.target.value.toUpperCase())}
            />
          </label>
          <label>
            Payment terms (days)
            <input
              type="number"
              min={0}
              value={paymentDays}
              onChange={(e) => setPaymentDays(e.target.value)}
            />
          </label>
          <p className="ui-muted">Incoterm: {cfg.defaultIncoterm}</p>
          <button type="submit" className="ui-btn ui-btn--primary" disabled={busy}>
            Save defaults
          </button>
        </form>
      ) : (
        <p className="ui-muted">Loading…</p>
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
          <button
            key={`${r.id}-btn`}
            type="button"
            className="ui-btn ui-btn--ghost"
            disabled={busy}
            onClick={() => void toggleStatus(r.userId, r.accountStatus)}
          >
            {r.accountStatus === 'active' ? 'Deactivate' : 'Activate'}
          </button>,
        ])}
      />
      <MiniForm onSubmit={submit} busy={busy}>
        <label className="ui-field">
          User
          <select value={userId} onChange={(e) => setUserId(e.target.value)} required>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.email} ({u.role})
              </option>
            ))}
          </select>
        </label>
        <input
          placeholder="Employee code"
          value={employeeCode}
          onChange={(e) => setEmployeeCode(e.target.value)}
          required
        />
        <input
          placeholder="Full name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          required
        />
        <input
          placeholder="Job title (optional)"
          value={jobTitle}
          onChange={(e) => setJobTitle(e.target.value)}
        />
        <button type="submit" className="ui-btn ui-btn--primary" disabled={busy}>
          Save profile
        </button>
      </MiniForm>
      <h3 className="ui-section-title" style={{ marginTop: '1.5rem' }}>
        Approval delegations
      </h3>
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
        <select value={delegatorId} onChange={(e) => setDelegatorId(e.target.value)} required>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              Delegator: {u.email}
            </option>
          ))}
        </select>
        <select value={delegateId} onChange={(e) => setDelegateId(e.target.value)} required>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              Delegate: {u.email}
            </option>
          ))}
        </select>
        <input type="datetime-local" value={delegationStart} onChange={(e) => setDelegationStart(e.target.value)} required />
        <input type="datetime-local" value={delegationEnd} onChange={(e) => setDelegationEnd(e.target.value)} required />
        <button type="submit" className="ui-btn ui-btn--primary" disabled={busy}>
          Add delegation
        </button>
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
          <span key={`${r.id}-actions`} style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="ui-btn ui-btn--ghost"
              onClick={() => setDetailId(r.id)}
            >
              Steps
            </button>
            {r.status === 'draft' ? (
              <button
                type="button"
                className="ui-btn ui-btn--primary"
                disabled={busy}
                onClick={() => void activate(r.id)}
              >
                Activate
              </button>
            ) : null}
            {r.status === 'active' || r.status === 'retired' ? (
              <button
                type="button"
                className="ui-btn ui-btn--ghost"
                disabled={busy}
                onClick={() => void bumpVersion(r.id)}
              >
                New version
              </button>
            ) : null}
          </span>,
        ])}
      />
      {detail ? (
        <p className="ui-muted" style={{ marginTop: '0.75rem' }}>
          Steps for v{detail.version}:{' '}
          {detail.steps
            .sort((a, b) => a.stepIndex - b.stepIndex)
            .map((s) => `${s.stepIndex}:${s.approverRole}`)
            .join(' → ')}
        </p>
      ) : null}
      <MiniForm onSubmit={submit} busy={busy}>
        <label className="ui-field">
          Document type
          <select
            value={documentType}
            onChange={(e) =>
              setDocumentType(e.target.value as (typeof APPROVAL_DOCUMENT_TYPES)[number])
            }
          >
            {APPROVAL_DOCUMENT_TYPES.map((d) => (
              <option key={d} value={d}>
                {d.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </label>
        <input placeholder="Workflow name" value={name} onChange={(e) => setName(e.target.value)} required />
        {steps.map((step, idx) => (
          <div key={idx} className="ui-form-grid" style={{ gridColumn: '1 / -1' }}>
            <input
              type="number"
              min={1}
              value={step.stepIndex}
              onChange={(e) => {
                const next = [...steps];
                next[idx] = { ...next[idx], stepIndex: Number(e.target.value) };
                setSteps(next);
              }}
            />
            <input
              placeholder="Approver role"
              value={step.approverRole}
              onChange={(e) => {
                const next = [...steps];
                next[idx] = { ...next[idx], approverRole: e.target.value };
                setSteps(next);
              }}
              required
            />
          </div>
        ))}
        <button
          type="button"
          className="ui-btn ui-btn--ghost"
          onClick={() =>
            setSteps((s) => [...s, { stepIndex: s.length + 1, approverRole: 'buyer' }])
          }
        >
          + Step
        </button>
        <button type="submit" className="ui-btn ui-btn--primary" disabled={busy}>
          Create draft
        </button>
      </MiniForm>
      <h3 className="ui-section-title" style={{ marginTop: '1.5rem' }}>
        Match tester
      </h3>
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
        <input value={matchAmount} onChange={(e) => setMatchAmount(e.target.value)} placeholder="Amount" />
        <button type="submit" className="ui-btn ui-btn--ghost" disabled={busy}>
          Run match
        </button>
        {matchResult ? <p className="ui-muted">Result: {matchResult}</p> : null}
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
            <button
              key={`${r.id}-on`}
              type="button"
              className="ui-btn ui-btn--ghost"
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
            </button>
          ) : (
            <button
              key={`${r.id}-off`}
              type="button"
              className="ui-btn ui-btn--ghost"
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
            </button>
          ),
        ])}
      />
      <MiniForm onSubmit={invite} busy={busy}>
        <input
          placeholder="Supplier tenant UUID (optional)"
          value={supplierTenantId}
          onChange={(e) => setSupplierTenantId(e.target.value)}
        />
        <input
          placeholder="Supplier tax ID (optional)"
          value={supplierTaxId}
          onChange={(e) => setSupplierTaxId(e.target.value)}
        />
        <input
          placeholder="Categories (comma-separated)"
          value={categories}
          onChange={(e) => setCategories(e.target.value)}
        />
        <button type="submit" className="ui-btn ui-btn--primary" disabled={busy}>
          Invite supplier
        </button>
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
    <section className="ui-data-panel">
      <h2 className="ui-section-title">{title}</h2>
      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}
      {children}
    </section>
  );
}

function DataTable({
  headers,
  rows,
}: {
  headers: string[];
  rows: (string | ReactNode)[][];
}) {
  return (
    <div className="ui-table-wrap">
      <table className="ui-table">
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, i) => (
            <tr key={i}>
              {cells.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 ? <p className="ui-muted">No rows yet.</p> : null}
    </div>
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
    <form
      className="ui-form-grid"
      style={{ marginTop: '1rem' }}
      onSubmit={(e) => void onSubmit(e)}
    >
      {children}
    </form>
  );
}