import { useUnitsOfMeasureApi, type UnitOfMeasure } from '../../api/units-of-measure';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { App as AntApp, Button, Drawer, Flex, Form, Input, InputNumber, Select } from 'antd';
import { PauseCircleOutlined, PlayCircleOutlined, SwapOutlined } from '@ant-design/icons';
import { useI18n } from '../../i18n/LocaleProvider';
import { Badge } from '../ui/Badge';
import { confirmDialog } from '../ui/ConfirmDialog';
import { useToken, IconActionButton, MasterPanel, MasterToolbar, RowActions, DataTable, SectionTitle } from './shared';

export function MasterDataUomPanel() {
  const { listUnitsOfMeasure, createUnitOfMeasure, updateUnitOfMeasure, deleteUnitOfMeasure, listUomConversions, createUomConversion, deleteUomConversion } = useUnitsOfMeasureApi();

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
  const [unitDrawerOpen, setUnitDrawerOpen] = useState(false);
  const [conversionDrawerOpen, setConversionDrawerOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<UnitOfMeasure | null>(null);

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
  }, [token, listUnitsOfMeasure, listUomConversions]);

  useEffect(() => {
    void load().catch((e) => setError(String(e)));
  }, [load]);

  useEffect(() => {
    if (!fromUomId && rows[0]) setFromUomId(rows[0].id);
    if (!toUomId && rows[1]) setToUomId(rows[1].id);
  }, [rows, fromUomId, toUomId]);

  const codeById = (id: string) => rows.find((r) => r.id === id)?.code ?? id.slice(0, 8);

  function resetUnitForm() {
    setEditingUnit(null);
    setCode('');
    setName('');
  }

  function openCreateUnit() {
    resetUnitForm();
    setUnitDrawerOpen(true);
  }

  function openEditUnit(unit: UnitOfMeasure) {
    setEditingUnit(unit);
    setCode(unit.code);
    setName(unit.name);
    setUnitDrawerOpen(true);
  }

  function closeUnitDrawer() {
    setUnitDrawerOpen(false);
    resetUnitForm();
  }

  async function submitUnit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      if (editingUnit) {
        await updateUnitOfMeasure(editingUnit.id, { name: name.trim() });
        message.success(t('common.updatedSuccess'));
      } else {
        await createUnitOfMeasure({ code: code.trim(), name: name.trim() });
        message.success(t('common.createdSuccess'));
      }
      closeUnitDrawer();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  function removeUnit(unit: UnitOfMeasure) {
    confirmDialog({
      title: t('master.deleteConfirmTitle'),
      content: `${unit.code} · ${unit.name} — ${t('master.deleteConfirmDesc')}`,
      okText: t('suppliers.delete'),
      cancelText: t('common.cancel'),
      danger: true,
      onOk: async () => {
        await deleteUnitOfMeasure(unit.id);
        message.success(t('master.deletedSuccess'));
        await load();
      },
    });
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
      setConversionDrawerOpen(false);
      message.success(t('common.createdSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Conversion failed');
    } finally {
      setBusy(false);
    }
  }

  function removeConversion(id: string) {
    confirmDialog({
      title: t('master.deleteConfirmTitle'),
      content: t('master.deleteConfirmDesc'),
      okText: t('suppliers.delete'),
      cancelText: t('common.cancel'),
      danger: true,
      onOk: async () => {
        await deleteUomConversion(id);
        message.success(t('master.deletedSuccess'));
        await load();
      },
    });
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
      <MasterToolbar
        count={rows.length}
        onCreate={openCreateUnit}
        createLabel={t('uom.addUnit')}
        extra={
          <IconActionButton icon={<SwapOutlined />} label={t('uom.addConversion')} onClick={() => setConversionDrawerOpen(true)} />
        }
      />
      <DataTable
        headers={[t('master.field.code'), t('master.field.name'), t('common.status'), '']}
        loading={loading}
        rows={rows.map((r) => [
          r.code,
          r.name,
          <Badge key={r.id} status={r.status} />,
          <RowActions
            key={`${r.id}-actions`}
            onEdit={() => openEditUnit(r)}
            onDelete={() => removeUnit(r)}
          >
            <IconActionButton
              size="small"
              icon={r.status === 'active' ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
              label={r.status === 'active' ? t('employees.deactivate') : t('employees.activate')}
              danger={r.status === 'active'}
              disabled={busy}
              onClick={() => void toggleUom(r.id, r.status)}
            />
          </RowActions>,
        ])}
      />

      <SectionTitle>{t('uom.conversions')}</SectionTitle>
      <DataTable
        className="enterprise-table--secondary"
        headers={[t('master.field.fromUom'), t('master.field.toUom'), t('master.field.factor'), '']}
        loading={loading}
        rows={conversions.map((c) => [
          codeById(c.fromUomId),
          codeById(c.toUomId),
          c.factor,
          <RowActions key={`${c.id}-actions`} onDelete={() => removeConversion(c.id)} />,
        ])}
      />

      <Drawer
        title={editingUnit ? t('common.edit') : t('uom.addUnit')}
        open={unitDrawerOpen}
        onClose={closeUnitDrawer}
        width={420}
      >
        <form onSubmit={(e) => void submitUnit(e)}>
          <Form layout="vertical" component={false}>
            <Form.Item label={t('master.field.code')} required>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
                disabled={editingUnit != null}
              />
            </Form.Item>
            <Form.Item label={t('master.field.name')} required>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </Form.Item>
          </Form>
          <Flex justify="flex-end" gap="small">
            <Button onClick={closeUnitDrawer} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>
              {editingUnit ? t('common.save') : t('uom.addUnit')}
            </Button>
          </Flex>
        </form>
      </Drawer>

      <Drawer
        title={t('uom.addConversion')}
        open={conversionDrawerOpen}
        onClose={() => setConversionDrawerOpen(false)}
        width={420}
      >
        <form onSubmit={(e) => void submitConversion(e)}>
          <Form layout="vertical" component={false}>
            <Form.Item label={t('master.field.fromUom')} required>
              <Select value={fromUomId} onChange={setFromUomId} style={{ width: '100%' }} options={rows.map((r) => ({ value: r.id, label: r.code }))} />
            </Form.Item>
            <Form.Item label={t('master.field.toUom')} required>
              <Select value={toUomId} onChange={setToUomId} style={{ width: '100%' }} options={rows.map((r) => ({ value: r.id, label: r.code }))} />
            </Form.Item>
            <Form.Item label={t('master.field.factor')} required>
              <InputNumber min={0} value={Number(factor) || 0} onChange={(v) => setFactor(v != null ? String(v) : '1')} style={{ width: '100%' }} />
            </Form.Item>
          </Form>
          <Flex justify="flex-end" gap="small">
            <Button onClick={() => setConversionDrawerOpen(false)} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>
              {t('uom.addConversion')}
            </Button>
          </Flex>
        </form>
      </Drawer>
    </MasterPanel>
  );
}
