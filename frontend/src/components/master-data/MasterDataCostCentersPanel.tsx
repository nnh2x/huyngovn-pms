import { useCostCentersApi } from '../../api/cost-centers';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { App as AntApp, Button, Form, Input } from 'antd';
import { useI18n } from '../../i18n/LocaleProvider';
import { Badge } from '../ui/Badge';
import { useToken, MasterPanel, DataTable, MiniForm } from './shared';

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
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      setRows(await listCostCenters());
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
        loading={loading}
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
