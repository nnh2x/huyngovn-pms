import { useUnitsOfMeasureApi } from '../../api/units-of-measure';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { App as AntApp, Button, Form, Input, InputNumber, Select } from 'antd';
import { useI18n } from '../../i18n/LocaleProvider';
import { Badge } from '../ui/Badge';
import { useToken, MasterPanel, DataTable, MiniForm, SectionTitle } from './shared';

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
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [units, conv] = await Promise.all([
        listUnitsOfMeasure(),
        listUomConversions(),
      ]);
      setRows(units);
      setConversions(conv);
    } finally {
      setLoading(false);
    }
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
        loading={loading}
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
        loading={loading}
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
