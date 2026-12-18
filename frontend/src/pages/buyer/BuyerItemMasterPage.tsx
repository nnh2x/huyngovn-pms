import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  App as AntApp,
  Button,
  Card,
  Drawer,
  Flex,
  Form,
  Input,
  Select,
  Space,
} from "antd";
import {
  AppstoreOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  TagsOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import { Link } from "react-router-dom";
import type { TableColumnsType } from "antd";
import { useItemCategoriesApi } from "../../api/item-categories";
import { useItemsApi } from "../../api/items";
import { useUnitsOfMeasureApi } from "../../api/units-of-measure";
import { Badge } from "../../components/ui/Badge";
import { confirmDialog } from "../../components/ui/ConfirmDialog";
import { EnterpriseTable } from "../../components/ui/EnterpriseTable";
import { ErrorState } from "../../components/ui/ErrorState";
import { TabStrip } from "../../components/ui/TabStrip";
import {
  IconActionButton,
  MasterToolbar,
} from "../../components/master-data/shared";
import {
  CollapsibleSearchPanel,
  FilterField,
  SearchFilterForm,
} from "../../components/ui/CollapsibleSearchPanel";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../i18n/LocaleProvider";
import type { ItemCategory, ItemMaster } from "../../types/item";
import { ItemMasterTab, ItemType } from "../../types/enums";
import {
  downloadMasterDataImportTemplate,
  useUploadMasterDataImportMutation,
} from "../../api/master-data-imports";

export function BuyerItemMasterPage() {
  const importFileRef = useRef<HTMLInputElement>(null);
  const [uploadMasterDataImport, uploadState] =
    useUploadMasterDataImportMutation();
  const {
    listItemCategories,
    listItemCategoriesPaged,
    createItemCategory,
    updateItemCategory,
    deleteItemCategory,
  } = useItemCategoriesApi();
  const { listUnitsOfMeasure } = useUnitsOfMeasureApi();
  const { listItemsPaged, createItem, updateItem, deleteItem } = useItemsApi();

  const { session } = useAuth();
  const { t } = useI18n();
  const { message } = AntApp.useApp();
  const [tab, setTab] = useState<ItemMasterTab>(ItemMasterTab.Items);
  const [items, setItems] = useState<ItemMaster[]>([]);
  const [itemsPage, setItemsPage] = useState(1);
  const [itemsPageSize, setItemsPageSize] = useState(20);
  const [itemsTotal, setItemsTotal] = useState(0);
  const [itemsKeywordDraft, setItemsKeywordDraft] = useState("");
  const [itemsKeyword, setItemsKeyword] = useState("");
  /** Full category list for form options / name resolution (tables are server-paged). */
  const [categories, setCategories] = useState<ItemCategory[]>([]);
  const [categoryRows, setCategoryRows] = useState<ItemCategory[]>([]);
  const [catPage, setCatPage] = useState(1);
  const [catPageSize, setCatPageSize] = useState(20);
  const [catTotal, setCatTotal] = useState(0);
  const [catKeywordDraft, setCatKeywordDraft] = useState("");
  const [catKeyword, setCatKeyword] = useState("");
  const [uomOptions, setUomOptions] = useState<
    { code: string; name: string }[]
  >([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [itemDrawerOpen, setItemDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ItemMaster | null>(null);
  const [itemCode, setItemCode] = useState("");
  const [itemName, setItemName] = useState("");
  const [itemType, setItemType] = useState<ItemType>(ItemType.Goods);
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [uom, setUom] = useState("EA");

  const [catDrawerOpen, setCatDrawerOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ItemCategory | null>(
    null,
  );
  const [catCode, setCatCode] = useState("");
  const [catName, setCatName] = useState("");
  const [catParentId, setCatParentId] = useState<string | undefined>(undefined);

  const tabs = useMemo(
    () => [
      {
        id: ItemMasterTab.Items,
        label: t("nav.items"),
        icon: <AppstoreOutlined />,
      },
      {
        id: ItemMasterTab.Categories,
        label: t("itemsCatalog.categories"),
        icon: <TagsOutlined />,
      },
    ],
    [t],
  );

  const load = useCallback(async () => {
    if (!session?.token) return;
    setLoading(true);
    setError(null);
    try {
      const [itemsRes, catRes, allCats, uoms] = await Promise.all([
        listItemsPaged({
          page: itemsPage,
          limit: itemsPageSize,
          search: itemsKeyword.trim() || undefined,
        }),
        listItemCategoriesPaged({
          page: catPage,
          limit: catPageSize,
          search: catKeyword.trim() || undefined,
        }),
        listItemCategories(),
        listUnitsOfMeasure(),
      ]);
      setItems(itemsRes.data);
      setItemsTotal(itemsRes.meta.total);
      if (
        itemsRes.data.length === 0 &&
        itemsRes.meta.total > 0 &&
        itemsPage > 1
      )
        setItemsPage(itemsPage - 1);
      setCategoryRows(catRes.data);
      setCatTotal(catRes.meta.total);
      if (catRes.data.length === 0 && catRes.meta.total > 0 && catPage > 1)
        setCatPage(catPage - 1);
      setCategories(allCats);
      const activeUoms = uoms.filter((u) => u.status === "active");
      setUomOptions(activeUoms.map((u) => ({ code: u.code, name: u.name })));
      if (activeUoms[0]) {
        setUom((prev) =>
          activeUoms.some((u) => u.code === prev) ? prev : activeUoms[0].code,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [
    session?.token,
    itemsPage,
    itemsPageSize,
    itemsKeyword,
    catPage,
    catPageSize,
    catKeyword,
    listItemsPaged,
    listItemCategoriesPaged,
    listItemCategories,
    listUnitsOfMeasure,
  ]);

  function applySearch() {
    if (tab === ItemMasterTab.Items) {
      setItemsKeyword(itemsKeywordDraft.trim());
      setItemsPage(1);
    } else {
      setCatKeyword(catKeywordDraft.trim());
      setCatPage(1);
    }
  }

  function resetSearch() {
    if (tab === ItemMasterTab.Items) {
      setItemsKeywordDraft("");
      setItemsKeyword("");
      setItemsPage(1);
    } else {
      setCatKeywordDraft("");
      setCatKeyword("");
      setCatPage(1);
    }
  }

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const onImportComplete = (event: Event) => {
      if (
        (event as CustomEvent<{ entityType: string }>).detail.entityType ===
        "items"
      )
        void load();
    };
    window.addEventListener("master-data-import-complete", onImportComplete);
    return () =>
      window.removeEventListener(
        "master-data-import-complete",
        onImportComplete,
      );
  }, [load]);

  async function onImportFile(file?: File): Promise<void> {
    if (!file) return;
    try {
      const job = await uploadMasterDataImport({
        entity: "items",
        file,
      }).unwrap();
      message.success(`Import job ${job.id} queued`);
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Could not upload import file",
      );
    }
  }

  async function onDownloadTemplate(): Promise<void> {
    try {
      await downloadMasterDataImportTemplate("items");
    } catch (err) {
      message.error(
        err instanceof Error
          ? err.message
          : "Could not download import template",
      );
    }
  }

  function resetItemForm() {
    setEditingItem(null);
    setItemCode("");
    setItemName("");
    setItemType(ItemType.Goods);
    setCategoryIds([]);
  }

  function openCreateItem() {
    resetItemForm();
    setItemDrawerOpen(true);
  }

  function openEditItem(row: ItemMaster) {
    setEditingItem(row);
    setItemCode(row.itemCode);
    setItemName(row.name);
    setItemType(row.itemType);
    setCategoryIds(row.categoryIds ?? (row.categoryId ? [row.categoryId] : []));
    setUom(row.defaultUomCode ?? uomOptions[0]?.code ?? "EA");
    setItemDrawerOpen(true);
  }

  function closeItemDrawer() {
    setItemDrawerOpen(false);
    resetItemForm();
  }

  async function submitItem(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!session?.token) return;
    setBusy(true);
    setError(null);
    try {
      if (editingItem) {
        await updateItem(editingItem.id, {
          name: itemName.trim(),
          itemType,
          categoryIds,
          categoryId: categoryIds[0] ?? null,
          defaultUomCode: uom.trim() || null,
        });
        message.success(t("common.updatedSuccess"));
      } else {
        await createItem({
          itemCode: itemCode.trim(),
          name: itemName.trim(),
          itemType,
          categoryIds,
          categoryId: categoryIds[0] || undefined,
          defaultUomCode: uom.trim() || undefined,
        });
        message.success(t("common.createdSuccess"));
      }
      closeItemDrawer();
      if (!editingItem && itemsPage !== 1) setItemsPage(1);
      else await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  function removeItem(row: ItemMaster) {
    confirmDialog({
      title: t("master.deleteConfirmTitle"),
      content: `${row.itemCode} · ${row.name} — ${t("master.deleteConfirmDesc")}`,
      okText: t("suppliers.delete"),
      cancelText: t("common.cancel"),
      danger: true,
      onOk: async () => {
        await deleteItem(row.id);
        message.success(t("master.deletedSuccess"));
        await load();
      },
    });
  }

  function resetCategoryForm() {
    setEditingCategory(null);
    setCatCode("");
    setCatName("");
    setCatParentId(undefined);
  }

  function openCreateCategory() {
    resetCategoryForm();
    setCatDrawerOpen(true);
  }

  function openEditCategory(row: ItemCategory) {
    setEditingCategory(row);
    setCatCode(row.code);
    setCatName(row.name);
    setCatParentId(row.parentId ?? undefined);
    setCatDrawerOpen(true);
  }

  function closeCategoryDrawer() {
    setCatDrawerOpen(false);
    resetCategoryForm();
  }

  async function submitCategory(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!session?.token) return;
    setBusy(true);
    setError(null);
    try {
      if (editingCategory) {
        await updateItemCategory(editingCategory.id, {
          name: catName.trim(),
          parentId: catParentId ?? null,
        });
        message.success(t("common.updatedSuccess"));
      } else {
        await createItemCategory({
          code: catCode.trim(),
          name: catName.trim(),
          parentId: catParentId,
        });
        message.success(t("common.createdSuccess"));
      }
      closeCategoryDrawer();
      if (!editingCategory && catPage !== 1) setCatPage(1);
      else await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  function removeCategory(row: ItemCategory) {
    confirmDialog({
      title: t("master.deleteConfirmTitle"),
      content: `${row.code} · ${row.name} — ${t("master.deleteConfirmDesc")}`,
      okText: t("suppliers.delete"),
      cancelText: t("common.cancel"),
      danger: true,
      onOk: async () => {
        await deleteItemCategory(row.id);
        message.success(t("master.deletedSuccess"));
        await load();
      },
    });
  }

  const categoryName = useCallback(
    (id: string | null, ids?: string[]) => {
      const allIds = ids?.length ? ids : id ? [id] : [];
      return (
        allIds
          .map(
            (categoryId) =>
              categories.find((c) => c.id === categoryId)?.name ?? "—",
          )
          .join(", ") || "—"
      );
    },
    [categories],
  );

  async function toggleItemStatus(row: ItemMaster): Promise<void> {
    if (!session?.token) return;
    const next = row.status === "active" ? "inactive" : "active";
    setBusy(true);
    try {
      await updateItem(row.id, { status: next });
      message.success(t("common.updatedSuccess"));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  const itemColumns: TableColumnsType<ItemMaster> = useMemo(
    () => [
      {
        title: t("master.field.code"),
        dataIndex: "itemCode",
        key: "itemCode",
        render: (code: string) => <strong>{code}</strong>,
      },
      { title: t("master.field.name"), dataIndex: "name", key: "name" },
      {
        title: t("itemsCatalog.type"),
        dataIndex: "itemType",
        key: "itemType",
        render: (v: string) =>
          v === ItemType.Service
            ? t("itemsCatalog.service")
            : t("itemsCatalog.goods"),
      },
      {
        title: t("itemsCatalog.category"),
        key: "category",
        render: (_, row) => categoryName(row.categoryId, row.categoryIds),
      },
      {
        title: t("nav.uom"),
        dataIndex: "defaultUomCode",
        key: "uom",
        render: (code: string | null) => code ?? "—",
      },
      {
        title: t("pr.col.status"),
        key: "status",
        render: (_, row) => <Badge status={row.status} />,
      },
      {
        title: t("common.actions"),
        key: "actions",
        width: 120,
        align: "right",
        render: (_, row) => (
          <Space size="small" wrap>
            <IconActionButton
              size="small"
              icon={<EditOutlined />}
              label={t("common.edit")}
              disabled={busy}
              onClick={() => openEditItem(row)}
            />
            <IconActionButton
              size="small"
              icon={
                row.status === "active" ? (
                  <PauseCircleOutlined />
                ) : (
                  <PlayCircleOutlined />
                )
              }
              label={
                row.status === "active"
                  ? t("employees.deactivate")
                  : t("employees.activate")
              }
              danger={row.status === "active"}
              disabled={busy}
              onClick={() => void toggleItemStatus(row)}
            />
            <IconActionButton
              size="small"
              danger
              icon={<DeleteOutlined />}
              label={t("suppliers.delete")}
              disabled={busy}
              onClick={() => removeItem(row)}
            />
          </Space>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [busy, categoryName, t],
  );

  const categoryColumns: TableColumnsType<ItemCategory> = useMemo(
    () => [
      {
        title: t("master.field.code"),
        dataIndex: "code",
        key: "code",
        render: (code: string) => <strong>{code}</strong>,
      },
      { title: t("master.field.name"), dataIndex: "name", key: "name" },
      {
        title: t("pr.col.status"),
        key: "status",
        render: (_, row) => <Badge status={row.status} />,
      },
      {
        title: t("common.actions"),
        key: "actions",
        width: 90,
        align: "right",
        render: (_, row) => (
          <Space size="small">
            <IconActionButton
              size="small"
              icon={<EditOutlined />}
              label={t("common.edit")}
              disabled={busy}
              onClick={() => openEditCategory(row)}
            />
            <IconActionButton
              size="small"
              danger
              icon={<DeleteOutlined />}
              label={t("suppliers.delete")}
              disabled={busy}
              onClick={() => removeCategory(row)}
            />
          </Space>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [busy, t],
  );

  return (
    <>
      <TabStrip
        tabs={tabs}
        activeId={tab}
        onChange={(id) => setTab(id as ItemMasterTab)}
      />
      {error ? (
        <ErrorState
          message={error}
          onRetry={() => void load()}
          style={{ marginBottom: 16 }}
        />
      ) : null}
      <CollapsibleSearchPanel
        onSearch={applySearch}
        onReset={resetSearch}
        loading={loading}
      >
        <SearchFilterForm>
          {tab === ItemMasterTab.Items ? (
            <FilterField label={t("common.search")}>
              <Input
                allowClear
                value={itemsKeywordDraft}
                onChange={(e) => setItemsKeywordDraft(e.target.value)}
                placeholder={`${t("master.field.code")} / ${t("master.field.name")}`}
              />
            </FilterField>
          ) : (
            <FilterField label={t("common.search")}>
              <Input
                allowClear
                value={catKeywordDraft}
                onChange={(e) => setCatKeywordDraft(e.target.value)}
                placeholder={`${t("master.field.code")} / ${t("master.field.name")}`}
              />
            </FilterField>
          )}
        </SearchFilterForm>
      </CollapsibleSearchPanel>

      {tab === ItemMasterTab.Items ? (
        <Card title={t("itemsCatalog.catalog")} variant="borderless">
          <MasterToolbar
            count={itemsTotal}
            onCreate={openCreateItem}
            createLabel={t("itemsCatalog.addItem")}
            onRefresh={() => void load()}
            refreshLoading={loading}
            extra={
              <>
                <Button
                  icon={<DownloadOutlined />}
                  onClick={() => void onDownloadTemplate()}
                >
                  Download template
                </Button>
                <Button
                  icon={<UploadOutlined />}
                  loading={uploadState.isLoading}
                  onClick={() => importFileRef.current?.click()}
                >
                  Import Excel
                </Button>
                <Link to="/buyer/master/import-history">Import history</Link>
                <input
                  ref={importFileRef}
                  hidden
                  type="file"
                  accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    void onImportFile(file);
                  }}
                />
              </>
            }
          />
          <EnterpriseTable<ItemMaster>
            columns={itemColumns}
            dataSource={items}
            rowKey="id"
            pagination={{
              current: itemsPage,
              pageSize: itemsPageSize,
              total: itemsTotal,
              onChange: (p, s) => {
                setItemsPage(p);
                setItemsPageSize(s);
              },
            }}
            size="small"
            loading={loading}
            emptyText={t("common.empty")}
          />
        </Card>
      ) : null}

      {tab === ItemMasterTab.Categories ? (
        <Card title={t("itemsCatalog.categories")} variant="borderless">
          <MasterToolbar
            count={catTotal}
            onCreate={openCreateCategory}
            createLabel={t("itemsCatalog.addCategory")}
            onRefresh={() => void load()}
            refreshLoading={loading}
          />
          <EnterpriseTable<ItemCategory>
            columns={categoryColumns}
            dataSource={categoryRows}
            rowKey="id"
            pagination={{
              current: catPage,
              pageSize: catPageSize,
              total: catTotal,
              onChange: (p, s) => {
                setCatPage(p);
                setCatPageSize(s);
              },
            }}
            size="small"
            loading={loading}
            emptyText={t("common.empty")}
          />
        </Card>
      ) : null}

      <Drawer
        title={
          editingItem ? t("itemsCatalog.editItem") : t("itemsCatalog.addItem")
        }
        open={itemDrawerOpen}
        onClose={closeItemDrawer}
        width={480}
      >
        <form onSubmit={(ev) => void submitItem(ev)}>
          <Form layout="vertical" component={false}>
            <Form.Item label={t("master.field.code")} required>
              <Input
                value={itemCode}
                onChange={(e) => setItemCode(e.target.value)}
                required
                disabled={editingItem != null}
              />
            </Form.Item>
            <Form.Item label={t("master.field.name")} required>
              <Input
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                required
              />
            </Form.Item>
            <Form.Item label={t("itemsCatalog.type")}>
              <Select
                value={itemType}
                onChange={setItemType}
                options={[
                  { value: ItemType.Goods, label: t("itemsCatalog.goods") },
                  { value: ItemType.Service, label: t("itemsCatalog.service") },
                ]}
              />
            </Form.Item>
            <Form.Item label={t("itemsCatalog.category")}>
              <Select
                allowClear
                mode="multiple"
                value={categoryIds}
                onChange={setCategoryIds}
                placeholder="—"
                options={categories.map((c) => ({
                  value: c.id,
                  label: `${c.code} — ${c.name}`,
                }))}
              />
            </Form.Item>
            <Form.Item label={t("nav.uom")}>
              <Select
                value={uom}
                onChange={setUom}
                options={uomOptions.map((opt) => ({
                  value: opt.code,
                  label: `${opt.code} — ${opt.name}`,
                }))}
              />
            </Form.Item>
          </Form>
          <Flex justify="flex-end" gap="small">
            <Button onClick={closeItemDrawer} disabled={busy}>
              {t("common.cancel")}
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={busy}
              disabled={busy}
              icon={<PlusOutlined />}
            >
              {editingItem ? t("common.save") : t("itemsCatalog.addItem")}
            </Button>
          </Flex>
        </form>
      </Drawer>

      <Drawer
        title={
          editingCategory
            ? t("itemsCatalog.editCategory")
            : t("itemsCatalog.addCategory")
        }
        open={catDrawerOpen}
        onClose={closeCategoryDrawer}
        width={420}
      >
        <form onSubmit={(ev) => void submitCategory(ev)}>
          <Form layout="vertical" component={false}>
            <Form.Item label={t("master.field.code")} required>
              <Input
                value={catCode}
                onChange={(e) => setCatCode(e.target.value)}
                required
                disabled={editingCategory != null}
              />
            </Form.Item>
            <Form.Item label={t("master.field.name")} required>
              <Input
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                required
              />
            </Form.Item>
            <Form.Item label={t("employees.parentUnit")}>
              <Select
                value={catParentId}
                onChange={setCatParentId}
                allowClear
                placeholder={t("employees.parentUnit")}
                style={{ width: "100%" }}
                options={categories
                  .filter((c) => c.id !== editingCategory?.id)
                  .map((c) => ({
                    value: c.id,
                    label: `${c.code} · ${c.name}`,
                  }))}
              />
            </Form.Item>
          </Form>
          <Flex justify="flex-end" gap="small">
            <Button onClick={closeCategoryDrawer} disabled={busy}>
              {t("common.cancel")}
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={busy}
              disabled={busy}
              icon={<PlusOutlined />}
            >
              {editingCategory
                ? t("common.save")
                : t("itemsCatalog.addCategory")}
            </Button>
          </Flex>
        </form>
      </Drawer>
    </>
  );
}
