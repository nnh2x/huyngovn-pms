import { useEmployeesApi } from '../../api/employees';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { App as AntApp, Button, Form, Input, Select } from 'antd';
import { useI18n } from '../../i18n/LocaleProvider';
import { Badge } from '../ui/Badge';
import { confirmDialog } from '../ui/ConfirmDialog';
import { useToken, MasterPanel, DataTable, MiniForm, SectionTitle } from './shared';

export function MasterDataEmployeesPanel() {
  const { listEmployeeProfiles, listEmployeeDirectoryUsers, upsertEmployeeProfile, setEmployeeAccountStatus } = useEmployeesApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listEmployeeProfiles>>>([]);
  const [users, setUsers] = useState<Awaited<ReturnType<typeof listEmployeeDirectoryUsers>>>([]);
  const [userId, setUserId] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [profiles, directory] = await Promise.all([
        listEmployeeProfiles(),
        listEmployeeDirectoryUsers(),
      ]);
      setRows(profiles);
      setUsers(directory);
    } finally {
      setLoading(false);
    }
  }, [token, listEmployeeProfiles, listEmployeeDirectoryUsers]);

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
      <SectionTitle>{t('master.createEmployeeProfile')}</SectionTitle>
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
        <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>{t('master.createEmployee')}</Button>
      </MiniForm>
    </MasterPanel>
  );
}
