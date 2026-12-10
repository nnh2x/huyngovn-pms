import { useEmployeesApi } from '../../api/employees';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { App as AntApp, Button, DatePicker, Form, Input, Select } from 'antd';
import dayjs from 'dayjs';
import { useI18n } from '../../i18n/LocaleProvider';
import { Badge } from '../ui/Badge';
import { confirmDialog } from '../ui/ConfirmDialog';
import { useToken, MasterPanel, DataTable, MiniForm, SectionTitle } from './shared';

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
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [profiles, directory, deleg] = await Promise.all([
        listEmployeeProfiles(),
        listEmployeeDirectoryUsers(),
        listApprovalDelegations(),
      ]);
      setRows(profiles);
      setUsers(directory);
      setDelegations(deleg);
    } finally {
      setLoading(false);
    }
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
        loading={loading}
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
        loading={loading}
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
          <DatePicker
            showTime={{ format: 'HH:mm' }}
            format="YYYY-MM-DD HH:mm"
            placeholder="Start"
            style={{ minWidth: 210 }}
            value={delegationStart ? dayjs(delegationStart) : null}
            onChange={(d) =>
              setDelegationStart(d ? d.format('YYYY-MM-DDTHH:mm') : '')
            }
          />
        </Form.Item>
        <Form.Item label="End" required style={{ marginBottom: 0 }}>
          <DatePicker
            showTime={{ format: 'HH:mm' }}
            format="YYYY-MM-DD HH:mm"
            placeholder="End"
            style={{ minWidth: 210 }}
            value={delegationEnd ? dayjs(delegationEnd) : null}
            onChange={(d) =>
              setDelegationEnd(d ? d.format('YYYY-MM-DDTHH:mm') : '')
            }
          />
        </Form.Item>
        <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>Add delegation</Button>
      </MiniForm>
    </MasterPanel>
  );
}
