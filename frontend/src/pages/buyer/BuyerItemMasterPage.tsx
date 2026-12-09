import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  App as AntApp,
  Button,
  Card,
  Form,
  Input,
  Select,
} from 'antd';
import type { TableColumnsType } from 'antd';
import { useItemCategoriesApi } from '../../api/item-categories';
import { useItemsApi } from '../../api/items';
import { useUnitsOfMeasureApi } from '../../api/units-of-measure';
import { Badge } from '../../components/ui/Badge';
import { EnterpriseTable } from '../../components/ui/EnterpriseTable';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { TabStrip } from '../../components/ui/TabStrip';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/LocaleProvider';
import type { ItemCategory, ItemMaster } from '../../types/item';

const TABS = [
  { id: 'items', label: 'Items' },
  { id: 'categories', label: 'Categories' },
] as const;

export function BuyerItemMasterPage() {
  const { listItemCategories, createItemCategory } = useItemCategoriesApi();
  const { listUnitsOfMeasure } = useUnitsOfMeasureApi();
  const { listItems, createItem, updateItem } = useItemsApi();

  const { session } = useAuth();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('items');
  const [items, setItems] = useState<ItemMaster[]>([]);
  const [categories, setCategories] = useState<ItemCategory[]>([]);
  const [uomOptions, setUomOptions] = useState<{ code: string; name: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [itemCode, setItemCode] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemType, setItemType] = useState<'goods' | 'service'>('goods');
  const [categoryId, setCategoryId] = useState('');
  const [uom, setUom] = useState('EA');

  const [catCode, setCatCode] = useState('');
  const [catName, setCatName] = useState('');

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      const [itemRows, catRows, uoms] = await Promise.all([
        listItems(),
        listItemCategories(),
        listUnitsOfMeasure(),
      ]);
      setItems(itemRows);
      setCategories(catRows);
      const activeUoms = uoms.filter((u) => u.status === 'active');
      setUomOptions(activeUoms.map((u) => ({ code: u.code, name: u.name })));
      if (activeUoms[0]) {
        setUom((prev) =>
          activeUoms.some((u) => u.code === prev) ? prev : activeUoms[0].code,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [session?.token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onCreateItem(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!session?.token) return;
    setBusy(true);
    setError(null);
    try {
      await createItem({
        itemCode: itemCode.trim(),
        name: itemName.trim(),
        itemType,
        categoryId: categoryId || undefined,
        defaultUomCode: uom.trim() || undefined,
      });
      setItemCode('');
      setItemName('');
      message.success(t('common.createdSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create item failed');
    } finally {
      setBusy(false);
    }
  }

  async function onCreateCategory(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!session?.token) return;
    setBusy(true);
    setError(null);
    try {
      await createItemCategory({
        code: catCode.trim(),
        name: catName.trim(),
      });
      setCatCode('');
      setCatName('');
      message.success(t('common.createdSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create category failed');
    } finally {
      setBusy(false);
    }
  }

  const categoryName = useCallback(
    (id: string | null) => categories.find((c) => c.id === id)?.name ?? '—',
    [categories],
  );

  async function toggleItemStatus(row: ItemMaster): Promise<void> {
    if (!session?.token) return;
    const next = row.status === 'active' ? 'inactive' : 'active';
    setBusy(true);
    try {
      await updateItem(row.id, { status: next });
      message.success(t('common.updatedSuccess'));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setBusy(false);
    }
  }

  const itemColumns: TableColumnsType<ItemMaster> = useMemo(
    () => [
      {
        title: 'Code',
        dataIndex: 'itemCode',
        key: 'itemCode',
        render: (code: string) => <strong>{code}</strong>,
      },
      { title: 'Name', dataIndex: 'name', key: 'name' },
      { title: 'Type', dataIndex: 'itemType', key: 'itemType' },
      {
        title: 'Category',
        key: 'category',
        render: (_, row) => categoryName(row.categoryId),
      },
      {
        title: 'UOM',
        dataIndex: 'defaultUomCode',
        key: 'uom',
        render: (code: string | null) => code ?? '—',
      },
      {
        title: 'Status',
        key: 'status',
        render: (_, row) => <Badge status={row.status} />,
      },
      {
        title: '',
        key: 'actions',
        render: (_, row) => (
          <Button type="default" disabled={busy} onClick={() => void toggleItemStatus(row)}>
            {row.status === 'active' ? 'Inactivate' : 'Activate'}
          </Button>
        ),
      },
    ],
    [busy, categoryName],
  );

  const categoryColumns: TableColumnsType<ItemCategory> = useMemo(
    () => [
      {
        title: 'Code',
        dataIndex: 'code',
        key: 'code',
        render: (code: string) => <strong>{code}</strong>,
      },
      { title: 'Name', dataIndex: 'name', key: 'name' },
      {
        title: 'Status',
        key: 'status',
        render: (_, row) => <Badge status={row.status} />,
      },
    ],
    [],
  );

  return (
    <>
      <TabStrip
        tabs={[...TABS]}
        activeId={tab}
        onChange={(id) => setTab(id as (typeof TABS)[number]['id'])}
      />
      {error ? (
        <ErrorState
          message={error}
          onRetry={() => void load()}
          style={{ marginBottom: 16 }}
        />
      ) : null}
      {loading && items.length === 0 && categories.length === 0 ? (
        <LoadingSkeleton rows={5} />
      ) : null}

      {tab === 'items' ? (
        <>
          <Card title="Catalog" variant="borderless">
            <EnterpriseTable<ItemMaster>
              columns={itemColumns}
              dataSource={items}
              rowKey="id"
              pagination={false}
              size="small"
              loading={loading}
              emptyText={t('common.empty')}
            />
          </Card>

          <Card title="New item" variant="borderless" style={{ marginTop: 16 }}>
            <form onSubmit={(ev) => void onCreateItem(ev)}>
              <Form layout="vertical" component={false}>
                <Form.Item label="Item code" required>
                  <Input value={itemCode} onChange={(e) => setItemCode(e.target.value)} />
                </Form.Item>
                <Form.Item label="Name" required>
                  <Input value={itemName} onChange={(e) => setItemName(e.target.value)} />
                </Form.Item>
                <Form.Item label="Type">
                  <Select
                    value={itemType}
                    onChange={(v) => setItemType(v)}
                    options={[
                      { value: 'goods', label: 'Goods' },
                      { value: 'service', label: 'Service' },
                    ]}
                  />
                </Form.Item>
                <Form.Item label="Category">
                  <Select
                    allowClear
                    value={categoryId || undefined}
                    onChange={(v) => setCategoryId(v ?? '')}
                    placeholder="— None —"
                    options={categories.map((c) => ({
                      value: c.id,
                      label: `${c.code} — ${c.name}`,
                    }))}
                  />
                </Form.Item>
                <Form.Item label="Default UOM">
                  <Select
                    value={uom}
                    onChange={setUom}
                    options={uomOptions.map((opt) => ({
                      value: opt.code,
                      label: `${opt.code} — ${opt.name}`,
                    }))}
                  />
                </Form.Item>
                <Button type="primary" htmlType="submit" loading={busy} disabled={busy}>
                  {busy ? 'Saving…' : 'Create item'}
                </Button>
              </Form>
            </form>
          </Card>
        </>
      ) : null}

      {tab === 'categories' ? (
        <>
          <Card title="Categories" variant="borderless">
            <EnterpriseTable<ItemCategory>
              columns={categoryColumns}
              dataSource={categories}
              rowKey="id"
              pagination={false}
              size="small"
              loading={loading}
              emptyText={t('common.empty')}
            />
          </Card>

          <Card title="New category" variant="borderless" style={{ marginTop: 16 }}>
            <form onSubmit={(ev) => void onCreateCategory(ev)}>
              <Form layout="vertical" component={false}>
                <Form.Item label="Code" required>
                  <Input value={catCode} onChange={(e) => setCatCode(e.target.value)} />
                </Form.Item>
                <Form.Item label="Name" required>
                  <Input value={catName} onChange={(e) => setCatName(e.target.value)} />
                </Form.Item>
                <Button type="primary" htmlType="submit" loading={busy} disabled={busy}>
                  {busy ? 'Saving…' : 'Create category'}
                </Button>
              </Form>
            </form>
          </Card>
        </>
      ) : null}
    </>
  );
}