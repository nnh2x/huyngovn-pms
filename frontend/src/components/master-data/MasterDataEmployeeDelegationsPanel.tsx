import { useEmployeesApi } from '../../api/employees';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { App as AntApp, Button, DatePicker, Form, Select } from 'antd';
import dayjs from 'dayjs';
import { useI18n } from '../../i18n/LocaleProvider';
import { useToken, MasterPanel, DataTable, MiniForm, SectionTitle } from './shared';

export function MasterDataEmployeeDelegationsPanel() {
  const { listEmployeeDirectoryUsers, listApprovalDelegations, createApprovalDelegation } = useEmployeesApi();
  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [users, setUsers] = useState<Awaited<ReturnType<typeof listEmployeeDirectoryUsers>>>([]);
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
      const [directory, rows] = await Promise.all([
        listEmployeeDirectoryUsers(),
        listApprovalDelegations(),
      ]);
      setUsers(directory);
      setDelegations(rows);
    } finally {
      setLoading(false);
    }
  }, [token, listEmployeeDirectoryUsers, listApprovalDelegations]);

  useEffect(() => {
    void load().catch((err) => setError(String(err)));
  }, [load]);

  useEffect(() => {
    if (!delegatorId && users[0]) setDelegatorId(users[0].id);
    if (!delegateId && users[1]) setDelegateId(users[1].id);
  }, [users, delegatorId, delegateId]);

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault();
    if (!token || !delegatorId || !delegateId || !delegationStart || !delegationEnd) return;
    setBusy(true);
    setError(null);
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
  }

  return (
    <MasterPanel title={t('master.employeeDelegations')} error={error}>
      <SectionTitle>{t('master.employeeDelegations')}</SectionTitle>
      <DataTable
        headers={['Delegator', 'Delegate', 'Start', 'End', 'Scope']}
        loading={loading}
        rows={delegations.map((row) => [
          row.delegatorEmail,
          row.delegateEmail,
          row.startsAt.slice(0, 10),
          row.endsAt.slice(0, 10),
          row.scope,
        ])}
      />
      <MiniForm onSubmit={(event) => void submit(event)} busy={busy}>
        <Form.Item label="Delegator" style={{ marginBottom: 0 }}>
          <Select value={delegatorId} onChange={setDelegatorId} style={{ minWidth: 200 }} options={users.map((user) => ({ value: user.id, label: user.email }))} />
        </Form.Item>
        <Form.Item label="Delegate" style={{ marginBottom: 0 }}>
          <Select value={delegateId} onChange={setDelegateId} style={{ minWidth: 200 }} options={users.map((user) => ({ value: user.id, label: user.email }))} />
        </Form.Item>
        <Form.Item label="Start" required style={{ marginBottom: 0 }}>
          <DatePicker
            showTime={{ format: 'HH:mm' }}
            format="YYYY-MM-DD HH:mm"
            placeholder="Start"
            style={{ minWidth: 210 }}
            value={delegationStart ? dayjs(delegationStart) : null}
            onChange={(value) => setDelegationStart(value ? value.format('YYYY-MM-DDTHH:mm') : '')}
          />
        </Form.Item>
        <Form.Item label="End" required style={{ marginBottom: 0 }}>
          <DatePicker
            showTime={{ format: 'HH:mm' }}
            format="YYYY-MM-DD HH:mm"
            placeholder="End"
            style={{ minWidth: 210 }}
            value={delegationEnd ? dayjs(delegationEnd) : null}
            onChange={(value) => setDelegationEnd(value ? value.format('YYYY-MM-DDTHH:mm') : '')}
          />
        </Form.Item>
        <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>{t('master.addDelegation')}</Button>
      </MiniForm>
    </MasterPanel>
  );
}
