import { useCostCentersApi, type CostCenter } from '../../api/cost-centers';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { App as AntApp, Button, Drawer, Flex, Form, Input, Select } from 'antd';
import { useI18n } from '../../i18n/LocaleProvider';
import { Badge } from '../ui/Badge';
import { confirmDialog } from '../ui/ConfirmDialog';
import { useToken, MasterPanel, MasterToolbar, RowActions, DataTable } from './shared';

export function MasterDataCostCentersPanel() {
  const { listCostCenters, createCostCenter, updateCostCenter, deleteCostCenter } = useCostCentersApi();

  const token = useToken();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listCostCenters>>>([]);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<CostCenter | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      setRows(await listCostCenters());
    } finally {
      setLoading(false);
    }
  }, [token, listCostCenters]);

  useEffect(() => {
    void load().catch((e) => setError(String(e)));
  }, [load]);

  const parentLabel = (id: string | null) =>
    id ? rows.find((r) => r.id === id)?.name ?? '—' : '—';

  function resetForm() {
    setEditing(null);
    setCode('');
    setName('');
    setParentId(undefined);
  }

  function openCreate() {
    resetForm();
    setDrawerOpen(true);
  }

  function openEdit(row: CostCenter) {
    setEditing(row);
    setCode(row.code);
    setName(row.name);
    setParentId(row.parentId ?? undefined);
    setDrawerOpen(true);
  }

  function closeDrawer() {
    setDrawerOpen(false);
    resetForm();
  }

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!token) return;
    setBusy(true);
    try {
      if (editing) {
        await updateCostCenter(editing.id, {
          name: name.trim(),
          parentId: parentId ?? null,
        });
        message.success(t('common.updatedSuccess'));
      } else {
        await createCostCenter({
          code: code.trim(),
          name: name.trim(),
          parentId,
        });
        message.success(t('common.createdSuccess'));
      }
      closeDrawer();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  function removeCenter(row: CostCenter) {
    confirmDialog({
      title: t('master.deleteConfirmTitle'),
      content: `${row.code} · ${row.name} — ${t('master.deleteConfirmDesc')}`,
      okText: t('suppliers.delete'),
      cancelText: t('common.cancel'),
      danger: true,
      onOk: async () => {
        await deleteCostCenter(row.id);
        message.success(t('master.deletedSuccess'));
        await load();
      },
    });
  }

  return (
    <MasterPanel title={t('master.costCenters')} error={error}>
      <MasterToolbar count={rows.length} onCreate={openCreate} createLabel={t('costCenters.add')} />
      <DataTable
        headers={[
          t('master.field.code'),
          t('master.field.name'),
          t('employees.parentUnit'),
          t('common.status'),
          '',
        ]}
        loading={loading}
        rows={rows.map((r) => [
          r.code,
          r.name,
          parentLabel(r.parentId),
          <Badge key={r.id} status={r.status} />,
          <RowActions
            key={`${r.id}-actions`}
            onEdit={() => openEdit(r)}
            onDelete={() => removeCenter(r)}
          />,
        ])}
      />

      <Drawer
        title={editing ? t('common.edit') : t('costCenters.add')}
        open={drawerOpen}
        onClose={closeDrawer}
        width={420}
      >
        <form onSubmit={(e) => void submit(e)}>
          <Form layout="vertical" component={false}>
            <Form.Item label={t('master.field.code')} required>
              <Input value={code} onChange={(e) => setCode(e.target.value)} required disabled={editing != null} />
            </Form.Item>
            <Form.Item label={t('master.field.name')} required>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </Form.Item>
            <Form.Item label={t('employees.parentUnit')}>
              <Select
                value={parentId}
                onChange={setParentId}
                allowClear
                placeholder={t('employees.parentUnit')}
                style={{ width: '100%' }}
                options={rows
                  .filter((r) => r.id !== editing?.id)
                  .map((r) => ({ value: r.id, label: `${r.code} · ${r.name}` }))}
              />
            </Form.Item>
          </Form>
          <Flex justify="flex-end" gap="small">
            <Button onClick={closeDrawer} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button type="primary" htmlType="submit" disabled={busy} loading={busy}>
              {editing ? t('common.save') : t('costCenters.add')}
            </Button>
          </Flex>
        </form>
      </Drawer>
    </MasterPanel>
  );
}
