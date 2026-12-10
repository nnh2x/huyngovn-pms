import { useOrganizationApi } from '../../api/organization';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { App as AntApp, Button, Form, Input, Select } from 'antd';
import { useI18n } from '../../i18n/LocaleProvider';
import { useToken, MasterPanel, DataTable, MiniForm } from './shared';
import { OrgUnitType } from '../../types/enums';

export function MasterDataOrgPanel() {
  const { listOrgUnits, createOrgUnit } = useOrganizationApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listOrgUnits>>['data']>([]);
  const [type, setType] = useState<OrgUnitType>(OrgUnitType.Department);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await listOrgUnits({ limit: 100 });
      setRows(res.data);
    } finally {
      setLoading(false);
    }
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
        loading={loading}
        rows={rows.map((r) => [r.type, r.code, r.name])}
      />
      <MiniForm onSubmit={submit} busy={busy}>
        <Form.Item label="Type" style={{ marginBottom: 0 }}>
          <Select value={type} onChange={(v) => setType(v as OrgUnitType)} style={{ minWidth: 140 }} options={[{ value: OrgUnitType.Department, label: 'Department' }, { value: OrgUnitType.Branch, label: 'Branch' }]} />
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
