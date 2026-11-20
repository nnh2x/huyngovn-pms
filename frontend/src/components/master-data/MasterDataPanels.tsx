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
import { getCompanyProfile, updateCompanyProfile } from '../../api/company-profile';
import { createCostCenter, listCostCenters } from '../../api/cost-centers';
import {
  createDeliveryLocation,
  listDeliveryLocations,
} from '../../api/delivery-locations';
import { listFiscalYears } from '../../api/fiscal';
import { createOrgUnit, listOrgUnits } from '../../api/organization';
import {
  getProcurementConfig,
  patchProcurementConfig,
} from '../../api/procurement-config';
import { createUnitOfMeasure, listUnitsOfMeasure } from '../../api/units-of-measure';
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
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setRows(await listUnitsOfMeasure(token));
  }, [token]);

  useEffect(() => {
    void load().catch((e) => setError(String(e)));
  }, [load]);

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

  return (
    <MasterPanel title="Units of measure (PMS-28)" error={error}>
      <DataTable
        headers={['Code', 'Name', 'Status']}
        rows={rows.map((r) => [r.code, r.name, <Badge key={r.id} status={r.status} />])}
      />
      <MiniForm onSubmit={submit} busy={busy}>
        <input placeholder="Code" value={code} onChange={(e) => setCode(e.target.value)} required />
        <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required />
        <button type="submit" className="ui-btn ui-btn--primary" disabled={busy}>
          Add UOM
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
  const [periodId, setPeriodId] = useState('');
  const [accounts, setAccounts] = useState<Awaited<ReturnType<typeof listBudgetAccounts>>>([]);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [threshold, setThreshold] = useState('1000.00');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    void listFiscalYears(token)
      .then((y) => {
        setYears(y);
        const open = y.flatMap((yr) => yr.periods.filter((p) => p.status === 'open'));
        if (open[0]) setPeriodId(open[0].id);
      })
      .catch((e) => setError(String(e)));
  }, [token]);

  useEffect(() => {
    if (!token || !periodId) return;
    void listBudgetAccounts(token, periodId)
      .then(setAccounts)
      .catch((e) => setError(String(e)));
  }, [token, periodId]);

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
  const [legalName, setLegalName] = useState('');
  const [taxId, setTaxId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    void getCompanyProfile(token)
      .then((p) => {
        setProfile(p);
        setLegalName(p.legalName);
        setTaxId(p.taxId);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'No profile'));
  }, [token]);

  async function save(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token || !profile) return;
    setBusy(true);
    try {
      const updated = await updateCompanyProfile(token, profile.id, {
        legalName: legalName.trim(),
        taxId: taxId.trim(),
      });
      setProfile(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <MasterPanel title="Company profile (PMS-20)" error={error}>
      {!profile ? (
        <p className="ui-muted">No company profile for this tenant yet (create via API/admin).</p>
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
          <p className="ui-muted">{profile.legalAddressLine1}, {profile.legalCity}</p>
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
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    const [profiles, directory] = await Promise.all([
      listEmployeeProfiles(token),
      listEmployeeDirectoryUsers(token),
    ]);
    setRows(profiles);
    setUsers(directory);
  }, [token]);

  useEffect(() => {
    void load().catch((e) => setError(String(e)));
  }, [load]);

  useEffect(() => {
    if (!userId && users[0]) setUserId(users[0].id);
  }, [users, userId]);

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
    </MasterPanel>
  );
}

export function MasterDataApprovalWorkflowsPanel() {
  const token = useToken();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listApprovalWorkflows>>>([]);
  const [name, setName] = useState('');
  const [documentType, setDocumentType] =
    useState<(typeof APPROVAL_DOCUMENT_TYPES)[number]>('purchase_requisition');
  const [approverRole, setApproverRole] = useState('buyer');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!token) return;
    setRows(await listApprovalWorkflows(token));
  }, [token]);

  useEffect(() => {
    void load().catch((e) => setError(String(e)));
  }, [load]);

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      await createApprovalWorkflow(token, {
        documentType,
        name: name.trim(),
        steps: [{ stepIndex: 1, approverRole: approverRole.trim() }],
      });
      setName('');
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

  return (
    <MasterPanel title="Approval workflows" error={error}>
      <DataTable
        headers={['Document', 'Name', 'Ver', 'Status', '']}
        rows={rows.map((r) => [
          r.documentType.replace(/_/g, ' '),
          r.name,
          String(r.version),
          <Badge key={r.id} status={r.status} />,
          r.status === 'draft' ? (
            <button
              key={`${r.id}-act`}
              type="button"
              className="ui-btn ui-btn--primary"
              disabled={busy}
              onClick={() => void activate(r.id)}
            >
              Activate
            </button>
          ) : (
            '—'
          ),
        ])}
      />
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
        <input
          placeholder="Approver role (step 1)"
          value={approverRole}
          onChange={(e) => setApproverRole(e.target.value)}
          required
        />
        <button type="submit" className="ui-btn ui-btn--primary" disabled={busy}>
          Create draft
        </button>
      </MiniForm>
    </MasterPanel>
  );
}

export function MasterDataSuppliersPanel() {
  const token = useToken();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listBuyerSuppliers>>>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    void listBuyerSuppliers(token)
      .then(setRows)
      .catch((e) => setError(String(e)));
  }, [token]);

  return (
    <MasterPanel title="Buyer–supplier links (PMS-24)" error={error}>
      <DataTable
        headers={['Supplier tenant', 'Status', 'Categories']}
        rows={rows.map((r) => [
          `${r.supplierTenantId.slice(0, 8)}…`,
          <Badge key={r.id} status={r.status} />,
          r.categories.join(', ') || '—',
        ])}
      />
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