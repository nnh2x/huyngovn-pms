import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { createItemCategory, listItemCategories } from '../../api/item-categories';
import { createItem, listItems, updateItem } from '../../api/items';
import { listUnitsOfMeasure } from '../../api/units-of-measure';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../../components/ui/Badge';
import { TabStrip } from '../../components/ui/TabStrip';
import type { ItemCategory, ItemMaster } from '../../types/item';
import '../../components/ui/ui.css';

const TABS = [
  { id: 'items', label: 'Items' },
  { id: 'categories', label: 'Categories' },
] as const;

export function BuyerItemMasterPage() {
  const { session } = useAuth();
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
        listItems(session.token),
        listItemCategories(session.token),
        listUnitsOfMeasure(session.token),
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
      await createItem(session.token, {
        itemCode: itemCode.trim(),
        name: itemName.trim(),
        itemType,
        categoryId: categoryId || undefined,
        defaultUomCode: uom.trim() || undefined,
      });
      setItemCode('');
      setItemName('');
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
      await createItemCategory(session.token, {
        code: catCode.trim(),
        name: catName.trim(),
      });
      setCatCode('');
      setCatName('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create category failed');
    } finally {
      setBusy(false);
    }
  }

  const categoryName = (id: string | null) =>
    categories.find((c) => c.id === id)?.name ?? '—';

  async function toggleItemStatus(row: ItemMaster): Promise<void> {
    if (!session?.token) return;
    const next = row.status === 'active' ? 'inactive' : 'active';
    setBusy(true);
    try {
      await updateItem(session.token, row.id, { status: next });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <TabStrip
        tabs={[...TABS]}
        activeId={tab}
        onChange={(id) => setTab(id as (typeof TABS)[number]['id'])}
      />
      {error ? <p className="ui-alert ui-alert--danger">{error}</p> : null}
      {loading ? <p className="ui-muted">Loading…</p> : null}

      {tab === 'items' ? (
        <>
          <section className="ui-data-panel">
            <h2 className="ui-section-title">Catalog</h2>
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Name</th>
                    <th>Type</th>
                    <th>Category</th>
                    <th>UOM</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {items.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <strong>{row.itemCode}</strong>
                      </td>
                      <td>{row.name}</td>
                      <td>{row.itemType}</td>
                      <td className="ui-muted">
                        {categoryName(row.categoryId)}
                      </td>
                      <td>{row.defaultUomCode ?? '—'}</td>
                      <td>
                        <Badge status={row.status} />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="ui-btn ui-btn--ghost"
                          disabled={busy}
                          onClick={() => void toggleItemStatus(row)}
                        >
                          {row.status === 'active' ? 'Inactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!loading && items.length === 0 ? (
              <p className="ui-muted">No items yet — create one below.</p>
            ) : null}
          </section>

          <form
            className="ui-data-panel"
            style={{ marginTop: '1rem' }}
            onSubmit={(ev) => void onCreateItem(ev)}
          >
            <h2 className="ui-section-title">New item</h2>
            <div className="ui-form-grid">
              <label>
                Item code
                <input
                  value={itemCode}
                  onChange={(e) => setItemCode(e.target.value)}
                  required
                />
              </label>
              <label>
                Name
                <input
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  required
                />
              </label>
              <label>
                Type
                <select
                  value={itemType}
                  onChange={(e) =>
                    setItemType(e.target.value as 'goods' | 'service')
                  }
                >
                  <option value="goods">Goods</option>
                  <option value="service">Service</option>
                </select>
              </label>
              <label>
                Category
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  <option value="">— None —</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Default UOM
                <select value={uom} onChange={(e) => setUom(e.target.value)}>
                  {uomOptions.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.code} — {opt.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="ui-form-actions" style={{ marginTop: '1rem' }}>
              <button
                type="submit"
                className="ui-btn ui-btn--primary"
                disabled={busy}
              >
                {busy ? 'Saving…' : 'Create item'}
              </button>
            </div>
          </form>
        </>
      ) : null}

      {tab === 'categories' ? (
        <>
          <section className="ui-data-panel">
            <h2 className="ui-section-title">Categories</h2>
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Name</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <strong>{row.code}</strong>
                      </td>
                      <td>{row.name}</td>
                      <td>
                        <Badge status={row.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <form
            className="ui-data-panel"
            style={{ marginTop: '1rem' }}
            onSubmit={(ev) => void onCreateCategory(ev)}
          >
            <h2 className="ui-section-title">New category</h2>
            <div className="ui-form-grid">
              <label>
                Code
                <input
                  value={catCode}
                  onChange={(e) => setCatCode(e.target.value)}
                  required
                />
              </label>
              <label>
                Name
                <input
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  required
                />
              </label>
            </div>
            <div className="ui-form-actions" style={{ marginTop: '1rem' }}>
              <button
                type="submit"
                className="ui-btn ui-btn--primary"
                disabled={busy}
              >
                {busy ? 'Saving…' : 'Create category'}
              </button>
            </div>
          </form>
        </>
      ) : null}
    </>
  );
}